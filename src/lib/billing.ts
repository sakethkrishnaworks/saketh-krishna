import type { PurchaseRecord } from '../types';

export interface PaymentRecord {
  order: string;
  payment?: string | null;
  date: string;
  items: string[];
  amount: number | null;
  currency: string;
  status: string;
  category: 'Store' | 'Consultation';
}

export function storePayments(rows: PurchaseRecord[]): PaymentRecord[] {
  const orders = new Map<string, PaymentRecord>();
  for (const row of rows) {
    const order = row.razorpay_order_id || row.razorpay_payment_id || row.id;
    const item = row.title + ((row.quantity ?? 1) > 1 ? ' × ' + row.quantity : '');
    const existing = orders.get(order);
    if (existing) {
      existing.items.push(item);
      if (existing.status !== row.status) existing.status = 'Mixed status';
      continue;
    }
    orders.set(order, { order, payment: row.razorpay_payment_id, date: row.purchased_at,
      items: [item], amount: row.amount_paid ?? null, currency: row.currency || 'INR',
      status: row.status || 'Unknown', category: 'Store' });
  }
  return [...orders.values()];
}

export function hasReceipt(p: PaymentRecord) {
  return Boolean(p.payment && /^pay_[A-Za-z0-9]+$/.test(p.payment) &&
    p.amount != null && Number.isFinite(p.amount) && p.amount > 0 &&
    ['paid','refund due','refunded'].includes(p.status));
}
