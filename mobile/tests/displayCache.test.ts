// Tests for services/displayCache.ts (the display-only data kept on the phone
// for offline use). Run with:
// node --experimental-strip-types --test tests/displayCache.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSnapshot,
  mapView,
  landText,
  mayWrite,
  refreshLabel,
  safely,
  OFFLINE_LABEL,
  COULDNT_REFRESH_LABEL,
} from '../services/displayCache.ts';

const raw = (runnerId: string, data: unknown) =>
  JSON.stringify({ runnerId, data });

test('a snapshot of the same runner is returned', () => {
  assert.deepEqual(parseSnapshot(raw('r1', [{ territoryId: 'a' }]), 'r1'), [
    { territoryId: 'a' },
  ]);
});

test("another runner's snapshot is never returned", () => {
  assert.equal(parseSnapshot(raw('r2', [1]), 'r1'), null);
});

test('missing, broken or empty snapshots are null, never a throw', () => {
  assert.equal(parseSnapshot(null, 'r1'), null);
  assert.equal(parseSnapshot('', 'r1'), null);
  assert.equal(parseSnapshot('{not json', 'r1'), null);
  assert.equal(parseSnapshot('{"runnerId":"r1"}', 'r1'), null);
  assert.equal(parseSnapshot('42', 'r1'), null);
});

test('map: fresh data wins, then saved data, else none', () => {
  assert.equal(mapView(true, true), 'fresh');
  assert.equal(mapView(true, false), 'fresh');
  assert.equal(mapView(false, true), 'saved');
  assert.equal(mapView(false, false), 'none');
});

test('land figures are a dash when unknown, never 0', () => {
  assert.equal(landText(null, (n) => String(n)), '—');
  assert.equal(landText(0, (n) => String(n)), '0');
  assert.equal(landText(1234, (n) => `#${n}`), '#1234');
});

test('a late write is allowed only for the same runner who is still signed in', () => {
  const ticket = { generation: 3, runnerId: 'r1' };
  assert.equal(mayWrite(ticket, { generation: 3, runnerId: 'r1' }), true);
});

test('a write that finishes after sign-out is refused', () => {
  const ticket = { generation: 3, runnerId: 'r1' };
  // Sign-out bumped the generation and cleared the runner.
  assert.equal(mayWrite(ticket, { generation: 4, runnerId: null }), false);
});

test('a write is refused when another runner signed in meanwhile', () => {
  const ticket = { generation: 3, runnerId: 'r1' };
  assert.equal(mayWrite(ticket, { generation: 3, runnerId: 'r2' }), false);
  assert.equal(mayWrite(ticket, { generation: 5, runnerId: 'r2' }), false);
});

test('a write is refused when nobody is signed in', () => {
  assert.equal(
    mayWrite({ generation: 0, runnerId: 'r1' }, { generation: 0, runnerId: null }),
    false
  );
});

test('label: none when the refresh worked or there is nothing saved', () => {
  assert.equal(refreshLabel('none', true), null);
  assert.equal(refreshLabel('network', false), null);
  assert.equal(refreshLabel('server', false), null);
});

test('label says Offline only for a real network failure', () => {
  assert.equal(refreshLabel('network', true), OFFLINE_LABEL);
  assert.equal(OFFLINE_LABEL, 'Offline - showing last saved data');
});

test('label for a server error is different', () => {
  assert.equal(refreshLabel('server', true), COULDNT_REFRESH_LABEL);
  assert.equal(COULDNT_REFRESH_LABEL, "Couldn't refresh - showing last saved data");
});

test('a cache that cannot be read, written or cleared never throws', async () => {
  const failing = async () => {
    throw new Error('database is locked');
  };
  assert.equal(await safely(failing, null), null);
  assert.equal(await safely(failing, undefined), undefined);
});

test('safely passes the result through when nothing goes wrong', async () => {
  assert.equal(await safely(async () => 7, null), 7);
});
