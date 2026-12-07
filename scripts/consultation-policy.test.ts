import assert from 'node:assert/strict';
import test from 'node:test';
import { consultationPaymentTerms, TRAINING_DEPOSIT, TRAINING_DEPOSIT_PAISE } from '../src/lib/consultation';

test('new discovery calls charge ₹299 and earn credit without an attendance refund', () => {
  assert.equal(TRAINING_DEPOSIT, 299);
  assert.equal(TRAINING_DEPOSIT_PAISE, 29900);
  assert.deepEqual(consultationPaymentTerms(TRAINING_DEPOSIT), {
    amountPaise: 29900, refundAfterAttendance: false, membershipCredit: true,
  });
});
test('legacy ₹199 bookings retain their original refundable policy', () => {
  assert.deepEqual(consultationPaymentTerms(199), {
    amountPaise: 19900, refundAfterAttendance: true, membershipCredit: false,
  });
});
test('unsupported amounts cannot be verified as valid consultation fees', () => {
  for (const amount of [0, -500, 1, 298, 300, 29900, 19900, NaN, Infinity]) {
    assert.equal(consultationPaymentTerms(amount), null);
  }
});
