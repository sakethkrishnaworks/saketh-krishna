import type { SupabaseClient } from '@supabase/supabase-js';
import { hasReceipt, type PaymentRecord } from './billing';
import { sendReceiptEmail } from './email';
import { receiptPdf } from './receipt';

export async function mailReceipt(record:PaymentRecord, email:string, sample=false, resendKey?:string) {
  if (!hasReceipt(record) || !email.trim()) return false;
  const pdf=await receiptPdf(record,email,sample);
  const amount=new Intl.NumberFormat('en-IN',{style:'currency',currency:record.currency}).format(record.amount!);
  return (await sendReceiptEmail(email,record.payment!,amount,Buffer.from(pdf),sample,resendKey)).sent;
}

// Provider idempotency handles simultaneous requests. A private marker suppresses later replays.
export async function deliverReceipt(db:SupabaseClient, record:PaymentRecord, buyer:{userId:string}|{email:string}) {
  try {
    if (!hasReceipt(record)) throw new Error();
    const bucket=db.storage.from('coaching-private');
    const path='receipt-sent/'+record.payment+'.json';
    const existing=await bucket.exists(path);
    if (existing.data) return true;
    if (existing.error && String(existing.error.statusCode)!=='404') throw new Error();
    const email='email' in buyer ? buyer.email : (await db.auth.admin.getUserById(buyer.userId)).data.user?.email;
    if (!email || !await mailReceipt(record,email)) throw new Error();
    const saved=await bucket.upload(path,JSON.stringify({sentAt:new Date().toISOString()}),
      {contentType:'application/json',upsert:false});
    if (saved.error && !(await bucket.exists(path)).data) throw new Error();
    return true;
  } catch {
    console.error('Receipt delivery pending',record.payment);
    return false;
  }
}
