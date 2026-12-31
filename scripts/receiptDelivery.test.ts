import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {deliverReceipt} from '../src/lib/receiptDelivery';
import type {PaymentRecord} from '../src/lib/billing';

test('confirmed payment retries failed email and suppresses repeated delivery',async t=>{
  process.env.RESEND_API_KEY='fake';
  const p:PaymentRecord={order:'order_test',payment:'pay_test',date:'2026-12-31',items:['Consultation'],
    amount:500,status:'paid',currency:'INR',category:'Consultation'};
  let saved=false;
  const db={storage:{from:()=>({
    exists:async()=>({data:saved,error:saved?null:{statusCode:'404'}}),
    upload:async()=>{saved=true;return {error:null};},
  })}} as unknown as SupabaseClient;
  const buyer={email:'test@example.com'};
  const requests:string[]=[];
  t.mock.method(globalThis,'fetch',async (_url:string,init:RequestInit)=>{
    assert.equal(new Headers(init.headers).get('idempotency-key'),'receipt-pay_test');
    requests.push(String(init.body));
    return Response.json(requests.length===1?{name:'internal_server_error',message:'test'}:{id:'test'},{status:requests.length===1?500:200});
  });
  assert.equal(await deliverReceipt(db,p,buyer),false);
  assert.equal(saved,false);
  assert.equal(await deliverReceipt(db,p,buyer),true);
  assert.equal(await deliverReceipt(db,p,buyer),true);
  assert.equal(requests.length,2);
  assert.equal(requests[0],requests[1]);
  const payload=JSON.parse(requests[1]);
  assert.deepEqual(payload.to,[buyer.email]);
  assert.equal(Buffer.from(payload.attachments[0].content,'base64').subarray(0,5).toString(),'%PDF-');
});
