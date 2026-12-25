import type { PurchaseRecord } from '../types';

// Historical purchases repeat the captured total on every entitlement row.
// Keep the storage contract intact. Use paise and cumulative rounding so
// discounted line allocations always sum to the original order total.
export function summarizeSales(purchases: PurchaseRecord[]) {
  const groups = new Map<string, PurchaseRecord[]>();
  for (const row of purchases) {
    const key = row.razorpay_order_id || row.razorpay_payment_id || row.id;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const orders: PurchaseRecord[] = [];
  const amounts = new Map<string, number>();
  for (const group of groups.values()) {
    group.sort((a, b) => a.id.localeCompare(b.id));
    const total = Math.round(Number(group[0].amount_paid ?? 0) * 100);
    const weights = group.map(row => Math.round(Number(row.price ?? 0) * 100) * (row.quantity ?? 1));
    const gross = weights.reduce((sum, weight) => sum + weight, 0);
    let running = 0;
    let allocated = 0;
    group.forEach((row, index) => {
      running += gross ? weights[index] : 1;
      const through = Math.round(total * running / (gross || group.length));
      amounts.set(row.id, (through - allocated) / 100);
      allocated = through;
    });
    if (group.some(row => (row.status ?? 'paid') !== 'paid')) continue;
    orders.push({
      ...group[0],
      title: group.map(row => row.title).join(' · '),
      quantity: group.reduce((sum, row) => sum + (row.quantity ?? 1), 0),
    });
  }
  const lines = purchases.map(row => ({ ...row, amount_paid: amounts.get(row.id) }));
  return { orders, lines };
}
