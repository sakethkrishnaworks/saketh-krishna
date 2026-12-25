import { paymentKeys, checkPaymentConnection } from '../../../../src/lib/razorpayServer';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../src/lib/serverAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Tables the app reads or writes. Anything missing is a setup blocker. */
const REQUIRED_TABLES = [
  'cookbooks',
  'events',
  'dietplans',
  'subscribers',
  'purchases',
  'admins',
  'training_slots',
  'training_bookings',
  'inquiries',
  'coaching_plans',
  'consultations',
  'courses',
  'coaching_members',
  'member_weights',
  'member_photos',
] as const;

type TableStatus = 'ok' | 'missing' | 'error';

interface SchemaCheck {
  table: string;
  status: TableStatus;
  message?: string;
}

async function checkSchema(): Promise<SchemaCheck[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return REQUIRED_TABLES.map((table) => ({
      table,
      status: 'error',
      message: 'Supabase URL or service role key is missing.',
    }));
  }

  const client = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  return Promise.all(
    REQUIRED_TABLES.map(async (table): Promise<SchemaCheck> => {
      const { error, status } = await client.from(table).select('*', { head: true }).limit(1);
      if (!error && status >= 200 && status < 300) return { table, status: 'ok' };
      if (status === 404 || error?.code === 'PGRST205') return { table, status: 'missing' };
      return { table, status: 'error', message: error?.message || `Database returned HTTP ${status}.` };
    })
  );
}

/**
 * Server-side integration status for the admin console.
 *
 * The browser can only see NEXT_PUBLIC_* values, so the settings page used to
 * report the service-role key as "not configured" even when it was present.
 * This route verifies the caller is an admin and then inspects the real server
 * environment without ever returning secret values.
 */
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.message },
      { status: auth.status, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const { keyId: razorpayKey, keySecret } = paymentKeys();
  const [schema, razorpayConnection] = await Promise.all([checkSchema(), checkPaymentConnection()]);
  const missingTables = schema
    .filter((check) => check.status !== 'ok')
    .map((check) => check.table);

  return NextResponse.json(
    {
      schema,
      missingTables,
      supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      supabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      serviceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      razorpayKey: Boolean(razorpayKey),
      razorpaySecret: Boolean(keySecret),
      razorpayConnection,
      webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
      razorpayMode: razorpayKey.startsWith('rzp_live_')
        ? 'live'
        : razorpayKey.startsWith('rzp_test_')
          ? 'test'
          : 'unset',
      googleDrive: Boolean(
        process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_DRIVE_REFRESH_TOKEN
      ),
      adminVerification: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
      ),
      checkedAt: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
