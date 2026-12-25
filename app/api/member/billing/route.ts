import { NextResponse } from 'next/server';
import { authenticateMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import type { PaymentRecord } from '../../../../src/lib/billing';

export async function GET(request: Request) {
  const auth = await authenticateMember(request);
  if (auth.ok === false) return auth.error;
  const { user, db } = auth;
  const bookings = () => db.from('training_bookings')
    .select('id, package_title, created_at, deposit_amount, currency, refund_status, razorpay_order_id, razorpay_payment_id')
    .in('status', ['confirmed', 'attended', 'no_show', 'cancelled']);
  const [linked, guest] = await Promise.all([
    bookings().eq('user_id', user.id),
    user.email_confirmed_at && user.email
      ? bookings().is('user_id', null).eq('client_email', user.email.trim().toLowerCase())
      : { data: [], error: null },
  ]);
  if (linked.error || guest.error) return memberError('Consultation payments are temporarily unavailable.', 503);
  const payments: PaymentRecord[] = [...linked.data, ...guest.data]
    .filter(row => row.razorpay_payment_id)
    .map(row => ({
      order: row.razorpay_order_id || row.id, payment: row.razorpay_payment_id,
      date: row.created_at, items: [row.package_title || 'Coaching consultation'],
      amount: row.deposit_amount == null ? null : Number(row.deposit_amount), currency: row.currency || 'INR',
      status: row.refund_status === 'refunded' ? 'refunded' : row.refund_status === 'due' ? 'refund due' : 'paid',
      category: 'Consultation',
    }));
  return NextResponse.json({ payments }, { headers: MEMBER_PRIVATE_HEADERS });
}
