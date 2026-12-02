import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../src/lib/serverAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

  const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? '';

  return NextResponse.json(
    {
      supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      supabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      serviceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      razorpayKey: Boolean(razorpayKey),
      razorpaySecret: Boolean(process.env.RAZORPAY_KEY_SECRET),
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
