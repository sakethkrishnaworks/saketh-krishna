import { paymentKeys } from '../../../src/lib/razorpayServer';
import { fulfillPurchase } from '../../../src/lib/fulfillPurchase';
import { createHmac, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createServerClient } from '../../../src/lib/serverSupabase';

export const runtime = 'nodejs';

interface VerifyBody {
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
}

function failure(message: string, status = 400) {
  return NextResponse.json(
    { error: message, verified: false, recorded: false },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient(true);
    if (!supabase) {
      return failure('Payment verification is temporarily unavailable. Please contact support if you were charged.', 503);
    }

    const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) return failure('Please sign in to verify your payment.', 401);

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id;
    if (userError || !userId) return failure('Please sign in again to verify your payment.', 401);

    const body = (await request.json().catch(() => null)) as VerifyBody | null;
    const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const signature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';
    if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^[a-fA-F0-9]{64}$/.test(signature)) {
      return failure('Invalid payment verification details.');
    }

    const { keyId, keySecret } = paymentKeys();
    if (!keySecret || !keyId) return failure('Payment verification is temporarily unavailable.', 503);

    const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
      return failure('Payment signature verification failed. Please contact support if you were charged.');
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    return await fulfillPurchase(supabase, razorpay, orderId, paymentId, userId);
  } catch {
    return failure('Payment verification could not be completed. Please retry verification or contact support if you were charged; do not pay again.', 500);
  }
}
