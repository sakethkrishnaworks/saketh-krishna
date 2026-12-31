import { requireAdmin } from '../../../../src/lib/serverAuth';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import { hasReceipt, storePayments, type PaymentRecord } from '../../../../src/lib/billing';
import { receiptPdf } from '../../../../src/lib/receipt';
import { mailReceipt } from '../../../../src/lib/receiptDelivery';
import type { Registration } from '../../../../src/lib/akApplication';

async function handle(request:Request, resend:boolean) {
  const auth=await requireAdmin(request);
  if (!auth.ok) return memberError(auth.message,auth.status);
  const db=createServerClient(true);
  if (!db) return memberError('Billing is unavailable.',503);
  const params=new URL(request.url).searchParams;
  const payment=params.get('payment') || '';
  const order=params.get('registration');
  if (!/^pay_[a-z0-9]{1,64}$/i.test(payment)) return memberError('Invalid payment ID.');
  try {
    let record:PaymentRecord|undefined;
    let userId:string|undefined;
    let email:string|undefined;
    if (order) {
      if (!/^order_[a-z0-9]{1,64}$/i.test(order)) return memberError('Invalid registration.');
      const file=await db.storage.from('coaching-private').download('ak-paid/'+order+'.json');
      if (!file.data) return memberError('Registration unavailable.',404);
      const row:Registration=JSON.parse(await file.data.text());
      if (row.orderId!==order || row.paymentId!==payment) return memberError('Payment not found.',404);
      record={order,payment,items:[row.plan+' registration'],status:'paid',category:'Store',
        date:row.date,amount:Number(row.fee),currency:'INR'};
      userId=row.userId;
    } else {
      const sales=await db.from('purchases')
        .select('id,user_id,cookbook_id,title,quantity,amount_paid,currency,razorpay_order_id,razorpay_payment_id,status,purchased_at')
        .eq('razorpay_payment_id',payment).order('id');
      if (sales.error) throw sales.error;
      if (sales.data.length) {
        const orders=storePayments(sales.data);
        userId=sales.data[0].user_id;
        if (orders.length!==1 || sales.data.some(row=>row.user_id!==userId)) return memberError('Conflicting payment records.',409);
        record=orders[0];
      } else {
        const {data:row,error}=await db.from('training_bookings')
          .select('id,user_id,client_email,package_title,deposit_amount,currency,created_at,refund_status,razorpay_order_id')
          .eq('razorpay_payment_id',payment).in('status',['confirmed','attended','no_show','cancelled']).maybeSingle();
        if (error) throw error;
        if (!row) return memberError('Payment not found.',404);
        email=row.client_email;
        userId=row.user_id;
        record={payment,order:row.razorpay_order_id||row.id,category:'Consultation',date:row.created_at,
          amount:Number(row.deposit_amount),currency:row.currency||'INR',items:[row.package_title||'Coaching consultation'],
          status:row.refund_status==='refunded'?'refunded':row.refund_status==='due'?'refund due':'paid'};
      }
    }
    if (!record || !hasReceipt(record)) return memberError('No verified receipt available.',404);
    if (!email && userId) email=(await db.auth.admin.getUserById(userId)).data.user?.email;
    if (!email) return memberError('Customer email unavailable.',409);
    if (resend) {
      const key=request.headers.get('Idempotency-Key');
      if (!key || !/^[0-9a-f-]{36}$/i.test(key)) return memberError('Missing resend reference.');
      const sent=await mailReceipt(record,email,false,key);
      if (!sent) return memberError('Email was not accepted. Please retry.',502);
      return Response.json({sent:true},{headers:MEMBER_PRIVATE_HEADERS});
    }
    const bytes=await receiptPdf(record,email);
    return new Response(new Uint8Array(bytes),{headers:{...MEMBER_PRIVATE_HEADERS,
      'Content-Type':'application/pdf','Content-Disposition':'inline; filename="FitKaizen-'+payment+'.pdf"'}});
  } catch {return memberError('Could not retrieve this receipt. Please retry.',503);}
}
export function GET(request:Request){return handle(request,false);}
export function POST(request:Request){return handle(request,true);}
