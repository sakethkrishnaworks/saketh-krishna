import type { RenewalDetails } from './renewals';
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

const emailLogo = '<img src="https://www.fitkaizen.in/brand/icon-192.png" width="64" height="64" alt="Fit Kaizen" style="display:block;border:0;background-color:#080808;color:white;border-radius:12px">';

function shell(title: string, body: string, receipt = false): string {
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
                ${emailLogo}
                <span style="font-size:12px;font-weight:700;letter-spacing:.28em;text-transform:uppercase;">Fit Kaizen</span>
                <span style="display:block;margin-top:6px;font-size:11px;letter-spacing:.08em;color:#bdbdbd;">${receipt ? 'Online coaching and cookbooks' : 'Private coaching by Saketh Krishna'}</span>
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
                ${receipt ? 'Fit Kaizen billing' : 'You are receiving this because you booked a Fit Kaizen consultation.'}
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
  attachments?: {filename:string; content:Buffer}[];
  idempotencyKey?: string;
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
      attachments: options.attachments,
    }, options.idempotencyKey ? {idempotencyKey:options.idempotencyKey} : undefined);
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
  );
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
    idempotencyKey: "consultation-"+booking.id,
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

export function previewDetails(end:string):RenewalDetails {
  const start=new Date(end+'T00:00:00Z');
  start.setUTCDate(start.getUTCDate()-83);
  return {name:'Saketh',program:'12-week strength & conditioning',coach:'Akash',
    starts:start.toISOString().slice(0,10),preview:true};
}

export function renewalMessage(end:string,details:RenewalDetails) {
  const site='https://www.fitkaizen.in';
  const url=site+'/account/membership';
  const date=dateLabel(end);
  const name=details.name?.trim() || 'there';
  const plan=details.program?.trim() || 'Personal coaching';
  const coach=details.coach?.trim() || 'Fit Kaizen coaching team';
  const subject=(details.preview?'[Preview] ':'')+'Your Fit Kaizen membership ends on '+date;
  const preview=details.preview?'Sample plan for preview only. Your membership has not changed.':'';
  const intro='Your current coaching plan ends on '+date+'. To continue, review your membership and message your coach about the next training block.';
  const rows=[
    ['Membership plan',plan],
    ['Coach',coach],
    ['Start date',dateLabel(details.starts)],
    ['Last active day',date],
  ];
  const footer='Already renewed? You can disregard this reminder.';
  const text=[preview,'Hi '+name+',',intro,rows.map(([label,value])=>label+': '+value).join('\n'),
    'Review membership: '+url,footer,'Fit Kaizen · '+site+'/support'].filter(Boolean).join('\n\n');
  const html=`<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(subject)}</title>
<style>@media only screen and (max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}.headline{font-size:29px!important}.detail{display:block!important;width:auto!important;text-align:left!important;padding:6px 0!important}.value{padding-top:0!important}}</style></head>
<body style="margin:0;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#171717">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview || 'Review your plan details and contact your coach about renewal.')}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f1ec">
<tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td class="pad" bgcolor="#080808" style="padding:28px 36px 32px;border-top:5px solid #ff6b2c;border-radius:18px 18px 0 0">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td width="78" bgcolor="#080808">${emailLogo}</td>
<td style="font: bold 25px Georgia,serif;color:#fff">Fit Kaizen</td></tr></table>
<div style="margin:28px 0 10px;color:#ff905e;font-size:12px;font-weight:bold;letter-spacing:2px">MEMBERSHIP RENEWAL</div>
<h1 class="headline" style="font:normal 35px/1.18 Georgia,serif;color:white;margin:0">Plan your next training block</h1>
</td></tr>
<tr><td class="pad" style="padding:28px 36px 32px;font:16px/1.6 Arial,sans-serif">
${preview?`<p style="margin:0 0 20px;color:#7e350d;background:#fff1e8;padding:10px 14px;font-size:14px">${esc(preview)}</p>`:''}
<p style="margin:0 0 10px;font-size:19px;font-weight:bold">Hi ${esc(name)},</p>
<p style="margin:0 0 22px;color:#3e3e3e">${esc(intro)}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4dfd8;border-radius:12px;background:#faf9f6">
${rows.map(([label,value],i)=>`<tr><td style="padding:5px 16px;${i?'border-top:1px solid #e7e3dd;':''}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
<td class="detail" width="39%" style="font:14px/1.4 Arial,sans-serif;color:#605d58;padding:9px 0">${label}</td>
<td class="detail value" align="right" style="font:bold 15px/1.45 Arial,sans-serif;padding:9px 0;word-break:break-word;color:${i===3?'#a63c0c':'#151515'}">${esc(value)}</td>
</tr></table></td></tr>`).join('')}
</table>
<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="margin-top:24px"><tr>
<td align="center" bgcolor="#ff6b2c" style="border-radius:9px"><a href="${url}" style="display:block;padding:15px 16px;font:bold 16px Arial,sans-serif;color:#080808;text-decoration:none">Review membership &rarr;</a></td>
</tr></table>
<p style="margin:18px 0 0;font-size:14px;color:#595959">${footer}</p>
</td></tr>
<tr><td class="pad" bgcolor="#151515" style="padding:20px 36px;color:#d7d7d7;border-radius:0 0 18px 18px;font:14px/1.6 Arial,sans-serif">
Need help? <a href="${site}/support" style="color:#ff9c71">Contact support</a> &nbsp; &middot; &nbsp; <a href="${site}" style="color:white">fitkaizen.in</a>
</td></tr></table></td></tr></table></body></html>`;
  return {subject,html,text};
}

