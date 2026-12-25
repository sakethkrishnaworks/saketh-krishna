import { Resend } from 'resend';
import type { TrainingBooking } from '../types';
import { formatTrainingDate, formatTrainingTime } from './training';

/**
 * Transactional email for consultations.
 *
 * Resend is optional in local development: without RESEND_API_KEY the helpers
 * report `not-configured` and the booking flow keeps working. The admin console
 * surfaces that state so a meeting link is never silently lost.
 */

const DEFAULT_FROM = 'Fit Kaizen <onboarding@resend.dev>';

export type EmailResult =
  | { sent: true }
  | { sent: false; reason: 'not-configured' | 'missing-email' | 'missing-link' | 'provider-error' };

let cached: Resend | null | undefined;

function client(): Resend | null {
  if (cached !== undefined) return cached;
  const key = process.env.RESEND_API_KEY?.trim();
  cached = key ? new Resend(key) : null;
  return cached;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function fromAddress(): string {
  return process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM;
}

function replyToAddress(): string | undefined {
  return process.env.RESEND_REPLY_TO?.trim() || undefined;
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || 'there';
}

function dateLabel(date: string): string {
  const parsed = new Date(`${date}T12:00:00+05:30`);
  if (!Number.isFinite(parsed.getTime())) return formatTrainingDate(date);
  return parsed.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function timeLabel(time: string): string {
  return `${formatTrainingTime(time)} IST`;
}

function reference(booking: TrainingBooking): string {
  return booking.razorpayPaymentId || booking.id;
}

function shell(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f3f1ed;color:#171717;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(title)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f1ed;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #ddd8d0;">
            <tr>
              <td style="background:#080808;padding:22px 28px;color:#ffffff;">
                <span style="font-size:12px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;">Fit Kaizen</span>
                <span style="display:block;margin-top:6px;font-size:11px;letter-spacing:.08em;color:#bdbdbd;">Private coaching by Saketh Krishna</span>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 28px 8px;">
                <div style="height:2px;width:42px;background:#ff6b2c;margin-bottom:22px;"></div>
                ${body}
              </td>
            </tr>
            <tr>
              <td style="padding:22px 28px 28px;color:#777;font-size:11px;line-height:1.7;border-top:1px solid #ede9e2;">
                You are receiving this because you booked a Fit Kaizen consultation.
                Reply to this email if anything looks wrong.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function detailsTable(booking: TrainingBooking): string {
  const rows: Array<[string, string]> = [
    ['Program', booking.packageTitle],
    ['Date', dateLabel(booking.date)],
    ['Time', timeLabel(booking.time)],
    ['Session', '1:1 consultation'],
    ['Paid', `₹${booking.depositAmount} · membership credit`],
    ['Reference', reference(booking)],
  ];
  const cells = rows
    .map(
      ([label, value]) => `<tr>
        <td style="padding:9px 0;border-bottom:1px solid #eee9e1;color:#777;font-size:12px;width:38%;">${esc(label)}</td>
        <td style="padding:9px 0;border-bottom:1px solid #eee9e1;color:#171717;font-size:13px;font-weight:600;">${esc(value)}</td>
      </tr>`
    )
    .join('');
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0 8px;">${cells}</table>`;
}

async function send(options: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<EmailResult> {
  const resend = client();
  if (!resend) return { sent: false, reason: 'not-configured' };
  const recipients = (Array.isArray(options.to) ? options.to : [options.to])
    .map((value) => value.trim())
    .filter(Boolean);
  if (!recipients.length) return { sent: false, reason: 'missing-email' };

  try {
    const { error } = await resend.emails.send({
      from: fromAddress(),
      to: recipients,
      subject: options.subject,
      html: options.html,
      text: options.text,
      replyTo: options.replyTo,
    });
    if (error) {
      console.error('Resend rejected an email:', error);
      return { sent: false, reason: 'provider-error' };
    }
    return { sent: true };
  } catch (error) {
    console.error('Resend email failed:', error);
    return { sent: false, reason: 'provider-error' };
  }
}

/** Confirmation to the client immediately after a verified payment. */
export async function sendConsultationBookedEmail(booking: TrainingBooking): Promise<EmailResult> {
  const email = booking.clientEmail?.trim().toLowerCase();
  if (!email) return { sent: false, reason: 'missing-email' };

  const timing = `${dateLabel(booking.date)} at ${timeLabel(booking.time)}`;
  const body = `
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;color:#111;">Your consultation is booked</h1>
    <p style="margin:0 0 14px;font-size:14px;line-height:1.75;color:#444;">Hi ${esc(firstName(booking.clientName))}, your payment is confirmed and your consultation is on the calendar.</p>
    <p style="margin:0 0 4px;font-size:14px;line-height:1.75;color:#444;"><strong style="color:#111;">${esc(timing)}</strong></p>
    <p style="margin:0;font-size:13px;line-height:1.7;color:#666;">Your coach will email the Zoom or Google Meet link before the session. It will also appear on your Fit Kaizen dashboard once it is added.</p>
    ${detailsTable(booking)}
    <p style="margin:14px 0 0;font-size:12px;line-height:1.75;color:#666;">The ₹${booking.depositAmount} consultation fee is held as credit toward your first membership. If you need to reschedule, reply to this email as early as possible.</p>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#333;">— Saketh &amp; the Fit Kaizen team</p>`;

  const text = [
    'Your Fit Kaizen consultation is booked.',
    `Hi ${firstName(booking.clientName)}, your payment is confirmed.`,
    '',
    `Program: ${booking.packageTitle}`,
    `Date: ${dateLabel(booking.date)}`,
    `Time: ${timeLabel(booking.time)}`,
    `Paid: ₹${booking.depositAmount} (membership credit)`,
    `Reference: ${reference(booking)}`,
    '',
    'Your coach will email the Zoom or Google Meet link before the session. It will also appear on your Fit Kaizen dashboard once added.',
    'If you need to reschedule, reply to this email as early as possible.',
    '',
    '— Saketh & the Fit Kaizen team',
  ].join('\n');

  return send({
    to: email,
    subject: `Consultation booked — ${dateLabel(booking.date)}, ${timeLabel(booking.time)}`,
    html: shell('Your Fit Kaizen consultation is booked', body),
    text,
    replyTo: replyToAddress(),
  });
}

/** Meeting link email sent from the admin console. */
export async function sendMeetingLinkEmail(booking: TrainingBooking): Promise<EmailResult> {
  const email = booking.clientEmail?.trim().toLowerCase();
  if (!email) return { sent: false, reason: 'missing-email' };
  const link = booking.meetingLink?.trim();
  if (!link) return { sent: false, reason: 'missing-link' };

  const timing = `${dateLabel(booking.date)} at ${timeLabel(booking.time)}`;
  const body = `
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;color:#111;">Your meeting link is ready</h1>
    <p style="margin:0 0 14px;font-size:14px;line-height:1.75;color:#444;">Hi ${esc(firstName(booking.clientName))}, here is the link for your Fit Kaizen consultation.</p>
    <p style="margin:0 0 6px;font-size:14px;line-height:1.75;color:#444;"><strong style="color:#111;">${esc(timing)}</strong></p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0 6px;">
      <tr>
        <td style="background:#080808;">
          <a href="${esc(link)}" target="_blank" rel="noreferrer" style="display:inline-block;padding:14px 24px;color:#ffffff;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;">Join the consultation</a>
        </td>
      </tr>
    </table>
    <p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#777;word-break:break-all;">${esc(link)}</p>
    ${detailsTable(booking)}
    <p style="margin:14px 0 0;font-size:12px;line-height:1.75;color:#666;">Please join a couple of minutes early from a quiet place with your camera and microphone ready. The ₹${booking.depositAmount} fee remains credit toward your first membership. If you need to reschedule, reply to this email.</p>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#333;">— Saketh &amp; the Fit Kaizen team</p>`;

  const text = [
    'Your Fit Kaizen meeting link is ready.',
    `Hi ${firstName(booking.clientName)}, here is the link for your consultation.`,
    '',
    `Date: ${dateLabel(booking.date)}`,
    `Time: ${timeLabel(booking.time)}`,
    `Join: ${link}`,
    `Program: ${booking.packageTitle}`,
    `Paid: ₹${booking.depositAmount} (membership credit)`,
    `Reference: ${reference(booking)}`,
    '',
    'Please join a couple of minutes early. If you need to reschedule, reply to this email.',
    '',
    '— Saketh & the Fit Kaizen team',
  ].join('\n');

  return send({
    to: email,
    subject: `Meeting link — your Fit Kaizen consultation on ${dateLabel(booking.date)}`,
    html: shell('Your Fit Kaizen meeting link', body),
    text,
    replyTo: replyToAddress(),
  });
}

/** Alert the coaching team as soon as a paid consultation is confirmed. */
export async function sendNewBookingAdminEmail(
  booking: TrainingBooking,
  adminEmails: string[]
): Promise<EmailResult> {
  const recipients = Array.from(
    new Set(
      adminEmails
        .map((email) => email.trim().toLowerCase())
        .filter((email) => email.includes('@'))
    )
  ).slice(0, 8);
  if (!recipients.length) return { sent: false, reason: 'missing-email' };

  const body = `
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;color:#111;">New consultation booked</h1>
    <p style="margin:0 0 14px;font-size:14px;line-height:1.75;color:#444;">${esc(booking.clientName)} has paid ₹${booking.depositAmount} for a consultation.</p>
    ${detailsTable(booking)}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 0;">
      <tr><td style="padding:9px 0;border-bottom:1px solid #eee9e1;color:#777;font-size:12px;width:38%;">Phone</td><td style="padding:9px 0;border-bottom:1px solid #eee9e1;font-size:13px;font-weight:600;"><a href="tel:${esc(booking.phone)}" style="color:#111;">${esc(booking.phone)}</a></td></tr>
      <tr><td style="padding:9px 0;border-bottom:1px solid #eee9e1;color:#777;font-size:12px;">Email</td><td style="padding:9px 0;border-bottom:1px solid #eee9e1;font-size:13px;font-weight:600;">${booking.clientEmail ? `<a href="mailto:${esc(booking.clientEmail)}" style="color:#111;">${esc(booking.clientEmail)}</a>` : 'Not provided'}</td></tr>
      <tr><td style="padding:9px 0;color:#777;font-size:12px;">Booking</td><td style="padding:9px 0;font-size:12px;font-weight:600;word-break:break-all;">${esc(booking.id)}</td></tr>
    </table>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.75;color:#444;">Open <strong>Admin → Training</strong>, add the Zoom or Google Meet link, and send it to the client from the booking card.</p>`;

  const text = [
    'New Fit Kaizen consultation booked.',
    '',
    `Client: ${booking.clientName}`,
    `Phone: ${booking.phone}`,
    `Email: ${booking.clientEmail || 'Not provided'}`,
    `Program: ${booking.packageTitle}`,
    `Date: ${dateLabel(booking.date)}`,
    `Time: ${timeLabel(booking.time)}`,
    `Paid: ₹${booking.depositAmount}`,
    `Payment: ${reference(booking)}`,
    `Booking: ${booking.id}`,
    '',
    'Open Admin → Training to add the meeting link and send it to the client.',
  ].join('\n');

  return send({
    to: recipients,
    subject: `New consultation — ${booking.clientName}, ${dateLabel(booking.date)} at ${timeLabel(booking.time)}`,
    html: shell('New consultation booked', body),
    text,
    replyTo: booking.clientEmail || undefined,
  });
}

export function renewalSetup(){
  if(!emailConfigured())return 'Missing RESEND_API_KEY';
  if(!process.env.RESEND_FROM_EMAIL?.trim() || /@resend\.dev\b/i.test(fromAddress()))return 'Set RESEND_FROM_EMAIL to a verified sender';
  return null;
}

export async function sendRenewalEmail(to:string,end:string,key:string){
  const resend=client();
  if(!resend || renewalSetup())return false;
  const subject='Your Fit Kaizen membership ends on '+dateLabel(end);
  const url='https://www.fitkaizen.in/account/membership';
  const text=subject+'. Review your membership and message your coach about renewal: '+url;
  const html=shell(subject,`<h1 style="font-size:24px">${esc(subject)}</h1>
    <p>To continue your program, review your membership and message your coach about renewal.</p>
    <p><a style="display:inline-block;background:#ff804c;padding:14px 20px;color:#111;text-decoration:none" href="${url}">Review membership</a></p>
    <p>If you have already renewed, no further action is needed.</p>`)
    .replace('you booked a Fit Kaizen consultation','you have a Fit Kaizen coaching membership');
  const result=await resend.emails.send({from:fromAddress(),to,subject,html,text,replyTo:replyToAddress()},{idempotencyKey:key});
  return Boolean(result.data?.id && !result.error);
}
