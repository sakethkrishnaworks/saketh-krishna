import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import {
  TRAINING_BOOKING_HORIZON_DAYS,
  TRAINING_DEPOSIT,
  TRAINING_DEPOSIT_PAISE,
  getTrainingPackage,
  isTrainingSlotPast,
  isValidEmail,
  isValidTrainingPhone,
  makeTrainingSlotId,
  toTrainingDateString,
} from '../../../../src/lib/training';
import { createServerClient } from '../../../../src/lib/serverSupabase';

export const runtime = 'nodejs';

const CURRENCY = 'INR';
const HOLD_MINUTES = 10;
const MAX_NAME = 80;
const MAX_PHONE = 24;

interface CreateOrderBody {
  packageId?: string;
  name?: string;
  phone?: string;
  email?: string;
  date?: string;
  time?: string;
}

/** PostgREST reports a missing column as 42703 or PGRST204. */
function missingColumn(error: { code?: string; message?: string } | null, column: string): boolean {
  if (!error) return false;
  const named = new RegExp(column, 'i').test(error.message ?? '');
  return named || error.code === 'PGRST204' || error.code === '42703';
}

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

/** YYYY-MM-DD only, inside the public booking horizon (IST calendar days). */
function isBookableDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const selected = Date.UTC(year, month - 1, day);
  if (new Date(selected).toISOString().slice(0, 10) !== value) return false;
  const [todayYear, todayMonth, todayDay] = toTrainingDateString().split('-').map(Number);
  const start = Date.UTC(todayYear, todayMonth - 1, todayDay);
  return selected >= start && selected <= start + TRAINING_BOOKING_HORIZON_DAYS * 86_400_000;
}

/** HH:MM, 24-hour. */
function isBookableTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export async function POST(request: NextRequest) {
  const supabase = createServerClient(true);
  if (!supabase) {
    return fail('Consultation payments are temporarily unavailable.', 503);
  }

  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return fail('Consultation payments are temporarily unavailable.', 503);
  }

  const body = (await request.json().catch(() => null)) as CreateOrderBody | null;
  if (!body) return fail('Invalid booking details.');

  const packageId = typeof body.packageId === 'string' ? body.packageId.trim() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const suppliedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const time = typeof body.time === 'string' ? body.time.trim() : '';

  // Packages now live in `training_packages` so the admin can edit titles and
  // images. Fall back to the bundled catalog on a fresh database.
  let pkg: { id: string; title: string } | undefined;
  const { data: packageRow, error: packageError } = await supabase
    .from('training_packages')
    .select('id, title')
    .eq('id', packageId)
    .maybeSingle();
  if (packageError) {
    console.info('Training package lookup fell back to bundled catalog:', packageError.message);
  }
  if (packageRow?.id) {
    pkg = { id: String(packageRow.id), title: String(packageRow.title ?? 'Training consultation') };
  } else {
    pkg = getTrainingPackage(packageId);
  }
  if (!pkg) return fail('Please choose a valid training package.');
  if (name.length < 2 || name.length > MAX_NAME) return fail('Please enter your full name.');
  if (!isValidTrainingPhone(phone) || phone.length > MAX_PHONE) {
    return fail('Please enter a valid phone number with 10–15 digits.');
  }
  if (!isBookableDate(date) || !isBookableTime(time) || isTrainingSlotPast(date, time)) {
    return fail('Please choose a published date and time inside the next six months.');
  }

  // Optional account link. Guest checkout is allowed by design, but an email
  // is required so the meeting link can be delivered.
  let userId: string | null = null;
  let accountEmail = '';
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (token) {
    const { data } = await supabase.auth.getUser(token);
    userId = data?.user?.id ?? null;
    accountEmail = data?.user?.email ?? '';
  }
  const email = suppliedEmail || accountEmail.trim().toLowerCase();
  if (!isValidEmail(email)) {
    return fail('Please enter a valid email address so we can send your meeting link.');
  }

  const slotId = makeTrainingSlotId(date, time);

  // Reclaim holds and pending attempts abandoned by other visitors.
  const staleBefore = new Date(Date.now() - HOLD_MINUTES * 60_000).toISOString();
  await supabase
    .from('training_slots')
    .update({ status: 'open', hold_expires_at: null })
    .eq('status', 'held')
    .lt('hold_expires_at', new Date().toISOString());
  await supabase
    .from('training_bookings')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('status', 'pending_payment')
    .lt('created_at', staleBefore);

  const { data: slot, error: slotError } = await supabase
    .from('training_slots')
    .select('id, status')
    .eq('id', slotId)
    .maybeSingle();

  if (slotError) {
    console.error('Training slot lookup failed:', slotError);
    return fail('Could not check availability. Please try again.', 500);
  }
  if (!slot) return fail('That consultation slot is no longer available.', 409);
  if (slot.status !== 'open') {
    return fail('That consultation slot has just been taken. Please choose another time.', 409);
  }

  const bookingId = `trn_${randomUUID()}`;
  const bookingRow = {
    id: bookingId,
    user_id: userId,
    package_id: pkg.id,
    package_title: pkg.title,
    client_name: name,
    phone,
    client_email: email,
    session_date: date,
    session_time: time,
    deposit_amount: TRAINING_DEPOSIT,
    currency: CURRENCY,
    status: 'pending_payment',
    admin_seen: false,
    refund_status: 'not_due',
  };
  let { error: insertError } = await supabase.from('training_bookings').insert(bookingRow);

  // Keep checkout working while the meeting-link migration is being rolled
  // out. The email is still used for this request's notifications.
  if (missingColumn(insertError, 'client_email')) {
    console.warn(
      'training_bookings.client_email is missing; run scripts/consultation-meeting-migration.sql.'
    );
    const legacyRow: Record<string, unknown> = { ...bookingRow };
    delete legacyRow.client_email;
    ({ error: insertError } = await supabase.from('training_bookings').insert(legacyRow));
  }

  if (insertError) {
    console.error('Training booking insert failed:', insertError);
    return fail('Could not create the booking. Please try again.', 500);
  }

  // Atomic hold: only succeeds while the slot is still open.
  const holdExpiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();
  const { data: held, error: holdError } = await supabase
    .from('training_slots')
    .update({ status: 'held', hold_expires_at: holdExpiresAt })
    .eq('id', slotId)
    .eq('status', 'open')
    .select('id')
    .maybeSingle();

  if (holdError || !held) {
    await supabase.from('training_bookings').delete().eq('id', bookingId);
    return fail('That consultation slot has just been taken. Please choose another time.', 409);
  }

  try {
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: TRAINING_DEPOSIT_PAISE,
      currency: CURRENCY,
      receipt: `sk_training_${Date.now()}`,
      notes: {
        training_booking_id: bookingId,
        package_id: pkg.id,
        package_title: pkg.title,
        environment: process.env.NODE_ENV ?? 'development',
      },
    });

    const { error: updateError } = await supabase
      .from('training_bookings')
      .update({ razorpay_order_id: order.id, updated_at: new Date().toISOString() })
      .eq('id', bookingId);

    if (updateError) throw updateError;

    return NextResponse.json(
      {
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        booking_id: bookingId,
        key_id: keyId,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Training deposit order creation failed:', error);
    await supabase.from('training_slots').update({ status: 'open', hold_expires_at: null }).eq('id', slotId).eq('status', 'held');
    await supabase.from('training_bookings').update({ status: 'cancelled' }).eq('id', bookingId);
    return fail('Could not start the consultation payment. Please try again.', 500);
  }
}
