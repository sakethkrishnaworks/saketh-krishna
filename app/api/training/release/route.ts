import { NextRequest, NextResponse } from 'next/server';
import {
  SAKETH_CONSULTATION_ID,
  makeTrainingSlotId,
  normalizeCoachId,
} from '../../../../src/lib/training';
import { createServerClient } from '../../../../src/lib/serverSupabase';

export const runtime = 'nodejs';

interface ReleaseBody {
  bookingId?: string;
}

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

/**
 * Releases a pending, unpaid booking. Called when checkout is dismissed or a
 * payment fails. Only pending bookings can be released; the random booking id
 * acts as the capability for guest checkout.
 */
export async function POST(request: NextRequest) {
  const supabase = createServerClient(true);
  if (!supabase) return fail('Training deposits are temporarily unavailable.', 503);

  const body = (await request.json().catch(() => null)) as ReleaseBody | null;
  const bookingId = typeof body?.bookingId === 'string' ? body.bookingId.trim() : '';
  if (!/^trn_[A-Za-z0-9-]{10,}$/.test(bookingId)) return fail('Invalid booking reference.');

  const { data: booking, error: lookupError } = await supabase
    .from('training_bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle();

  if (lookupError) {
    console.error('Training booking lookup failed:', lookupError);
    return fail('Could not release this booking. Please try again.', 500);
  }
  if (!booking) return fail('Booking not found.', 404);
  if (booking.status !== 'pending_payment') {
    return fail('Only unpaid bookings can be released.', 409);
  }

  const { data: released, error: updateError } = await supabase
    .from('training_bookings')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('status', 'pending_payment')
    .select('id')
    .maybeSingle();

  if (updateError) {
    console.error('Training booking release failed:', updateError);
    return fail('Could not release this booking. Please try again.', 500);
  }

  if (!released) return fail('This booking has already been processed and cannot be released.', 409);

  if (booking.reserved_until) return NextResponse.json({ released: true }, { headers: { 'Cache-Control': 'private, no-store' } });

  const bookingCoach = normalizeCoachId(
    booking.coach_id,
    booking.package_id === SAKETH_CONSULTATION_ID ? 'saketh' : 'akash'
  );
  const { error: slotError } = await supabase
    .from('training_slots')
    .update({ status: 'open', hold_expires_at: null })
    .eq('id', makeTrainingSlotId(booking.session_date, booking.session_time, bookingCoach))
    .eq('status', 'held');

  if (slotError) {
    console.error('Training slot release failed:', slotError);
    return fail('Booking released, but the slot could not be re-opened. Please refresh.', 500);
  }

  return NextResponse.json({ released: true }, { headers: { 'Cache-Control': 'private, no-store' } });
}
