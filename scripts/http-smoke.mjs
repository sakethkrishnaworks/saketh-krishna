import assert from 'node:assert/strict';
import test from 'node:test';

const base = process.env.APP_TEST_URL || 'http://127.0.0.1:3001';
const checks = [
  ...['workouts','nutrition','messages','membership','reports','tickets','inbox'].map(area=>[area+' requires authentication','/api/fitness/'+area,null,401]),
  ['billing requires login', '/api/member/billing', null, 401],
  ['member dashboard requires login', '/api/member', null, 401],
  ['weight logging requires login', '/api/member/weights', {}, 401],
  ['member activation requires admin', '/api/admin/members', {}, 401],
  ['progress photos require login', '/api/member/photos', {}, 401],
  ['checkout requires login', '/api/create-order', {}, 401],
  ['payment verification requires login', '/api/verify-payment', {}, 401],
  ['empty consultation is rejected', '/api/training/create-order', {}, 400],
  ['forged consultation verification is rejected', '/api/training/verify', {}, 400],
  ['malformed release is rejected', '/api/training/release', {}, 400],
  ['refund requires admin', '/api/training/refund', {}, 401],
  ['image upload requires admin', '/api/image-upload', {}, 401],
  ['drive upload requires admin', '/api/drive-upload', {}, 401],
  ['admin status requires login', '/api/admin/status', null, 401],
  ['protected PDF requires login', '/api/cookbook-pdf?cookbookId=test', null, 401],
  ['calendar rejects invalid ranges', '/api/training/availability?start=bad&end=bad', null, 400],
  ['calendar returns published availability', '/api/training/availability?start=2026-11-29&end=2027-01-09', null, 200],
];
for (const [name, path, body, status] of checks) {
  test(name, async () => {
    const response = await fetch(base + path, {
      method: body === null ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' },
      ...(body === null ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000),
    });
    assert.equal(response.status, status);
    const result = await response.json();
    assert.equal(typeof result, 'object');
    if (status === 200) assert.ok(Array.isArray(result.slots));
    else assert.equal(typeof result.error, 'string');
  });
}
