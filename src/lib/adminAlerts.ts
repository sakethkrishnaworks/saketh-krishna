import type { SupabaseClient } from '@supabase/supabase-js';
import type { TrainingBooking } from '../types';
import { sendAdminUpdate, sendNewBookingAdminEmail } from './email';

type Alert = { id:string; summary:string } & (
  {kind:'consultation'; booking:TrainingBooking} |
  {kind:'journey'|'nutrition'|'diet'|'application'|'cookbook'|'ticket'|'reply'}
);

export async function notifyAdmins(db:SupabaseClient, alert:Alert) {
  const key = alert.kind+'-'+alert.id;
  // Keep private ticket messages and client contact details out of the feed.
  const record = async () => {
    const bucket = db.storage.from('coaching-private');
    const {error} = await bucket.upload('admin-alerts/'+key+'.json',
      JSON.stringify({summary:alert.summary}),{contentType:'application/json',upsert:false});
    if(error && String(error.statusCode)!=='409') throw error;
  };
  const email = async () => {
    const {data,error} = await db.from('admins').select('email');
    if(error) console.warn('Unable to load registered admin addresses');
    const addresses = [...(process.env.ADMIN_NOTIFICATION_EMAIL || '').split(','),
      ...(data || []).map(row=>String(row.email || ''))];
    const recipients = [...new Set(addresses.map(s=>s.trim().toLowerCase()).filter(s=>/^[^@\s,]+@[^@\s,]+$/.test(s)))];
    const result = alert.kind==='consultation'
      ? await sendNewBookingAdminEmail(alert.booking,recipients)
      : await sendAdminUpdate(alert.kind,alert.summary,recipients,key);
    if(result.sent===false) throw Error(result.reason);
  };
  // A notification outage must never invalidate a saved ticket or a payment.
  const outcomes = await Promise.allSettled([record(),email()]);
  outcomes.forEach((result,i)=>{
    if(result.status==='rejected') console.warn('Admin notification unavailable',alert.kind,i?'email':'dashboard');
  });
}
