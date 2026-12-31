import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { storePayments, hasReceipt } from '../src/lib/billing';
import { receiptPdf } from '../src/lib/receipt';
import { GET } from '../app/api/member/billing/route';

const row = {id:'one',cookbook_id:null,title:'Sauces',amount_paid:598,razorpay_order_id:'order_sample',
  razorpay_payment_id:'pay_sample',status:'paid',purchased_at:'2026-12-31T12:30:00Z'};
const [record] = storePayments([row,{...row,id:'two',title:'Marinades'}]);
test('one receipt per cart with the charged total', async ()=>{
  assert.equal(record.amount,598);
  assert.equal(record.items.length,2);
  assert.ok(hasReceipt(record));
  const doc = await PDFDocument.load(await receiptPdf(record,'sample@example.com'));
  assert.equal(doc.getPageCount(),1);
  assert.match(doc.getTitle()!,/FK-pay_sample/);
});
test('reject incomplete payments and retain refund records',()=>{
  assert.equal(hasReceipt({...record,status:'pending'}),false);
  assert.equal(hasReceipt({...record,amount:null}),false);
  assert.equal(hasReceipt({...record,payment:null}),false);
  assert.ok(hasReceipt({...record,status:'refunded',category:'Consultation'}));
});
test('receipt requires login',async ()=>{
  const result=await GET(new Request('https://example.com/api/member/billing?category=Store&receipt=pay_sample'));
  assert.equal(result.status,401);
});
