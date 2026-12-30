import { paymentKeys } from '../../../../src/lib/razorpayServer';
import { consultationTitle, parseServices, dietInterest } from '../../../../src/lib/sakethServices';
import { parseApplication, applicationRates, plans } from '../../../../src/lib/akApplication';
import { validFee } from '../../../../src/lib/consultation';
import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import {
  TRAINING_BOOKING_HORIZON_DAYS,
  TRAINING_DEPOSIT,

  getBundledBookingPackage,
  getTrainingPackage,
  isCoachId,
  isTrainingSlotPast,
  isValidEmail,
  isValidTrainingPhone,
  makeTrainingSlotId,
  normalizeCoachId,
  toTrainingDateString,
} from '../../../../src/lib/training';
import type { CoachId } from '../../../../src/types';
import { createServerClient } from '../../../../src/lib/serverSupabase';

export const runtime = 'nodejs';

const CURRENCY = 'INR';
const HOLD_MINUTES = 10;
const MAX_NAME = 80;
const MAX_PHONE = 24;

interface CreateOrderBody {
  serviceInterests?: unknown;
  expectedFee?: number;
  application?: Record<string,unknown>;
  packageId?: string;
  coachId?: string;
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

  const { keyId, keySecret } = paymentKeys();
  if (!keyId || !keySecret) {
    return fail('Consultation payments are temporarily unavailable.', 503);
  }

  const body = (await request.json().catch(() => null)) as CreateOrderBody | null;
  if (!body) return fail('Invalid booking details.');

