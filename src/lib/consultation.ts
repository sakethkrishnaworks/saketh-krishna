/** The server reads the published fee. Older sites start at the original price. */
export const TRAINING_DEPOSIT = 299;
export const TRAINING_DEPOSIT_PAISE = TRAINING_DEPOSIT * 100;
export const LEGACY_TRAINING_DEPOSIT = 199;
export const CONSULTATION_POLICY = '₹299 pays for your discovery call and is redeemable in full against your first coaching membership. Quote your booking reference to your coach before paying for membership. This is a membership credit, not a cash refund. Cancellations and no-shows are non-refundable.';

export function validFee(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 &&
    value <= 100000 && value !== LEGACY_TRAINING_DEPOSIT;
}

export function consultationPaymentTerms(amount: number, bookedFee = TRAINING_DEPOSIT) {
  if (amount !== LEGACY_TRAINING_DEPOSIT && (!validFee(amount) || amount !== bookedFee)) return null;
  return {
    amountPaise: amount * 100,
    refundAfterAttendance: amount === LEGACY_TRAINING_DEPOSIT,
    membershipCredit: amount !== LEGACY_TRAINING_DEPOSIT,
  };
}
