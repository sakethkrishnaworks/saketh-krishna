import { paymentKeys } from '../../../src/lib/razorpayServer';
import { cartNotes, KIND_TABLES } from '../../../src/lib/orderNotes';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { CURRENCY, bestOffer, offerAmounts, MIN_PAISE, rupeesToPaise } from '../../../src/lib/promo';
import { createServerClient } from '../../../src/lib/serverSupabase';

export const runtime = 'nodejs';

interface RequestItem {
  id: string;
  kind?: string;
  quantity?: number;
}

interface CreateOrderBody {
  items?: RequestItem[];
  promo?: string;
}

interface ResolvedItem {
  id: string;
  kind: string;
  title: string;
  price: number;
  quantity: number;
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient(true);
    if (!supabase) {
      return NextResponse.json({ error: 'Checkout is temporarily unavailable.' }, { status: 503 });
    }

    const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) {
      return NextResponse.json({ error: 'Please sign in before checkout.' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user?.id) {
      return NextResponse.json({ error: 'Please sign in again before checkout.' }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as CreateOrderBody | null;
    if (!body || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
      return badRequest('No valid cart provided.');
    }
    if (body.promo !== undefined && typeof body.promo !== 'string') {
      return badRequest('Invalid promo code.');
    }

    const items: Array<{ id: string; kind: string; quantity: number }> = [];
    const seen = new Set<string>();
    for (const item of body.items) {
      const quantity = item?.quantity ?? 1;
      const kind = typeof item?.kind === 'string' ? item.kind : 'cookbook';
      if (
        !item || typeof item.id !== 'string' || !item.id.trim() || item.id.length > 200 ||
        !Object.hasOwn(KIND_TABLES, kind) || seen.has(`${kind}:${item.id}`) ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100
      ) {
        return badRequest('Invalid cart item or quantity.');
      }
      seen.add(`${kind}:${item.id}`);
      items.push({ id: item.id, kind, quantity });
    }

    const books = items.filter(item => item.kind === 'cookbook').map(item => item.id);
    if (books.length) {
      const { data: owned, error } = await supabase.from('purchases').select('cookbook_id')
        .eq('user_id', userData.user.id).eq('status', 'paid').in('cookbook_id', books).limit(1);
      if (error) return NextResponse.json({ error: 'Could not check your library. Please try again.' }, { status: 503 });
      if (owned?.length) return NextResponse.json({ error: 'Remove cookbooks already in My Library before checkout.' }, { status: 409 });
    }

    const rowsByKind = new Map<string, Map<string, { id: string; title: string; price: unknown }>>();
    for (const item of items) {
      if (rowsByKind.has(item.kind)) continue;
      const table = supabase.from(KIND_TABLES[item.kind]);
      const query = table.select('id, title, price');
      const { data: rows, error: priceError } = await query
        .in('id', items.filter((entry) => entry.kind === item.kind).map((entry) => entry.id));

      if (priceError) {
        return NextResponse.json({ error: 'Failed to look up product prices.' }, { status: 500 });
      }
      rowsByKind.set(item.kind, new Map((rows ?? []).map((row) => [row.id, row])));
    }

    let subtotal = 0;
    const resolved: ResolvedItem[] = [];

    for (const item of items) {
      const row = rowsByKind.get(item.kind)?.get(item.id);
      if (!row) {
        return badRequest('A product in your cart is no longer available.');
      }

      const price = Number(row.price);
      if (!Number.isFinite(price) || price < 0 || typeof row.title !== 'string' || !row.title.trim()) {
        return badRequest('A product has invalid details.');
      }

      subtotal += price * item.quantity;
      resolved.push({
        id: row.id,
        kind: item.kind,
        title: row.title,
        price,
        quantity: item.quantity,
      });
    }

    const { data: settings, error: settingsError } = await supabase
      .from('site_content').select('content').eq('key', 'site').maybeSingle();
    if (settingsError) return NextResponse.json({ error: 'Unable to check offers. Please retry.' }, { status: 503 });
    const promo = bestOffer(settings?.content?.festivals ?? [], body.promo);
    const { discount, total } = offerAmounts(subtotal, promo.rate);
    const amountPaise = rupeesToPaise(total);

    if (!Number.isSafeInteger(amountPaise) || amountPaise < MIN_PAISE) {
      return badRequest('Order amount must be valid and at least ₹1.00.');
    }

    const { keyId, keySecret } = paymentKeys();
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: 'Checkout is temporarily unavailable.' }, { status: 503 });
    }

    const lines = cartNotes(resolved);
    if (!lines) return badRequest('This cart is too large. Please split it into smaller orders.');
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const receipt = `sk_order_${Date.now()}`;
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: CURRENCY,
      receipt,
      notes: {
        user_id: userData.user.id,
        ...lines,
        subtotal: String(subtotal),
        discount: String(discount),
        festival: promo.festival,
        promo: promo.valid && !promo.festival ? body.promo!.trim().toUpperCase() : '',
        total: String(total),
        environment: process.env.NODE_ENV ?? 'development',
      },
    });

    return NextResponse.json({
      order_id: order.id,
      key_id: keyId,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      items: resolved.map(({ id, kind, price, quantity }) => ({ id, kind, price, quantity })),
      subtotal,
      discount,
      total,
      promo: { valid: promo.valid, rate: promo.rate, label: promo.label },
      server_recorded: false,
      service_role_available: true,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    const failure = error as { statusCode?: number; error?: { code?: string; field?: string } };
    console.error('Order creation failed', failure?.statusCode, failure?.error?.code, failure?.error?.field);
    if (failure?.statusCode === 401) {
      return NextResponse.json({ error: 'The store could not connect to Razorpay. Please contact support. No payment was taken.' }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to create order. Please try again.' }, { status: 500 });
  }
}
