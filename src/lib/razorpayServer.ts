// Server-only. Both checkout clients receive the public ID of the key that
// actually created the order, even after a rotation or a deployment change.
export function paymentKeys() {
  if (process.env.VERCEL_ENV === 'production') {
    const keyId = process.env.RAZORPAY_LIVE_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_LIVE_KEY_SECRET?.trim();
    if (keyId?.startsWith('rzp_live_') && keySecret && process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
      return { keyId, keySecret };
    }
    // Never report a test order as a real sale if the live configuration is incomplete.
    return { keyId: '', keySecret: '' };
  }
  // Use the test pair atomically. Never combine one rotated key with a legacy credential.
  const testId = process.env.RAZORPAY_TEST_KEY_ID?.trim();
  const testSecret = process.env.RAZORPAY_TEST_KEY_SECRET?.trim();
  if (testId || testSecret) {
    return { keyId: testId?.startsWith('rzp_test_') ? testId : '', keySecret: testSecret || '' };
  }
  const legacy = process.env.RAZORPAY_KEY_ID?.trim() || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  return {
    keyId: legacy?.startsWith('rzp_test_') ? legacy : '',
    keySecret: process.env.RAZORPAY_KEY_SECRET?.trim() || '',
  };
}

export async function checkPaymentConnection() {
  const { keyId, keySecret } = paymentKeys();
  if (!keyId || !keySecret) return 'missing';
  try {
    // Only the response status is needed. Do not store or log any order data.
    const response = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      headers: { Authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64') },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(4500),
    });
    await response.body?.cancel();
    if (response.ok) return 'connected';
    return response.status === 401 ? 'rejected' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
