import test from 'node:test';
import assert from 'node:assert/strict';
import {database,loadRoute} from './test-support/routes';
process.env.RESEND_API_KEY='mock';
const path='app/api/admin/receipts/route.ts';
const url='https://example.com/api/admin/receipts?payment=pay_test';
test('admin receipts require admin access for reading and sending',async()=>{
  const route=await loadRoute(path,{admin:{ok:false,status:403,message:'Denied'}});
  for(const method of ['GET','POST'])assert.equal((await route[method](new Request(url,{method}))).status,403);
});
test('store, guest and registration receipts use only the recorded buyer and a separate manual key',async()=>{
  const db=database({purchases:[{id:'1',title:'Book',user_id:'buyer',amount_paid:299,status:'paid',purchased_at:'2026-12-31',razorpay_order_id:'order_a',razorpay_payment_id:'pay_test'}],
    training_bookings:[{client_email:'guest@example.com',status:'confirmed',deposit_amount:500,created_at:'2026-12-31',razorpay_payment_id:'pay_guest',razorpay_order_id:'order_b'}]});
  Object.assign(db.auth,{admin:{getUserById:async()=>({data:{user:{email:'buyer@example.com'}}})}});
  Object.assign(db,{storage:{from:()=>({download:async()=>({data:new Blob([JSON.stringify({userId:'buyer',orderId:'order_c',paymentId:'pay_ak',plan:'Coaching',fee:500,date:'2026-12-31'})])})})}});
  const sent:string[]=[];
  const route=await loadRoute(path,{db,admin:{ok:true},send:async(message:any,options:any)=>{
    assert.match(options.idempotencyKey,/^manual-pay_/);
    assert.equal(message.attachments[0].content.toString('ascii',0,5),'%PDF-');
    sent.push(message.to[0]);return {error:null};
  }});
  for(const id of ['pay_test','pay_guest','pay_ak&registration=order_c']){
    const u=url.replace('pay_test',id);
    const view=await route.GET(new Request(u));
    assert.equal(view.status,200);
    assert.match(view.headers.get('cache-control'),/no-store/);
    assert.equal(Buffer.from(await view.arrayBuffer()).toString('ascii',0,5),'%PDF-');
    const result=await route.POST(new Request(u,{method:'POST',headers:{'Idempotency-Key':crypto.randomUUID()},body:'{"email":"another@example.com"}'}));
    assert.equal(result.status,200);
  }
  assert.deepEqual(sent,['buyer@example.com','guest@example.com','buyer@example.com']);
  assert.equal((await route.GET(new Request(url.replace('pay_test','pay_unknown')))).status,404);
});
