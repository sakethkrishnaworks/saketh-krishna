import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import { database, loadRoute, paymentGateway } from './test-support/routes';

process.env.RAZORPAY_KEY_ID = 'rzp_test_isolated';
process.env.RAZORPAY_KEY_SECRET = 'isolated-test-secret';
const request = (body: any) => new Request('http://localhost/api/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
const slotId = `${day}_0900`;
const input = { packageId: 'foundation', name: 'Test Client', phone: '+919876543210', email: 'test.client@example.com', date: day, time: '09:00' };
async function setup() {
  const db = database({ training_packages: [{ id: 'foundation', title: 'Foundation' }],
    training_slots: [{ id: slotId, slot_date: day, slot_time: '09:00', status: 'open', hold_expires_at: null }], training_bookings: [] });
  const gateway = paymentGateway();
  const fixtures = { db, gateway, admin: { ok: true } };
  const [create, verify, release, attendance] = await Promise.all([
    loadRoute('app/api/training/create-order/route.ts', fixtures),
    loadRoute('app/api/training/verify/route.ts', fixtures),
    loadRoute('app/api/training/release/route.ts', fixtures),
    loadRoute('app/api/training/refund/route.ts', fixtures),
  ]);
  return { db, gateway, fixtures, create, verify, release, attendance };
}
async function confirm(ctx: Awaited<ReturnType<typeof setup>>) {
  const response = await ctx.create.POST(request(input));
  assert.equal(response.status, 200);
  const order = await response.json();
  const paymentId = ctx.gateway.capture(order.order_id);
  const body = { bookingId: order.booking_id, razorpay_order_id: order.order_id, razorpay_payment_id: paymentId,
    razorpay_signature: createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${order.order_id}|${paymentId}`).digest('hex') };
  assert.equal((await ctx.verify.POST(request(body))).status, 200);
  return { order, body };
}

test('discovery call: published slot → fixed ₹299 hold → capture → confirmation → attendance without cash refund', async () => {
  const ctx = await setup();
  const { order, body } = await confirm(ctx);
  assert.equal(order.amount, 29900);
  assert.equal(ctx.db.tables.training_slots[0].status, 'booked');
  assert.equal(ctx.db.tables.training_bookings[0].status, 'confirmed');
  assert.equal((await ctx.verify.POST(request(body))).status, 200);
  assert.equal((await ctx.release.POST(request({ bookingId: order.booking_id }))).status, 409);
  for (let i = 0; i < 2; i++) {
    const result = await ctx.attendance.POST(request({ bookingId: order.booking_id }));
    assert.equal(result.status, 200);
    assert.equal((await result.json()).refunded, false);
  }
  assert.equal(ctx.db.tables.training_bookings[0].status, 'attended');
  assert.equal(ctx.gateway.refunds.length, 0);
});

test('Saketh calendar: bundled ₹299 call uses its own slot and keeps coach attribution', async () => {
  const sakethSlotId = `saketh_${slotId}`;
  const db = database({
    training_packages: [],
    training_slots: [
      {
        id: sakethSlotId,
        coach_id: 'saketh',
        slot_date: day,
        slot_time: '09:00',
        status: 'open',
        hold_expires_at: null,
      },
    ],
    training_bookings: [],
  });
  const gateway = paymentGateway();
  const fixtures = { db, gateway, admin: { ok: true } };
  const [create, verify, release] = await Promise.all([
    loadRoute('app/api/training/create-order/route.ts', fixtures),
    loadRoute('app/api/training/verify/route.ts', fixtures),
    loadRoute('app/api/training/release/route.ts', fixtures),
  ]);
  const sakethInput = {
    ...input,
    packageId: 'saketh-consultation',
    coachId: 'saketh',
  };

  for (const serviceInterests of [['unknown'], ['diet', 'diet'], 'diet']) {
    assert.equal((await create.POST(request({ ...sakethInput, serviceInterests }))).status, 400);
  }
  const response = await create.POST(request({ ...sakethInput, serviceInterests: ['sessions', 'diet'] }));
  assert.equal(response.status, 200);
  const order = await response.json();
  assert.equal(order.amount, 29900);
  assert.equal(db.tables.training_bookings[0].coach_id, 'saketh');
  assert.equal(db.tables.training_bookings[0].package_id, 'saketh-consultation');
  assert.equal(db.tables.training_slots[0].status, 'held');

  const paymentId = gateway.capture(order.order_id);
  const body = {
    bookingId: order.booking_id,
    razorpay_order_id: order.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${order.order_id}|${paymentId}`)
      .digest('hex'),
  };
  const verified = await verify.POST(request(body));
  assert.equal(verified.status, 200);
  const confirmed = (await verified.json()).booking;
  assert.equal(confirmed.coach_id, 'saketh');
  assert.equal(db.tables.training_bookings[0].user_id,null);
  assert.equal(db.tables.training_bookings[0].client_email,input.email);
  assert.equal(confirmed.package_title, 'Saketh consultation · Interested in Diet plans, Individual nutrition and cooking sessions');
  assert.equal(db.tables.training_slots[0].status, 'booked');
  assert.equal((await release.POST(request({ bookingId: order.booking_id }))).status, 409);

  // A coach calendar cannot be used to book the other coach's programme.
  assert.equal((await create.POST(request({ ...sakethInput, coachId: 'akash' }))).status, 400);
  assert.equal((await create.POST(request({ ...sakethInput, packageId: 'foundation' }))).status, 400);
});

