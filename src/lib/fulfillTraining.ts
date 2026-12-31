import { deliverReceipt } from './receiptDelivery';
import { notifyAdmins } from './adminAlerts';
import { NextResponse } from 'next/server';
import type Razorpay from 'razorpay';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  SAKETH_CONSULTATION_ID,
  makeTrainingSlotId,
  normalizeCoachId,
  normalizeTrainingBooking,
} from './training';
import { consultationPaymentTerms } from './consultation';
import {
  sendConsultationBookedEmail,
} from './email';

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message, verified: false },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function fulfillTraining(supabase: SupabaseClient, razorpay: Razorpay,
  bookingId: string, orderId: string, paymentId: string, webhook = false) {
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

  async function sendReceipt() {
    return deliverReceipt(supabase,{
      order:orderId,payment:paymentId,category:'Consultation',currency:booking.currency || 'INR',
      amount:Number(booking.deposit_amount),date:booking.created_at,
      items:[booking.package_title || 'Coaching consultation'],
      status:booking.refund_status==='due'?'refund due':'paid',
    },booking.client_email ? {email:booking.client_email} : {userId:booking.user_id});
  }

  // Idempotent re-verification after a successful confirmation.
  if (booking.status !== 'pending_payment') {
    if (booking.razorpay_payment_id === paymentId) {
      if (webhook && booking.status==='confirmed' && !await sendReceipt()) return fail('Receipt delivery pending.',503);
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
    if (payment.status !== 'captured' || payment.captured !== true || Number(payment.amount_refunded) !== 0) {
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
      if (webhook && current.status==='confirmed' && !await sendReceipt()) return fail('Receipt delivery pending.',503);
        return NextResponse.json({ verified: true, booking: current }, { headers: { 'Cache-Control': 'private, no-store' } });
      }
      return fail('Payment was received but the booking could not be confirmed. Please contact support.', 409);
    }

    // Lock the slot before doing any slower email work.
    const bookingCoach = normalizeCoachId(
      booking.coach_id,
      booking.package_id === SAKETH_CONSULTATION_ID ? 'saketh' : 'akash'
    );
    const { error: slotError } = booking.reserved_until ? { error: null } : await supabase
      .from('training_slots')
      .update({ status: 'booked', hold_expires_at: null })
      .eq('id', makeTrainingSlotId(booking.session_date, booking.session_time, bookingCoach))
      .eq('status', 'held');
    if (slotError) {
      // The booking is paid; surface a support-worthy warning without losing it.
      console.error('Training slot could not be marked booked:', slotError);
    }

    // Notify both sides of the confirmation. A missing Resend key or provider
    // error must never invalidate a paid booking.
    const confirmedBooking = normalizeTrainingBooking(updated);
    const [receipt] = await Promise.allSettled([
      sendReceipt(),
      sendConsultationBookedEmail(confirmedBooking),
      notifyAdmins(supabase, {kind:'consultation',id:bookingId,booking:confirmedBooking,
        summary:[confirmedBooking.packageTitle,confirmedBooking.date,confirmedBooking.time+' IST'].join(' · ')}),
    ]);

    if (webhook && (receipt.status!=='fulfilled' || !receipt.value)) return fail('Receipt delivery pending.',503);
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
