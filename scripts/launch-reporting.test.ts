import test from 'node:test';
import assert from 'node:assert/strict';
import {indiaSalesDate, sinceLaunch} from '../src/lib/launchReporting';

test('launch reporting starts exactly at midnight IST and charts use the same date',()=>{
  assert.equal(sinceLaunch('2026-12-31T18:29:59.999Z'),false);
  assert.equal(sinceLaunch('2026-12-31T18:30:00Z'),true);
  assert.equal(sinceLaunch('2027-01-01T00:00:00+05:30'),true);
  assert.equal(indiaSalesDate('2026-12-31T18:30:00Z'),'2027-01-01');
  assert.equal(sinceLaunch(undefined),false);
});
