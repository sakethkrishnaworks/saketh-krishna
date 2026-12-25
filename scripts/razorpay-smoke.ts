// Explicit opt-in only. Uses Razorpay test orders with an isolated in-memory
// catalog, buyer and calendar. No Supabase writes or payment captures.
import assert from 'node:assert/strict';
import Razorpay from 'razorpay';
import { paymentKeys, checkPaymentConnection } from '../src/lib/razorpayServer';
import { database, loadRoute } from './test-support/routes';
import { readCart } from '../src/lib/orderNotes';
import { TRAINING_DEPOSIT } from '../src/lib/consultation';

async function run() {
  const { keyId, keySecret } = paymentKeys();
  assert.ok(keyId.startsWith('rzp_test_') && keySecret, 'Test credentials required.');
  assert.equal(await checkPaymentConnection(), 'connected');
  const gateway = new Razorpay({key_id: keyId, key_secret: keySecret});
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0,10);
  const db = database({
    cookbooks: [{ id: 'test-book', title: 'Test cookbook', price: 299, pdfurl: 'private' }],
    training_slots: ['saketh', 'akash'].map(coach_id => ({
      id: (coach_id === 'saketh' ? 'saketh_' : '') + date + '_0900',
      coach_id, slot_date: date, slot_time: '09:00', status: 'open',
    })),
    training_packages: [{id: 'foundation', title: 'Foundation', coach_id:'akash'}],
  });
  const request = (data: object) => new Request('http://localhost/api/test', {
    method:'POST', headers:{authorization:'Bearer test-token'}, body:JSON.stringify(data),
  });
  const shop = await loadRoute('app/api/create-order/route.ts', {db,gateway});
  const training = await loadRoute('app/api/training/create-order/route.ts', {db,gateway});
  for (const kind of ['cookbook','saketh','akash']) {
    await new Promise(resolve => setTimeout(resolve, 2500));
    const response = kind === 'cookbook'
      ? await shop.POST(request({items:[{id:'test-book'}],promo:'HEALTHY10'}))
      : await training.POST(request({
        packageId: kind === 'saketh' ? 'saketh-consultation' : 'foundation',
        coachId: kind, name:'Test Client', phone:'+919876543210', email:'test@example.com',
        date, time:'09:00', expectedFee:TRAINING_DEPOSIT,
      }));
    const result = await response.json();
    assert.equal(response.status, 200, result.error);
    assert.ok(result.key_id === keyId);
    await new Promise(resolve => setTimeout(resolve, 1500));
    const order = await gateway.orders.fetch(result.order_id);
    assert.equal(order.status,'created');
    assert.equal(Number(order.amount), kind === 'cookbook' ? 26910 : TRAINING_DEPOSIT * 100);
    if (kind === 'cookbook') assert.equal(readCart(order.notes!)[0].id, 'test-book');
    else assert.equal(order.notes?.training_booking_id, result.booking_id);
    console.log(kind, 'PASS: Razorpay test order created and read back');
  }
}
run().catch(error => {
  console.error('Test order check failed', error.statusCode ?? error.code, error.name === 'AssertionError' ? error.message : '');
  process.exitCode = 1;
});
