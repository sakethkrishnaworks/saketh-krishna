/** Amounts are fixed on the server. Legacy booking columns retain their names. */
export const TRAINING_DEPOSIT = 500;
export const TRAINING_DEPOSIT_PAISE = TRAINING_DEPOSIT * 100;
export const LEGACY_TRAINING_DEPOSIT = 199;
export const CONSULTATION_POLICY = '₹500 pays for your discovery call and is redeemable in full against your first coaching membership. Quote your booking reference to your coach before paying for membership. This is a membership credit, not a cash refund. Cancellations and no-shows are non-refundable.';

export function consultationPaymentTerms(amount: number) {
  if (amount !== TRAINING_DEPOSIT && amount !== LEGACY_TRAINING_DEPOSIT) return null;
  return {
    amountPaise: amount * 100,
    refundAfterAttendance: amount === LEGACY_TRAINING_DEPOSIT,
    membershipCredit: amount === TRAINING_DEPOSIT,
  };
}