  const packageId = typeof body.packageId === 'string' ? body.packageId.trim() : '';
  const suppliedCoachId = typeof body.coachId === 'string' ? body.coachId.trim() : '';
  if (suppliedCoachId && !isCoachId(suppliedCoachId)) {
    return fail('Please choose a valid coach calendar.');
  }
  const coachId: CoachId = isCoachId(suppliedCoachId) ? suppliedCoachId : 'akash';
  const customPlans = Array.isArray(body.serviceInterests) && body.serviceInterests.some(id=>typeof id==='string'&&id.startsWith('plan:'));
  const catalog = customPlans ? await supabase.from('dietplans').select('id,title') : null;
  if(catalog?.error)return fail('Unable to verify your selection. Please retry.',503);
  const interests = parseServices(body.serviceInterests,(catalog?.data??[]).map(dietInterest));
  if (!interests || (coachId !== 'saketh' && interests.length)) {
    return fail('Please choose valid services for this coach.');
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const suppliedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const time = typeof body.time === 'string' ? body.time.trim() : '';

  // Packages now live in `training_packages` so the admin can edit titles and
  // images. Fall back to the bundled catalog on a fresh database. Saketh's
  // discovery call is bundled because it has no training package row.
  let pkg: { id: string; title: string } | undefined = getBundledBookingPackage(
    packageId,
    coachId
  );
  const planKey=packageId.slice(3) as keyof typeof plans;
  const isApplication=coachId==='akash' && packageId.startsWith('ak-') && Object.hasOwn(plans,planKey);
  if (isApplication) {
    pkg={id:packageId,title:plans[planKey][0]};
  } else if (coachId === 'akash') {
    const { data: packageRow, error: packageError } = await supabase
      .from('training_packages')
      .select('*')
      .eq('id', packageId)
      .maybeSingle();
    if (packageError) {
      console.info('Training package lookup fell back to bundled catalog:', packageError.message);
    }
    if (packageRow?.id && normalizeCoachId(packageRow.coach_id, 'akash') === coachId) {
      pkg = { id: String(packageRow.id), title: String(packageRow.title ?? 'Training consultation') };
    } else if (packageRow?.id && normalizeCoachId(packageRow.coach_id) !== coachId) {
      pkg = undefined;
    } else if (!pkg) {
      pkg = getTrainingPackage(packageId);
    }
  }
  if (!pkg) return fail('Please choose a valid training package for this coach.');
  if (name.length < 2 || name.length > MAX_NAME) return fail('Please enter your full name.');
  if (!isValidTrainingPhone(phone) || phone.length > MAX_PHONE) {
    return fail('Please enter a valid phone number with 10–15 digits.');
  }
  if (!isBookableDate(date) || !isBookableTime(time) || isTrainingSlotPast(date, time)) {
    return fail('Please choose a published date and time inside the next six months.');
  }

  const { data: settings, error: settingsError } = await supabase
    .from('site_content').select('content').eq('key', 'site').maybeSingle();
  if (settingsError) return fail('Unable to check the current consultation fee. Please retry.', 503);
  const rates=applicationRates(settings?.content?.pages?.Application,settings?.content?.festivals ?? []);
  const fee = isApplication ? Number(rates.registration) : settings?.content?.consultationFee ?? TRAINING_DEPOSIT;
  if (!validFee(fee)) return fail('Consultation pricing is unavailable.', 503);
  if ((body.expectedFee ?? TRAINING_DEPOSIT) !== fee) {
    return fail('The consultation fee has changed. Refresh and review the new fee before paying.', 409);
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

  const application=isApplication ? parseApplication({
    ...body.application,plan:planKey,name,phone,email
  },rates) : null;
  if(isApplication) {
    if(!application) return fail('Please complete your coaching application.');
    if(body.application?.price!==application.price) return fail('Plan price changed. Refresh to review pricing.',409);
    pkg.title=application.plan+' · ₹'+Number(application.price).toLocaleString('en-IN');
  }
  const slotId = makeTrainingSlotId(date, time, coachId);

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
  const atomic = process.env.TRAINING_ATOMIC_HOLDS === 'true';
  const holdExpiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();
  const bookingRow: Record<string, unknown> = {
    ...(atomic ? { reserved_until: holdExpiresAt } : {}),
    id: bookingId,
    user_id: userId,
    coach_id: coachId,
    package_id: pkg.id,
    package_title: consultationTitle(pkg.title, interests, settings?.content?.pages?.Consultation),
    client_name: name,
    phone,
    client_email: email,
    session_date: date,
    session_time: time,
    deposit_amount: fee,
    currency: CURRENCY,
    status: 'pending_payment',
    admin_seen: false,
    refund_status: 'not_due',
  };

  // Keep checkout working while the coach/meeting-link migrations are being
  // rolled out. Columns are removed one at a time as PostgREST reports them.
  let insertError: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const result = await supabase.from('training_bookings').insert(bookingRow);
    insertError = result.error;
    if (!insertError) break;
    if (atomic) {
      if (insertError.code === 'P0001') return fail('Slot no longer available. Please choose another time.', 409);
      break;
    }

    let stripped = false;
    if ('client_email' in bookingRow && missingColumn(insertError, 'client_email')) {
      delete bookingRow.client_email;
      stripped = true;
      console.warn(
        'training_bookings.client_email is missing; run scripts/consultation-meeting-migration.sql.'
      );
    } else if ('coach_id' in bookingRow && missingColumn(insertError, 'coach_id')) {
      delete bookingRow.coach_id;
      stripped = true;
      console.warn(
        'training_bookings.coach_id is missing; run scripts/training-coach-migration.sql.'
      );
    }
    if (!stripped) break;
  }

  if (insertError) {
    console.error('Training booking insert failed:', insertError);
    return fail('Could not create the booking. Please try again.', 500);
  }

  // Older schemas use a conditional update until the reservation trigger is installed.
  if (!atomic) {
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
  }

  try {
    if(application){
      const {error}=await supabase.storage.from('coaching-private').upload(
        'coaching-applications/'+bookingId+'.json',
        JSON.stringify({...application,date:new Date().toISOString()}),
        {contentType:'application/json',upsert:false}
      );
      if(error) throw error;
    }
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: fee * 100,
      currency: CURRENCY,
      receipt: `sk_training_${Date.now()}`,
      notes: {
        training_booking_id: bookingId,
        package_id: pkg.id,
        package_title: pkg.title,
        coach_id: coachId,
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
    console.error('Training deposit order creation failed:', Number((error as { statusCode?: number })?.statusCode) || 'unavailable');
    if (!atomic) await supabase.from('training_slots').update({ status: 'open', hold_expires_at: null }).eq('id', slotId).eq('status', 'held').eq('hold_expires_at', holdExpiresAt);
    await supabase.from('training_bookings').update({ status: 'cancelled' }).eq('id', bookingId).eq('status', 'pending_payment');
    return fail('Could not start the consultation payment. Please try again.', 500);
  }
}
