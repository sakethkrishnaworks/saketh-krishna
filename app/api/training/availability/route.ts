import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { isCoachId, normalizeTrainingSlot } from '../../../../src/lib/training';
import { isAvailabilityRange } from '../../../../src/lib/trainingAvailability';
import type { CoachId } from '../../../../src/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

function missingCoachColumn(error: { code?: string; message?: string } | null): boolean {
  return Boolean(
    error &&
      (error.code === '42703' ||
        error.code === 'PGRST204' ||
        /coach_id/i.test(error.message ?? ''))
  );
}

async function queryAvailability(
  db: SupabaseClient,
  start: string,
  end: string,
  coachId: CoachId
) {
  const columns = 'id, slot_date, slot_time, status, hold_expires_at';
  const base = (select: string) =>
    db
      .from('training_slots')
      .select(select)
      .gte('slot_date', start)
      .lte('slot_date', end)
      .order('slot_date', { ascending: true })
      .order('slot_time', { ascending: true })
      .abortSignal(AbortSignal.timeout(8000));

  const scoped = await base(`${columns}, coach_id`).eq('coach_id', coachId);
  if (!scoped.error) return scoped;

  // Rolling migration: if the column is missing, read the legacy table and
  // attribute existing rows to Akash so the public calendar stays usable.
  if (missingCoachColumn(scoped.error)) {
    const legacy = await base(columns);
    if (legacy.error) return legacy;
    return {
      ...legacy,
      data: (legacy.data ?? []).filter(
        (row) => normalizeTrainingSlot(row).coachId === coachId
      ),
    };
  }
  return scoped;
}

export async function GET(request: NextRequest) {
  const start = request.nextUrl.searchParams.get('start');
  const end = request.nextUrl.searchParams.get('end');
  const coachParam = request.nextUrl.searchParams.get('coach');
  if (!isAvailabilityRange(start, end)) {
    return NextResponse.json({ error: 'Choose a valid calendar range of up to six weeks.' }, { status: 400, headers });
  }
  if (coachParam && !isCoachId(coachParam)) {
    return NextResponse.json({ error: 'Choose a valid coach calendar.' }, { status: 400, headers });
  }
  const coachId: CoachId = isCoachId(coachParam) ? coachParam : 'akash';

  // Availability is public. Use the anon client so database read policies apply.
  const db = createServerClient();
  if (!db) {
    return NextResponse.json({ error: 'Consultation booking is not configured yet. Please contact the coaches.' }, { status: 503, headers });
  }
  let diagnostic = 'Unknown database error';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { data, error, status } = await queryAvailability(db, start!, end!, coachId);
      if (!error) return NextResponse.json({ slots: (data ?? []).map(normalizeTrainingSlot) }, { headers });
      diagnostic = `${error.code || status}: ${error.message}`;
      if (status > 0 && status < 500) break;
    } catch (error) {
      diagnostic = error instanceof Error ? error.message : String(error);
    }
  }
  console.warn(`[training-availability:${coachId}] ${diagnostic}`);
  return NextResponse.json({ error: 'Consultation availability is temporarily unavailable. Please retry or contact the coaches.' }, { status: 503, headers });
}
