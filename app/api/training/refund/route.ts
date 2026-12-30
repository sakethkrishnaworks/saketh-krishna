import {notifyAdmins} from '../../../../src/lib/adminAlerts';
import {coachingUpdate} from '../../../../src/lib/email';
import { paymentKeys } from '../../../../src/lib/razorpayServer';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { validFee } from '../../../../src/lib/consultation';
import { LEGACY_TRAINING_DEPOSIT } from '../../../../src/lib/training';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { requireAdmin } from '../../../../src/lib/serverAuth';

export const runtime = 'nodejs';

interface RefundBody {
  bookingId?: string;
}

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message, refunded: false },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

/**
 * Marks a confirmed consultation as attended. Legacy ₹199 deposits are
 * refunded; current ₹299 fees remain membership credit.
 * Admin-only: the client never receives a refund without this action, so
 * cancellations and no-shows remain non-refundable by construction.
 */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (!admin.ok) return fail(admin.message, admin.status);

  const supabase = createServerClient(true);
  if (!supabase) return fail('Refunds are temporarily unavailable.', 503);

  const { keyId, keySecret } = paymentKeys();

  const body = (await request.json().catch(() => null)) as RefundBody | null;
  const bookingId = typeof body?.bookingId === 'string' ? body.bookingId.trim() : '';
  if (!/^trn_[A-Za-z0-9-]{10,}$/.test(bookingId)) return fail('Invalid booking reference.');

  const { data: booking, error: lookupError } = await supabase
    .from('training_bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle();

  if (lookupError) {
    console.error('Training booking lookup failed:', lookupError);
    return fail('Could not load this booking.', 500);
  }
  if (!booking) return fail('Booking not found.', 404);

  // Idempotent: a repeated click returns the existing refund instead of charging twice.
  if (booking.refund_status === 'refunded' || booking.status === 'attended') {
    return NextResponse.json(
      { attended: true, refunded: booking.refund_status === 'refunded', refund_id: booking.refund_id ?? null, booking },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
  if (booking.status !== 'confirmed') {
    return fail('Only confirmed consultations can be marked attended.', 409);
  }
  // New discovery calls earn membership credit and never trigger an attendance refund.
  if (validFee(Number(booking.deposit_amount)) && booking.refund_status === 'not_due') {
    const { data: attended, error } = await supabase.from('training_bookings')
      .update({ status: 'attended', admin_seen: true, updated_at: new Date().toISOString() })
      .eq('id', bookingId).eq('status', 'confirmed').select('*').maybeSingle();
    if (error || !attended) return fail('Could not mark this consultation attended.', 409);
    const name=booking.coach_id==='saketh'||booking.package_id==='saketh-consultation'?'Saketh':'Akash';
    await Promise.allSettled([
      notifyAdmins(supabase,{kind:'journey',id:bookingId,summary:name+' · Call completed. Review the consultation and send a plan recommendation.'}),
      coachingUpdate(booking.client_email||'','Your call with '+name+' is complete',
        'Your coach will review your goals. Check My training for your recommendation and message the team with questions.',bookingId+'-attended')
    ]);
    return NextResponse.json({ attended: true, refunded: false, booking: attended },
      { headers: { 'Cache-Control': 'private, no-store' } });
  }
  if (Number(booking.deposit_amount) !== LEGACY_TRAINING_DEPOSIT) {
    return fail('Only legacy ₹199 deposits are eligible for an attendance refund.', 409);
  }
  if (typeof booking.razorpay_payment_id !== 'string' || !booking.razorpay_payment_id.trim()) {
    return fail('This booking has no captured payment to refund.', 409);
  }
  if (booking.refund_status === 'forfeited' || booking.refund_status === 'not_due') {
    return fail('This booking is not eligible for a deposit refund.', 409);
  }
  // Attendance for current ₹299 consultations is recorded above without any
  // payment-provider call. Only legacy refunds require Razorpay credentials.
  if (!keyId || !keySecret) return fail('Refunds are temporarily unavailable.', 503);

  try {
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const refund = await razorpay.payments.refund(booking.razorpay_payment_id, {
      amount: LEGACY_TRAINING_DEPOSIT * 100,
      speed: 'normal',
      notes: {
        training_booking_id: bookingId,
        reason: 'Training consultation attended — ₹199 deposit refund',
      },
    });

    const { data: updated, error: updateError } = await supabase
      .from('training_bookings')
      .update({
        status: 'attended',
        refund_status: 'refunded',
        refund_id: refund.id,
        admin_seen: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bookingId)
      .select('*')
      .maybeSingle();

    if (updateError) {
      // The money has been refunded; never pretend otherwise. Flag for follow-up.
      console.error('Refund issued but booking update failed:', updateError);
      return NextResponse.json(
        {
          error: `Refund ${refund.id} was issued but the booking record could not be updated. Record it manually.`,
          refunded: true,
          refund_id: refund.id,
        },
        { status: 500, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    return NextResponse.json(
      { refunded: true, refund_id: refund.id, booking: updated },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Training deposit refund failed:', error);
    return fail('The refund could not be issued. Please retry or process it in Razorpay.', 502);
  }
}