export async function sendRenewalEmail(to:string,end:string,key:string,details:RenewalDetails){
  const resend=client();
  if(!resend || renewalSetup())return false;
  const result=await resend.emails.send({from:fromAddress(),to,...renewalMessage(end,details),replyTo:replyToAddress()},{idempotencyKey:key});
  return Boolean(result.data?.id && !result.error);
}

export function sendAdminUpdate(kind:'journey'|'nutrition'|'diet'|'application'|'cookbook'|'ticket'|'reply',summary:string,to:string[],key:string) {
  const title={journey:'Coaching update',nutrition:'New booking questionnaire',diet:'New diet questionnaire',application:'New Train with AK registration',cookbook:'Cookbook purchase confirmed',ticket:'New support ticket',reply:'New support reply'}[kind];
  const url='https://www.fitkaizen.in/admin/'+(kind==='journey'?'training?view=followup':kind==='nutrition'?'training':kind==='diet'?'dietPlans':kind==='application'?'members':kind==='cookbook'?'overview':'inbox');
  const action=kind==='journey'?'Review follow-up':kind==='nutrition'?'Review booking':kind==='diet'?'Review questionnaire':kind==='application'?'Review application':kind==='cookbook'?'View sales':'Open support tickets';
  return send({to,idempotencyKey:key,subject:'Fit Kaizen · '+title,
    text:[title,summary,action,url].join('\n'),
    html:shell(title,`<h1 style="font-size:24px">${title}</h1><p>${esc(summary)}</p>
      <a href="${url}" style="display:inline-block;padding:14px 20px;background:#080808;color:#fff;border-radius:8px">${action}</a>`)});
}

export function coachingUpdate(to:string,title:string,message:string,key:string){
  const url='https://www.fitkaizen.in/account/training';
  return send({to,subject:'Fit Kaizen · '+title,idempotencyKey:'coaching-'+key,
    text:[title,message,'Open My training',url].join('\n'),
    html:shell(title,`<h1 style="font-size:24px">${esc(title)}</h1><p style="line-height:1.6">${esc(message)}</p>
    <a href="${url}" style="display:inline-block;padding:14px 22px;background:#ff854a;color:#151515;border-radius:8px;font-weight:bold">Open My training</a>`)});
}

export function sendReceiptEmail(to:string, payment:string, amount:string, pdf:Buffer, sample=false, resendKey?:string) {
  const subject = (sample?'[TEST] ':'')+'Your Fit Kaizen receipt · FK-'+payment;
  const message = resendKey ? 'Here is a copy of your payment receipt. No additional charge was made.' : sample ? 'This sample uses fictional purchase details. No payment was taken.'
    : 'Thank you for your purchase. Your payment receipt is attached as a PDF.';
  const url='https://www.fitkaizen.in/support';
  return send({
    to, subject, replyTo:replyToAddress(),
    idempotencyKey:resendKey?'manual-'+payment+'-'+resendKey:(sample?'sample-':'')+'receipt-'+payment,
    attachments:[{filename:'FitKaizen-'+payment+'.pdf',content:pdf}],
    text:[subject,message,amount,'Questions? '+url].join('\n'),
    html:shell(subject,`<h1 style="font-size:24px">${resendKey?'Receipt copy':sample?'Sample receipt':'Payment received'}</h1>
      <p style="line-height:1.6">${esc(message)}</p>
      <div style="background:#f6f4f1;padding:18px"><strong style="font-size:23px">${esc(amount)}</strong>
      <p style="margin-bottom:0">Receipt FK-${esc(payment)}</p></div>
      <p style="margin:24px 0"><a style="color:#923909" href="${url}">Contact Fit Kaizen support</a></p>`,true)
  });
}
