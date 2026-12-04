import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchTrainingAvailability, isAvailabilityRange } from '../src/lib/trainingAvailability';

const start = '2026-11-29';
const end = '2027-01-09';
test('accepts a six-week calendar spanning a year boundary', () => {
  assert.equal(isAvailabilityRange(start, end), true);
  assert.equal(isAvailabilityRange('2026-12-04', '2026-12-04'), true);
});
test('rejects invalid dates, reversed ranges and unbounded database reads', () => {
  for (const [from, to] of [[null, end], [start, null], ['2026-02-30', end], [end, start], [start, '2027-01-10'], ['bad', end]]) {
    assert.equal(isAvailabilityRange(from, to), false);
  }
});
test('loads real slots through the same-origin API, preserving an empty calendar', async () => {
  const controller = new AbortController();
  const request = (async (url, init) => {
    assert.equal(String(url), `/api/training/availability?start=${start}&end=${end}`);
    assert.equal(init?.signal, controller.signal);
    assert.equal(init?.cache, 'no-store');
    return Response.json({ slots: [] });
  }) as typeof fetch;
  assert.deepEqual(await fetchTrainingAvailability(start, end, controller.signal, request), []);
});
test('surfaces service errors instead of inventing demo availability', async () => {
  const request = (async () => Response.json({ error: 'Please retry.' }, { status: 503 })) as typeof fetch;
  await assert.rejects(fetchTrainingAvailability(start, end, new AbortController().signal, request), /Please retry/);
});
test('rejects incomplete and non-JSON responses', async () => {
  for (const response of [Response.json({}), new Response('<html>Gateway unavailable</html>', { status: 502 })]) {
    const request = (async () => response) as typeof fetch;
    await assert.rejects(fetchTrainingAvailability(start, end, new AbortController().signal, request));
  }
});
test('propagates cancellation so superseded months cannot overwrite the current view', async () => {
  const request = (async () => { throw new DOMException('Aborted', 'AbortError'); }) as typeof fetch;
  await assert.rejects(fetchTrainingAvailability(start, end, new AbortController().signal, request), { name: 'AbortError' });
});
