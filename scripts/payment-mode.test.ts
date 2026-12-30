import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentKeys} from '../src/lib/razorpayServer';

test('Vercel production requires live keys and webhook, other stages only accept test keys',()=>{
  const before={...process.env};
  try {
    Object.assign(process.env,{
      VERCEL_ENV:'production', RAZORPAY_LIVE_KEY_ID:'rzp_live_fixture', RAZORPAY_LIVE_KEY_SECRET:'fixture',
      RAZORPAY_WEBHOOK_SECRET:'hook', RAZORPAY_TEST_KEY_ID:'rzp_test_preview', RAZORPAY_TEST_KEY_SECRET:'preview'
    });
    assert.deepEqual(paymentKeys(),{keyId:'rzp_live_fixture',keySecret:'fixture'});
    for(const field of ['RAZORPAY_WEBHOOK_SECRET','RAZORPAY_LIVE_KEY_ID','RAZORPAY_LIVE_KEY_SECRET']){
      const previous=process.env[field];
      delete process.env[field];
      assert.equal(paymentKeys().keyId,'');
      process.env[field]=previous;
    }
    for(const stage of ['preview','development','']){
      process.env.VERCEL_ENV=stage;
      assert.deepEqual(paymentKeys(),{keyId:'rzp_test_preview',keySecret:'preview'});
    }
    delete process.env.RAZORPAY_TEST_KEY_ID;
    delete process.env.RAZORPAY_TEST_KEY_SECRET;
    process.env.RAZORPAY_KEY_ID='rzp_live_fixture';
    assert.equal(paymentKeys().keyId,'');
  } finally {process.env=before;}
});
