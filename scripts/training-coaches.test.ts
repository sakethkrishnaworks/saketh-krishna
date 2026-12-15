import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SAKETH_CONSULTATION_ID,
  getBundledBookingPackage,
  makeTrainingSlotId,
  normalizeTrainingBooking,
  normalizeTrainingSlot,
} from '../src/lib/training';
import { fetchTrainingAvailability } from '../src/lib/trainingAvailability';

const start = '2026-12-14';
const end = '2027-01-23';

test('coach calendars share a date and time without sharing a slot id', () => {
  assert.equal(makeTrainingSlotId('2026-12-15', '09:00'), '2026-12-15_0900');
  assert.equal(
    makeTrainingSlotId('2026-12-15', '09:00', 'saketh'),
    'saketh_2026-12-15_0900'
  );
});

test('legacy rows resolve to Akash and Saketh rows keep their coach', () => {
  const legacy = normalizeTrainingSlot({
    id: '2026-12-15_0900',
    slot_date: '2026-12-15',
    slot_time: '09:00',
    status: 'open',
  });
  assert.equal(legacy.coachId, 'akash');

  const prefixed = normalizeTrainingSlot({
    id: 'saketh_2026-12-15_0900',
    slot_date: '2026-12-15',
    slot_time: '09:00',
    status: 'open',
  });
  assert.equal(prefixed.coachId, 'saketh');

  const explicit = normalizeTrainingSlot({
    id: 'saketh_2026-12-15_0900',
    slot_date: '2026-12-15',
    slot_time: '09:00',
    status: 'open',
    coach_id: 'akash',
  });
  assert.equal(explicit.coachId, 'akash');
});

test('Saketh bookings remain attributable before the coach column is migrated', () => {
  assert.equal(
    normalizeTrainingBooking({
      id: 'trn_saketh',
      package_id: SAKETH_CONSULTATION_ID,
      package_title: 'Saketh consultation',
    }).coachId,
    'saketh'
  );
  assert.equal(
    normalizeTrainingBooking({
      id: 'trn_akash',
      package_id: 'foundation',
      package_title: 'Foundation',
    }).coachId,
    'akash'
  );
  assert.equal(
    normalizeTrainingBooking({
      id: 'trn_explicit',
      coach_id: 'saketh',
      package_id: 'foundation',
      package_title: 'Foundation',
    }).coachId,
    'saketh'
  );
});

test('each coach can only book their own package ids', () => {
  assert.deepEqual(getBundledBookingPackage('foundation', 'akash'), {
    id: 'foundation',
    title: 'Foundation',
  });
  assert.equal(getBundledBookingPackage('foundation', 'saketh'), undefined);
  assert.deepEqual(getBundledBookingPackage(SAKETH_CONSULTATION_ID, 'saketh'), {
    id: SAKETH_CONSULTATION_ID,
    title: 'Saketh consultation',
  });
  assert.equal(getBundledBookingPackage(SAKETH_CONSULTATION_ID, 'akash'), undefined);
});

test('availability requests include the selected coach calendar', async () => {
  const controller = new AbortController();
  const urls: string[] = [];
  const request = (async (url: string | URL | Request) => {
    urls.push(String(url));
    return Response.json({ slots: [] });
  }) as typeof fetch;

  await fetchTrainingAvailability(start, end, controller.signal, 'saketh', request);
  await fetchTrainingAvailability(start, end, controller.signal, 'akash', request);

  assert.equal(
    urls[0],
    `/api/training/availability?start=${start}&end=${end}&coach=saketh`
  );
  // Akash keeps the original URL so existing availability tests and caches
  // behave exactly as they did before coach separation.
  assert.equal(urls[1], `/api/training/availability?start=${start}&end=${end}`);
});
