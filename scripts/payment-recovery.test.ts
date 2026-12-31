import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { database, loadRoute, paymentGateway } from './test-support/routes';
import { summarizeSales } from '../src/lib/sales';
import { paymentKeys } from '../src/lib/razorpayServer';

process.env.RAZORPAY_WEBHOOK_SECRET = 'isolated-webhook';
process.env.RAZORPAY_KEY_SECRET = 'isolated-api';
process.env.RAZORPAY_KEY_ID = ' rzp_test_active ';
process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_old';

process.env.RESEND_API_KEY='isolated';
function withReceipts(db:ReturnType<typeof database>) {
  const sent = new Set<string>();
  Object.assign(db.auth,{admin:{getUserById:async()=>({data:{user:{email:'buyer@example.com'}}})}});
  Object.assign(db,{storage:{from:()=>({
    exists:async(path:string)=>({data:sent.has(path)}),
    upload:async(path:string)=>{sent.add(path);return {error:null};}
  })}});
  const receipts:string[]=[];
  const send=async(message:any)=>{
    if(message.attachments?.[0]?.content.toString('ascii',0,5)==='%PDF-') receipts.push(message.to[0]);
    return {error:null};
  };
  return {send,receipts};
}

function notification(order: string, id: string, event = 'payment.captured', secret = 'isolated-webhook') {
  const body = JSON.stringify({event,payload:{payment:{entity:{id,order_id:order}}}});
  const signature = createHmac('sha256',secret).update(body).digest('hex');
  return new Request('http://localhost/api/razorpay/webhook',{method:'POST', body, headers:{'x-razorpay-signature':signature}});
}

test('dashboard counts orders once and allocates discounts without losing any paise', () => {
  const base = { purchased_at: '2026-12-31', cookbook_id: null, title:'Test', razorpay_order_id:'order_1', amount_paid: 698 };
  const purchases = [{...base,id:'a',price:299},{...base,id:'b',price:399}];
  const {orders,lines} = summarizeSales(purchases);
  assert.equal(orders.length,1);
  assert.equal(orders[0].amount_paid,698);
  assert.equal(orders[0].quantity,2);
  assert.deepEqual(lines.map(row=>row.amount_paid),[299,399]);
  const discounted = summarizeSales(purchases.map(row=>({...row,amount_paid:599.99})));
  assert.equal(discounted.lines.reduce((sum,row)=>sum+Math.round(row.amount_paid!*100),0),59999);
});

test('signed provider callbacks recover paid orders and deduplicate browser retries',async()=>{
  const db=database({cookbooks:[{id:'book',title:'Book',price:100,pdfurl:'private'}],purchases:[]});
  const gateway=paymentGateway();
  const {send,receipts}=withReceipts(db);
  const webhook=await loadRoute('app/api/razorpay/webhook/route.ts',{db,gateway,send});
  const create=await loadRoute('app/api/create-order/route.ts',{db,gateway});
  const req=(body:object)=>new Request('http://localhost/api/test',{method:'POST',body:JSON.stringify(body),headers:{authorization:'Bearer test-token'}});
  const order=await (await create.POST(req({items:[{id:'book'}]}))).json();
  assert.equal(order.key_id,'rzp_test_active');
  assert.equal(order.key_id,paymentKeys().keyId);
  const id=gateway.capture(order.order_id);
  assert.equal((await webhook.POST(notification(order.order_id,id,'order.paid','invalid'))).status,401);
  assert.equal(db.tables.purchases.length,0);
  for(const event of ['payment.captured','order.paid']) {
    assert.equal((await webhook.POST(notification(order.order_id,id,event))).status,204);
  }
  const verify=await loadRoute('app/api/verify-payment/route.ts',{db,gateway,send});
  const signature=createHmac('sha256','isolated-api').update(order.order_id+'|'+id).digest('hex');
  assert.equal((await verify.POST(req({razorpay_order_id:order.order_id,razorpay_payment_id:id,razorpay_signature:signature}))).status,200);
  assert.deepEqual(receipts,['buyer@example.com']);
  assert.equal(db.tables.purchases.length,1);
  assert.equal(db.tables.purchases[0].user_id,'buyer');
});

test('a captured consultation is confirmed even if checkout closes before the browser callback',async()=>{
  const day='2027-03-02';
  const gateway=paymentGateway();
  const booking='trn_12345678901';
  const order=await gateway.orders.create({amount:29900,currency:'INR',notes:{training_booking_id:booking}});
  const db=database({training_slots:[{id:day+'_0900',status:'held'}],training_bookings:[{
    id:booking,client_email:'guest@example.com',created_at:new Date().toISOString(),session_date:day,session_time:'09:00',deposit_amount:299,status:'pending_payment',razorpay_order_id:order.id
  }]});
  const {send,receipts}=withReceipts(db);
  const webhook=await loadRoute('app/api/razorpay/webhook/route.ts',{db,gateway,send});
  const payment=gateway.capture(order.id);
  for(const event of ['payment.captured','order.paid']) {
    assert.equal((await webhook.POST(notification(order.id,payment,event))).status,204);
  }
  assert.deepEqual(receipts,['guest@example.com']);
  assert.equal(db.tables.training_bookings[0].status,'confirmed');
  assert.equal(db.tables.training_slots[0].status,'booked');
});

test('dedicated test credentials take precedence as a pair and never fall back to a stale secret', () => {
  try {
    process.env.RAZORPAY_TEST_KEY_ID = 'rzp_test_new';
    assert.equal(paymentKeys().keySecret, '');
    process.env.RAZORPAY_TEST_KEY_SECRET = 'dedicated-test';
    assert.deepEqual(paymentKeys(), {keyId:'rzp_test_new',keySecret:'dedicated-test'});
    process.env.RAZORPAY_TEST_KEY_ID = 'rzp_live_wrong';
    assert.equal(paymentKeys().keyId, '');
  } finally {
    delete process.env.RAZORPAY_TEST_KEY_ID;
    delete process.env.RAZORPAY_TEST_KEY_SECRET;
  }
});
