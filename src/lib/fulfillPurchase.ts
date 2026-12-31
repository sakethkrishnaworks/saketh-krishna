import { storePayments } from './billing';
import { deliverReceipt } from './receiptDelivery';
import {coachingUpdate} from './email';
import { notifyAdmins } from './adminAlerts';
import { NextResponse } from 'next/server';
import type Razorpay from 'razorpay';
import type { SupabaseClient } from '@supabase/supabase-js';
import { readCart, KIND_TABLES } from './orderNotes';
import { CURRENCY, MIN_PAISE, rupeesToPaise } from './promo';

interface ResolvedItem {
  id: string;
  kind: string;
  title: string;
  image: string | null;
  pdf_url: string | null;
  price: number;
  quantity: number;
}

const VALID_KINDS = new Set(['cookbook', 'diet', 'coaching', 'consultation', 'course']);

function failure(message: string, status = 400) {
  return NextResponse.json(
    { error: message, verified: false, recorded: false },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

function isResolvedItem(value: unknown): value is ResolvedItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as ResolvedItem;
  return (
    typeof item.id === 'string' && Boolean(item.id.trim()) && item.id.length <= 200 &&
    typeof item.kind === 'string' && VALID_KINDS.has(item.kind) &&
    typeof item.title === 'string' && Boolean(item.title.trim()) &&
    (item.image === null || typeof item.image === 'string') &&
    (item.pdf_url === null || typeof item.pdf_url === 'string') &&
    typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0 &&
    Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 100
  );
}

// Only a verified provider webhook may omit the authenticated buyer.
export async function fulfillPurchase(supabase: SupabaseClient, razorpay: Razorpay,
  orderId: string, paymentId: string, buyer?: string) {
  const order = await razorpay.orders.fetch(orderId);
  if (order.id !== orderId) return failure('Unable to verify this order. Please contact support.', 409);
  if (typeof order.notes?.user_id !== 'string' || !order.notes.user_id.trim()) {
    return failure('This older order is not linked to a buyer account. Please contact support with your order and payment IDs; do not pay again.', 409);
  }
  const userId = order.notes.user_id;
  if (buyer !== undefined && buyer !== userId) {
    return failure('This order does not belong to the signed-in account.', 403);
  }

  let cart: unknown;
  try {
    cart = readCart(order.notes);
  } catch {
    return failure('Order details are unavailable. Please contact support; do not pay again.', 409);
  }
  if (
    !Array.isArray(cart) || cart.length === 0 || cart.length > 100 || !cart.every(isResolvedItem) ||
    new Set(cart.map((item) => `${item.kind}:${item.id}`)).size !== cart.length
  ) {
    return failure('Order details are invalid. Please contact support; do not pay again.', 409);
  }
  const items: ResolvedItem[] = cart;
  const amount = Number(order.amount);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = typeof order.notes.discount === 'string' && order.notes.discount.trim()
    ? Number(order.notes.discount) : NaN;
  const total = typeof order.notes.total === 'string' && order.notes.total.trim()
    ? Number(order.notes.total) : NaN;
  if (
    !Number.isSafeInteger(amount) || amount < MIN_PAISE || order.currency !== CURRENCY ||
    !Number.isFinite(subtotal) || !Number.isFinite(discount) || discount < 0 || discount > subtotal ||
    !Number.isFinite(total) || total < 0 || rupeesToPaise(total) !== amount ||
    rupeesToPaise(subtotal - discount) !== amount
  ) {
    return failure('Order amount could not be verified. Please contact support; do not pay again.', 409);
  }

  const payment = await razorpay.payments.fetch(paymentId);
  if (
    payment.id !== paymentId || payment.order_id !== orderId ||
    Number(payment.amount) !== amount || payment.currency !== order.currency
  ) {
    return failure('Payment does not match this order. Please contact support if you were charged.', 409);
  }
  if (
    payment.status !== 'captured' || payment.captured !== true ||
    Number(payment.amount_refunded) !== 0 || order.status !== 'paid' ||
    Number(order.amount_paid) !== amount || Number(order.amount_due) !== 0
  ) {
    return failure('Payment is not confirmed as captured and paid. Please retry verification later or contact support; do not pay again.', 409);
  }

  // Only hydrate display and delivery fields. The verified order fixes the price.
  const followup=order.notes.followup;
  if(typeof followup==='string' && /^trn_[a-z0-9-]+$/i.test(followup)){
    if(items.length!==1||!['diet','coaching'].includes(items[0].kind)||typeof order.notes.plan_title!=='string')
      return failure('Invalid coaching order.',409);
    items[0].title=order.notes.plan_title;
  }else if (typeof order.notes.cart !== 'string') {
    for (const kind of new Set(items.map(item => item.kind))) {
      const group = items.filter(item => item.kind === kind);
      const table = supabase.from(KIND_TABLES[kind]);
      const query = kind === 'cookbook' ? table.select('id, title, image, pdfurl') : table.select('id, title, image');
      const { data, error } = await query.in('id', group.map(item => item.id));
      if (error) return failure('Payment received. Please retry verification without paying again.', 503);
      for (const item of group) {
        const row = data?.find(row => row.id === item.id);
        if (!row?.title) return failure('Payment received. Contact support with your order ID for access.', 409);
        item.title = row.title;
        item.image = row.image ?? null;
        item.pdf_url = 'pdfurl' in row && typeof row.pdfurl === 'string' ? row.pdfurl : null;
      }
    }
  }

  const rows = items.map((item) => ({
    id: `pur_${userId}_${item.kind}_${item.id}_${orderId}`,
    user_id: userId,
    cookbook_id: item.kind === 'cookbook' ? item.id : null,
    product_kind: item.kind,
    product_id: item.id,
    title: item.title,
    image: item.image,
    pdf_url: item.pdf_url,
    price: item.price,
    quantity: item.quantity,
    amount_paid: amount / 100,
    currency: order.currency,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    status: 'paid',
    purchased_at: new Date(payment.created_at * 1000).toISOString(),
  }));

  // Replayed callbacks must never reset an included cookbook or revive a refunded purchase.
  const {error:insertError}=await supabase.from('purchases').upsert(rows,{onConflict:'id',ignoreDuplicates:true});
  const {data:recordedRows}=await supabase.from('purchases').select('id').eq('user_id',userId)
    .eq('razorpay_order_id',orderId).eq('razorpay_payment_id',paymentId).eq('status','paid').in('id',rows.map(row=>row.id));

  const recordedIds = new Set((recordedRows ?? []).map((row) => row.id));
  if (insertError || rows.some((row) => !recordedIds.has(row.id))) {
    return failure('Payment was confirmed but your purchase could not be recorded. Please retry verification or contact support; do not pay again.', 503);
  }

  const delivered = await deliverReceipt(supabase, storePayments(rows)[0], {userId});


  if(typeof followup==='string'){
    const diet=items[0].kind==='diet';
    await Promise.allSettled([
      notifyAdmins(supabase,{kind:'journey',id:orderId,summary:items[0].title+' · ₹'+amount/100+' paid · '+(diet?'Awaiting questionnaire':'Ready for onboarding')}),
      (async()=>{
        const account=await supabase.auth.admin.getUserById(userId);
        const email=account.data?.user?.email;
        if(email)await coachingUpdate(email,'Payment confirmed · '+items[0].title,
          'We received ₹'+amount/100+'. Choose your free cookbook in My Library. '+(diet?'Complete your private diet questionnaire in My training.':'Your coach will set up your programme. Track progress in My training.'),orderId);
      })()
    ]);
  }

  const books = rows.filter(row=>row.product_kind==='cookbook');
  if(books.length) await notifyAdmins(supabase,{
    kind:'cookbook',id:orderId,
    summary:books.map(book=>book.title+' × '+book.quantity).join(', ')+' · Order total ₹'+amount/100+' · '+orderId,
  });

  if (!delivered && buyer === undefined) return failure('Receipt delivery pending.',503);
  return NextResponse.json({
    verified: true,
    order_id: orderId,
    payment_id: paymentId,
    amount: order.amount,
    currency: order.currency,
    items,
    recorded: true,
    service_role_available: true,
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