test('₹299 attendance is recorded even when Razorpay credentials are unset', async () => {
  const ctx = await setup();
  const { order } = await confirm(ctx);
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  try {
    const result = await ctx.attendance.POST(request({ bookingId: order.booking_id }));
    assert.equal(result.status, 200);
    assert.equal((await result.json()).refunded, false);
  } finally {
    process.env.RAZORPAY_KEY_ID = keyId;
    process.env.RAZORPAY_KEY_SECRET = keySecret;
  }
  assert.equal(ctx.db.tables.training_bookings[0].status, 'attended');
  assert.equal(ctx.gateway.refunds.length, 0);
});

test('dismissed checkout releases only its unpaid booking and reopens availability', async () => {
  const ctx = await setup();
  const order = await (await ctx.create.POST(request(input))).json();
  assert.equal(ctx.db.tables.training_slots[0].status, 'held');
  assert.equal((await ctx.create.POST(request(input))).status, 409);
  assert.equal((await ctx.release.POST(request({ bookingId: order.booking_id }))).status, 200);
  assert.equal(ctx.db.tables.training_slots[0].status, 'open');
  assert.equal(ctx.db.tables.training_bookings[0].status, 'cancelled');
});

test('provider failure reopens the held slot and cancels the pending booking', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const ctx = await setup();
  ctx.gateway.orders.create = async () => { throw new Error('Simulated gateway outage'); };
  const result = await ctx.create.POST(request(input));
  assert.equal(result.status, 500);
  assert.equal(log.mock.calls.length, 1);
  assert.equal(ctx.db.tables.training_slots[0].status, 'open');
  assert.equal(ctx.db.tables.training_bookings[0].status, 'cancelled');
});

test('an expired hold is reusable immediately, rather than being blocked for another ten minutes', async () => {
  const ctx = await setup();
  Object.assign(ctx.db.tables.training_slots[0], { status: 'held', hold_expires_at: new Date(Date.now() - 60000).toISOString() });
  assert.equal((await ctx.create.POST(request(input))).status, 200);
});

test('invalid dates and contact details never reserve a slot or create an order', async () => {
  const ctx = await setup();
  for (const change of [{ date: `${day.slice(0, 7)}-32` }, { time: '25:00' }, { name: '' }, { phone: '123' }, { email: 'not-an-email' }, { packageId: 'missing' }]) {
    assert.equal((await ctx.create.POST(request({ ...input, ...change }))).status, 400);
  }
  assert.equal(ctx.db.tables.training_bookings.length, 0);
  assert.equal(Object.keys(ctx.gateway.ordersData).length, 0);
});

