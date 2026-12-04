import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import { database, loadRoute, paymentGateway } from './test-support/routes';

process.env.RAZORPAY_KEY_ID = 'rzp_test_isolated';
process.env.RAZORPAY_KEY_SECRET = 'isolated-test-secret';
const secret = process.env.RAZORPAY_KEY_SECRET;
const request = (body: any, token = 'test-token') => new Request('http://localhost/api/test', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body),
});
const signed = (orderId: string, paymentId: string) => ({ razorpay_order_id: orderId, razorpay_payment_id: paymentId,
  razorpay_signature: createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex') });

async function setup() {
  const row = { id: 'product', title: 'Test product', price: 199, image: null };
  const db = database({ cookbooks: [{ ...row, pdfurl: 'https://drive.google.com/file/d/test-pdf-id/view' }],
    dietplans: [row], coaching_plans: [row], consultations: [row], courses: [row], purchases: [] });
  const gateway = paymentGateway();
  const create = await loadRoute('app/api/create-order/route.ts', { db, gateway });
  const verify = await loadRoute('app/api/verify-payment/route.ts', { db, gateway });
  return { db, gateway, create, verify };
}

for (const kind of ['cookbook', 'diet', 'coaching', 'consultation', 'course']) {
  test(`${kind}: cart → server price and promo → captured payment → library; repeat verification is idempotent`, async () => {
    const { db, gateway, create, verify } = await setup();
    const response = await create.POST(request({ items: [{ id: 'product', kind, quantity: 2, price: 1 }], promo: 'SAKETH20', total: 1 }));
    assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
    const order = await response.json();
    assert.equal(order.amount, 31840);
    const paymentId = gateway.capture(order.order_id);
    for (let i = 0; i < 2; i++) {
      const confirmation = await verify.POST(request(signed(order.order_id, paymentId)));
      assert.equal(confirmation.status, 200);
      assert.equal((await confirmation.json()).recorded, true);
    }
    assert.equal(db.tables.purchases.length, 1);
    assert.equal(db.tables.purchases[0].user_id, 'buyer');
    assert.equal(db.tables.purchases[0].product_kind, kind);
    assert.equal(db.tables.purchases[0].pdf_url !== null, kind === 'cookbook');
  });
}

test('checkout rejects unauthenticated access and malformed carts without creating orders', async () => {
  const { create, gateway } = await setup();
  assert.equal((await create.POST(request({}, ''))).status, 401);
  for (const items of [[], [{ id: 'product', quantity: 0 }], [{ id: 'product', kind: 'admins' }], [{ id: 'product' }, { id: 'product' }]]) {
    assert.equal((await create.POST(request({ items }))).status, 400);
  }
  assert.equal(Object.keys(gateway.ordersData).length, 0);
});

test('verification rejects bad signatures, wrong buyers and uncaptured payments without granting access', async () => {
  const { db, gateway, create, verify } = await setup();
  const order = await (await create.POST(request({ items: [{ id: 'product' }] }))).json();
  const paymentId = gateway.capture(order.order_id);
  const details = signed(order.order_id, paymentId);
  assert.equal((await verify.POST(request({ ...details, razorpay_signature: '0'.repeat(64) }))).status, 400);
  gateway.ordersData[order.order_id].notes.user_id = 'someone-else';
  assert.equal((await verify.POST(request(details))).status, 403);
  gateway.ordersData[order.order_id].notes.user_id = 'buyer';
  gateway.paymentsData[paymentId].captured = false;
  assert.equal((await verify.POST(request(details))).status, 409);
  assert.equal(db.tables.purchases.length, 0);
});
