import { fulfillApplication } from '../../../../src/lib/fulfillApplication';
import { paymentKeys } from '../../../../src/lib/razorpayServer';
import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { fulfillPurchase } from '../../../../src/lib/fulfillPurchase';
import { fulfillTraining } from '../../../../src/lib/fulfillTraining';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  if (!/^[a-f0-9]{64}$/i.test(signature)) return new Response(null, { status: 401 });
  const raw = Buffer.from(await request.arrayBuffer());
  const expected = createHmac('sha256', secret).update(raw).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return new Response(null, { status: 401 });

  let event;
  try {
    event = JSON.parse(raw.toString());
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!['payment.captured', 'order.paid'].includes(event?.event)) return new Response(null, { status: 204 });
  const payment = event.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;
  if (!/^order_[a-z0-9]+$/i.test(orderId) || !/^pay_[a-z0-9]+$/i.test(paymentId)) {
    return new Response(null, { status: 400 });
  }

  const db = createServerClient(true);
  const { keyId: key_id, keySecret: key_secret } = paymentKeys();
  if (!db || !key_id || !key_secret) return new Response(null, { status: 503 });
  try {
    const gateway = new Razorpay({ key_id, key_secret });
    const order = await gateway.orders.fetch(orderId);
    if (order.notes?.fitkaizen === 'ak-registration') {
      const result = await fulfillApplication(db,gateway,orderId,paymentId);
      return new Response(null,{status:result.ok ? 204 : 503});
    }
    const booking = order.notes?.training_booking_id;
    // Ignore unrelated products if the merchant account is shared.
    if (!booking && !order.notes?.lines0 && !order.notes?.cart) return new Response(null, { status: 204 });
    const result = typeof booking === 'string'
      ? await fulfillTraining(db, gateway, booking, orderId, paymentId, true)
      : await fulfillPurchase(db, gateway, orderId, paymentId);
    if (result.ok) return new Response(null, { status: 204 });
    console.error('Payment reconciliation needs review', orderId, paymentId, result.status);
  } catch {
    console.error('Payment reconciliation unavailable', orderId, paymentId);
  }
  // Ask Razorpay to retry. Never return booking or buyer details to the caller.
  return new Response(null, { status: 503 });
}
