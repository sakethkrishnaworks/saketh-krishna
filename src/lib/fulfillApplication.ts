import { deliverReceipt } from './receiptDelivery';
import type Razorpay from 'razorpay';
import type { SupabaseClient } from '@supabase/supabase-js';
import { notifyAdmins } from './adminAlerts';
import type { Registration } from './akApplication';

export async function fulfillApplication(db:SupabaseClient, gateway:Razorpay, orderId:string, paymentId:string, userId?:string) {
  const bucket=db.storage.from('coaching-private');
  const file=await bucket.download('ak-orders/'+orderId+'.json');
  if(!file.data) return {ok:false,status:503};
  const record:Registration=JSON.parse(await file.data.text());
  if(record.orderId!==orderId || (userId && record.userId!==userId)) return {ok:false,status:403};
  const payment=await gateway.payments.fetch(paymentId);
  if(payment.order_id!==orderId || payment.status!=='captured' || payment.currency!=='INR' ||
    Number(payment.amount)!==Number(record.fee)*100) return {ok:false,status:409};
  // The webhook and checkout callback can arrive in either order.
  const {error}=await bucket.upload('ak-paid/'+orderId+'.json',
    JSON.stringify({...record,paymentId,date:new Date().toISOString()}),{contentType:'application/json',upsert:false});
  if(error && String(error.statusCode)!=='409') return {ok:false,status:503};
  if(!error) await notifyAdmins(db,{kind:'application',id:orderId,summary:record.plan+' · ₹'+record.fee+' registration paid. Review in Members.'});
  const delivered=await deliverReceipt(db,{
    order:orderId,payment:paymentId,category:'Store',status:'paid',currency:'INR',amount:Number(record.fee),
    items:[record.plan+' registration'],date:new Date(Number(payment.created_at)*1000).toISOString(),
  },{userId:record.userId});
  if (!delivered && !userId) return {ok:false,status:503};
  return {ok:true,status:200};
}
