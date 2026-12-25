import test from 'node:test';
import assert from 'node:assert/strict';
import { database, loadRoute } from './test-support/routes';
import { storePayments } from '../src/lib/billing';

test('combined orders show one total, each title, and separate refunded orders', () => {
  const row = {id:'a',title:'Book one',cookbook_id:'a',status:'paid',amount_paid:349,purchased_at:'2026-10-01',razorpay_order_id:'first'};
  const orders = storePayments([row,{...row,id:'b',title:'Book two'},{...row,id:'c',status:'refunded',razorpay_order_id:'second'}]);
  assert.equal(orders.length,2);
  assert.equal(orders[0].amount,349);
  assert.deepEqual(orders[0].items,['Book one','Book two']);
  assert.equal(orders[1].status,'refunded');
});

test('billing isolates members and only links guest payments to verified emails', async () => {
  const booking = {user_id:'buyer',status:'confirmed',client_email:'qa@example.com',phone:'private',razorpay_payment_id:'own'};
  const db = database({training_bookings:[booking,{...booking,user_id:'other',razorpay_payment_id:'other'},
    {...booking,user_id:null,razorpay_payment_id:'guest',refund_status:'refunded'},
    {...booking,status:'cancelled',razorpay_payment_id:null}]});
  const {GET} = await loadRoute('app/api/member/billing/route.ts',{db});
  const url='https://example.com/api/member/billing?user_id=other';
  assert.equal((await GET(new Request(url))).status,401);
  const get = () => GET(new Request(url,{headers:{Authorization:'Bearer test-token'}}));
  db.auth.getUser=async()=>({data:{user:{id:'buyer',email:'qa@example.com'}},error:null});
  const response=await get();
  assert.match(response.headers.get('cache-control'),/no-store/);
  const first=await response.json();
  assert.deepEqual(first.payments.map((p:any)=>p.payment),['own']);
  assert.equal(JSON.stringify(first).includes('private'),false);
  db.auth.getUser=async()=>({data:{user:{id:'buyer',email:'qa@example.com',email_confirmed_at:'2026-10-01'}},error:null});
  const result=await (await get()).json();
  assert.deepEqual(result.payments.map((p:any)=>p.payment),['own','guest']);
  assert.equal(result.payments[1].status,'refunded');
});
