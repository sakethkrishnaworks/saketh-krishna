import test from 'node:test';
import assert from 'node:assert/strict';
import {clockParts,launchPending,opensAt} from '../src/lib/launch';

test('launch gate opens at 6 PM IST and preserves admin and payment endpoints',()=>{
  assert.equal(new Date(opensAt).toISOString(),'2026-12-31T12:30:00.000Z');
  for(const path of ['/','/cookbooks','/coaching','/support','/account/library']){
    assert.equal(launchPending(path,opensAt-1),true);
    assert.equal(launchPending(path,opensAt),false);
  }
  for(const path of ['/admin','/admin/inbox','/api/razorpay/webhook','/launch'])
    assert.equal(launchPending(path,opensAt-1),false);
  assert.deepEqual(clockParts(3601000),['01','00','01']);
  assert.deepEqual(clockParts(-1),['00','00','00']);
});
