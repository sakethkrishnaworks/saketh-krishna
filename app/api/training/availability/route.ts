import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { normalizeTrainingSlot } from '../../../../src/lib/training';
import { isAvailabilityRange } from '../../../../src/lib/trainingAvailability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const start = request.nextUrl.searchParams.get('start');
  const end = request.nextUrl.searchParams.get('end');
  if (!isAvailabilityRange(start, end)) {
    return NextResponse.json({ error: 'Choose a valid calendar range of up to six weeks.' }, { status: 400, headers });
  }
  // Availability is public. Use the anon client so database read policies apply.
  const db = createServerClient();
  if (!db) {
    return NextResponse.json({ error: 'Consultation booking is not configured yet. Please contact the coaches.' }, { status: 503, headers });
  }
  let diagnostic = 'Unknown database error';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { data, error, status } = await db.from('training_slots')
        .select('id, slot_date, slot_time, status, hold_expires_at')
        .gte('slot_date', start!).lte('slot_date', end!)
        .order('slot_date', { ascending: true }).order('slot_time', { ascending: true })
        .abortSignal(AbortSignal.timeout(8000));
      if (!error) return NextResponse.json({ slots: (data ?? []).map(normalizeTrainingSlot) }, { headers });
      diagnostic = `${error.code || status}: ${error.message}`;
      if (status > 0 && status < 500) break;
    } catch (error) {
      diagnostic = error instanceof Error ? error.message : String(error);
    }
  }
  console.warn(`[training-availability] ${diagnostic}`);
  return NextResponse.json({ error: 'Consultation availability is temporarily unavailable. Please retry or contact the coaches.' }, { status: 503, headers });
}
