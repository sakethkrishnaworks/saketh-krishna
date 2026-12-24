import test from 'node:test';
import assert from 'node:assert/strict';
import { loginRedirect } from '../src/lib/loginRedirect';

test('Google login returns to the FitKaizen domain from all hosted origins', () => {
  for (const origin of ['https://fitkaizen.vercel.app', 'https://www.fitkaizen.in', 'https://fitkaizen.in']) {
    assert.equal(loginRedirect(origin), 'https://fitkaizen.in/');
  }
});

test('local Google login stays on the local development port', () => {
  assert.equal(loginRedirect('http://localhost:3012'), 'http://localhost:3012/');
  assert.equal(loginRedirect('http://127.0.0.1:3000'), 'http://127.0.0.1:3000/');
});
