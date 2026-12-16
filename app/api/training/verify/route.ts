import { createHmac, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import {
  SAKETH_CONSULTATION_ID,
  makeTrainingSlotId,
  normalizeCoachId,
  normalizeTrainingBooking,
} from '../../../../src/lib/training';
import { consultationPaymentTerms } from '../../../../src/lib/consultation';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import {
  sendConsultationBookedEmail,
  sendNewBookingAdminEmail,
} from '../../../../src/lib/email';

export const runtime = 'nodejs';

interface VerifyBody {
  bookingId?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
}

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message, verified: false },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(request: NextRequest) {
  const supabase = createServerClient(true);
  if (!supabase) {
    return fail('Payment verification is temporarily unavailable.', 503);
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  if (!keySecret || !keyId) return fail('Payment verification is temporarily unavailable.', 503);

  const body = (await request.json().catch(() => null)) as VerifyBody | null;
  const bookingId = typeof body?.bookingId === 'string' ? body.bookingId.trim() : '';
  const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!/^trn_[A-Za-z0-9-]{10,}$/.test(bookingId)) return fail('Invalid booking reference.');
  if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^[a-fA-F0-9]{64}$/.test(signature)) {
    return fail('Invalid payment verification details.');
  }

  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    return fail('Payment signature verification failed. Please contact support if you were charged.');
  }

  const { data: booking, error: bookingError } = await supabase
    .from('training_bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle();

  if (bookingError) {
    console.error('Training booking lookup failed:', bookingError);
    return fail('Could not load the booking. Please contact support.', 500);
  }
  if (!booking) return fail('Booking not found. Please contact support.', 404);
  if (booking.razorpay_order_id !== orderId) {
    return fail('This payment does not belong to the booking.', 409);
  }

  // Idempotent re-verification after a successful confirmation.
  if (booking.status !== 'pending_payment') {
    if (booking.razorpay_payment_id === paymentId) {
      return NextResponse.json({ verified: true, booking }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    return fail('This booking has already been processed with a different payment.', 409);
  }

  // Booking amounts are server-written and checked against both gateway records below.
  const bookedFee = Number(booking.deposit_amount);
  const terms = consultationPaymentTerms(bookedFee, bookedFee);
  if (!terms) {
    return fail('Invalid consultation fee on this booking.', 409);
  }
  const expectedAmount = terms.amountPaise;

  try {
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(orderId),
      razorpay.payments.fetch(paymentId),
    ]);

    if (order.id !== orderId || order.notes?.training_booking_id !== bookingId) {
      return fail('Order details do not match this booking. Please contact support.', 409);
    }
    if (
      processingOrderAmount(order.amount) !== expectedAmount ||
      order.currency !== 'INR' ||
      order.status !== 'paid' ||
      processingOrderAmount(order.amount_paid) !== expectedAmount ||
      processingOrderAmount(order.amount_due) !== 0
    ) {
      return fail('Order amount could not be verified. Please contact support.', 409);
    }
    if (
      payment.id !== paymentId ||
      payment.order_id !== orderId ||
      processingOrderAmount(payment.amount) !== expectedAmount ||
      payment.currency !== 'INR'
    ) {
      return fail('Payment does not match this booking. Please contact support.', 409);
    }
    if (payment.status !== 'captured' || payment.captured !== true) {
      return fail('Payment is not captured yet. Please retry verification in a moment.', 409);
    }

    const now = new Date().toISOString();
    const { data: updated, error: updateError } = await supabase
      .from('training_bookings')
      .update({
        status: 'confirmed',
        razorpay_payment_id: paymentId,
        refund_status: terms.refundAfterAttendance ? 'due' : 'not_due',
        admin_seen: false,
        updated_at: now,
      })
      .eq('id', bookingId)
      .eq('status', 'pending_payment')
      .select('*')
      .maybeSingle();

    if (updateError) {
      console.error('Training booking confirmation failed:', updateError);
      return fail('Payment was received but the booking could not be confirmed. Please contact support.', 500);
    }
    if (!updated) {
      // Another request confirmed it between our read and write.
      const { data: current } = await supabase.from('training_bookings').select('*').eq('id', bookingId).maybeSingle();
      if (current?.razorpay_payment_id === paymentId) {
        return NextResponse.json({ verified: true, booking: current }, { headers: { 'Cache-Control': 'private, no-store' } });
      }
      return fail('Payment was received but the booking could not be confirmed. Please contact support.', 409);
    }

    // Lock the slot before doing any slower email work.
    const bookingCoach = normalizeCoachId(
      booking.coach_id,
      booking.package_id === SAKETH_CONSULTATION_ID ? 'saketh' : 'akash'
    );
    const { error: slotError } = await supabase
      .from('training_slots')
      .update({ status: 'booked', hold_expires_at: null })
      .eq('id', makeTrainingSlotId(booking.session_date, booking.session_time, bookingCoach));
    if (slotError) {
      // The booking is paid; surface a support-worthy warning without losing it.
      console.error('Training slot could not be marked booked:', slotError);
    }

    // Notify both sides of the confirmation. A missing Resend key or provider
    // error must never invalidate a paid booking.
    const confirmedBooking = normalizeTrainingBooking(updated);
    const { data: adminRows } = await supabase.from('admins').select('email').limit(20);
    const adminEmails = [
      ...(process.env.ADMIN_NOTIFICATION_EMAIL ?? '').split(','),
      ...(adminRows ?? []).map((row) => String(row.email ?? '')),
    ];
    await Promise.allSettled([
      sendConsultationBookedEmail(confirmedBooking),
      sendNewBookingAdminEmail(confirmedBooking, adminEmails),
    ]);

    if (slotError) {
      return NextResponse.json(
        { verified: true, booking: updated, warning: 'Slot status could not be updated automatically.' },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    return NextResponse.json(
      { verified: true, booking: updated },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Training payment verification failed:', error);
    return fail('Payment verification could not be completed. Please contact support if you were charged.', 500);
  }
}

/** Razorpay returns numbers, but guard against string amounts from the SDK. */
function processingOrderAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}