test('a cancellation racing with confirmation cannot reopen a paid slot', async () => {
  const ctx = await setup();
  const order = await (await ctx.create.POST(request(input))).json();
  const original = ctx.db.from.bind(ctx.db);
  ctx.db.from = (table: string) => {
    const query = original(table), update = query.update;
    query.update = (values: any) => {
      if (table === 'training_bookings' && values.status === 'cancelled') {
        ctx.db.tables.training_bookings[0].status = 'confirmed';
        ctx.db.tables.training_slots[0].status = 'booked';
      }
      return update(values);
    };
    return query;
  };
  assert.equal((await ctx.release.POST(request({ bookingId: order.booking_id }))).status, 409);
  assert.equal(ctx.db.tables.training_slots[0].status, 'booked');
});

test('legacy ₹199 attendance issues one refund; unauthorized callers issue none', async () => {
  const ctx = await setup();
  const { order } = await confirm(ctx);
  Object.assign(ctx.db.tables.training_bookings[0], { deposit_amount: 199, refund_status: 'due' });
  ctx.fixtures.admin = { ok: false, status: 401, message: 'Missing authentication token.' } as any;
  assert.equal((await ctx.attendance.POST(request({ bookingId: order.booking_id }))).status, 401);
  assert.equal(ctx.gateway.refunds.length, 0);
  ctx.fixtures.admin = { ok: true };
  assert.equal((await ctx.attendance.POST(request({ bookingId: order.booking_id }))).status, 200);
  assert.equal((await ctx.attendance.POST(request({ bookingId: order.booking_id }))).status, 200);
  assert.equal(ctx.gateway.refunds.length, 1);
  assert.equal(ctx.gateway.refunds[0].amount, 19900);
});


test('an in-flight legacy ₹199 order verifies using its stored amount and retains refund eligibility', async () => {
  const ctx = await setup();
  const order = await (await ctx.create.POST(request(input))).json();
  ctx.db.tables.training_bookings[0].deposit_amount = 199;
  ctx.gateway.ordersData[order.order_id].amount = 19900;
  const paymentId = ctx.gateway.capture(order.order_id);
  const details = { bookingId: order.booking_id, razorpay_order_id: order.order_id, razorpay_payment_id: paymentId,
    razorpay_signature: createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${order.order_id}|${paymentId}`).digest('hex') };
  assert.equal((await ctx.verify.POST(request(details))).status, 200);
  assert.equal(ctx.db.tables.training_bookings[0].refund_status, 'due');
});

test('published fee requires agreement and survives a later change before capture', async () => {
  const ctx = await setup();
  const settings = { consultationFee: 499 };
  ctx.db.tables.site_content = [{ key: 'site', content: settings }];
  assert.equal((await ctx.create.POST(request({ ...input, expectedFee: 299 }))).status, 409);
  assert.equal(ctx.db.tables.training_slots[0].status, 'open');
  const response = await ctx.create.POST(request({ ...input, expectedFee: 499 }));
  assert.equal(response.status, 200);
  const order = await response.json();
  assert.equal(order.amount, 49900);
  settings.consultationFee = 599;
  const paymentId = ctx.gateway.capture(order.order_id);
  const verified = await ctx.verify.POST(request({
    bookingId: order.booking_id, razorpay_order_id: order.order_id, razorpay_payment_id: paymentId,
    razorpay_signature: createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${order.order_id}|${paymentId}`).digest('hex'),
  }));
  assert.equal(verified.status, 200);
  assert.equal(ctx.db.tables.training_bookings[0].deposit_amount, 499);
  assert.equal(ctx.db.tables.training_bookings[0].refund_status, 'not_due');
});

test('Saketh interests cannot be attached to an Akash booking', async () => {
  const ctx = await setup();
  const response = await ctx.create.POST(request({ ...input, serviceInterests: ['coaching'] }));
  assert.equal(response.status, 400);
  assert.equal(ctx.db.tables.training_slots[0].status, 'open');
});
