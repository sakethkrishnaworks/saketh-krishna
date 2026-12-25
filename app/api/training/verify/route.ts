import { paymentKeys } from '../../../../src/lib/razorpayServer';
import { createHmac, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { fulfillTraining } from '../../../../src/lib/fulfillTraining';
import { createServerClient } from '../../../../src/lib/serverSupabase';

export const runtime = 'nodejs';

interface VerifyBody {
  bookingId?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
}

function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message, verified: false },
    { status, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(request: NextRequest) {
  const supabase = createServerClient(true);
  if (!supabase) {
    return fail('Payment verification is temporarily unavailable.', 503);
  }

  const { keyId, keySecret } = paymentKeys();
  if (!keySecret || !keyId) return fail('Payment verification is temporarily unavailable.', 503);

  const body = (await request.json().catch(() => null)) as VerifyBody | null;
  const bookingId = typeof body?.bookingId === 'string' ? body.bookingId.trim() : '';
  const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!/^trn_[A-Za-z0-9-]{10,}$/.test(bookingId)) return fail('Invalid booking reference.');
  if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^[a-fA-F0-9]{64}$/.test(signature)) {
    return fail('Invalid payment verification details.');
  }

  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    return fail('Payment signature verification failed. Please contact support if you were charged.');
  }

  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return fulfillTraining(supabase, razorpay, bookingId, orderId, paymentId);
}
