import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../src/lib/serverAuth';
import { createServerClient } from '../../../../../src/lib/serverSupabase';
import { emailConfigured, sendMeetingLinkEmail } from '../../../../../src/lib/email';
import { isValidEmail, normalizeTrainingBooking } from '../../../../../src/lib/training';

export const runtime = 'nodejs';

const MAX_LINK = 500;

interface MeetingBody {
  bookingId?: string;
  meetingLink?: string;
  clientEmail?: string;
}

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

/** Only https meeting URLs are accepted; this value is emailed and linked. */
function validMeetingLink(value: string): boolean {
  if (value.length < 12 || value.length > MAX_LINK) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname.includes('.'));
  } catch {
    return false;
  }
}

function missingColumn(error: { code?: string; message?: string } | null): boolean {
  return Boolean(
    error &&
      (error.code === '42703' ||
        error.code === 'PGRST204' ||
        /meeting_link|client_email|meeting_sent_at/i.test(error.message ?? ''))
  );
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (!admin.ok) return fail(admin.message, admin.status);

  const db = createServerClient(true);
  if (!db) return fail('Consultation management is temporarily unavailable.', 503);

  const body = (await request.json().catch(() => null)) as MeetingBody | null;
  const bookingId = typeof body?.bookingId === 'string' ? body.bookingId.trim() : '';
  const meetingLink = typeof body?.meetingLink === 'string' ? body.meetingLink.trim() : '';
  const emailInput = typeof body?.clientEmail === 'string' ? body.clientEmail.trim().toLowerCase() : '';

  if (!/^trn_[A-Za-z0-9-]{10,}$/.test(bookingId)) return fail('Invalid booking reference.');
  if (!validMeetingLink(meetingLink)) {
    return fail('Enter a valid https:// Zoom or Google Meet link.');
  }
  if (emailInput && !isValidEmail(emailInput)) {
    return fail('Enter a valid client email address.');
  }

  const { data: existing, error: lookupError } = await db
    .from('training_bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle();

  if (lookupError) {
    console.error('Meeting link booking lookup failed:', lookupError);
    return fail('Could not load this booking. Please retry.', 500);
  }
  if (!existing) return fail('Booking not found.', 404);
  if (existing.status !== 'confirmed' && existing.status !== 'attended') {
    return fail('Only a confirmed or attended consultation can receive a meeting link.', 409);
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {
    meeting_link: meetingLink,
    updated_at: now,
  };
  // An empty field keeps the address already captured at checkout.
  if (emailInput) patch.client_email = emailInput;

  const { data: saved, error: saveError } = await db
    .from('training_bookings')
    .update(patch)
    .eq('id', bookingId)
    .select('*')
    .maybeSingle();

  if (saveError) {
    if (missingColumn(saveError)) {
      return fail(
        'Meeting links are not enabled yet. Run scripts/consultation-meeting-migration.sql in Supabase.',
        503
      );
    }
    console.error('Meeting link save failed:', saveError);
    return fail('Could not save the meeting link. Please retry.', 500);
  }
  if (!saved) return fail('Could not save the meeting link. Please retry.', 500);

  const booking = normalizeTrainingBooking(saved);
  const result = await sendMeetingLinkEmail(booking);

  if (result.sent) {
    const { error: sentError } = await db
      .from('training_bookings')
      .update({ meeting_sent_at: new Date().toISOString() })
      .eq('id', bookingId);
    if (sentError) console.error('Meeting sent timestamp update failed:', sentError);
  }

  const failureReason = result.sent ? null : (result as { reason: string }).reason;
  let message: string;
  if (result.sent) {
    message = `Meeting link emailed to ${booking.clientEmail}. It is also visible on the client dashboard.`;
  } else if (failureReason === 'not-configured') {
    message =
      'Meeting link saved and visible on the client dashboard. Add RESEND_API_KEY to email clients automatically.';
  } else if (failureReason === 'missing-email') {
    message =
      'Meeting link saved and visible on the client dashboard. Add a client email to send it automatically.';
  } else if (failureReason === 'missing-link') {
    message = 'Add a meeting link before sending it to the client.';
  } else {
    message =
      'Meeting link saved and visible on the client dashboard, but the email could not be sent. Check Resend and retry.';
  }

  return NextResponse.json(
    {
      ok: true,
      emailed: result.sent,
      emailConfigured: emailConfigured(),
      message,
      meetingLink: booking.meetingLink,
      meetingSentAt: result.sent ? new Date().toISOString() : booking.meetingSentAt ?? null,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
