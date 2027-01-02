// Tests for services/restoreDecision.ts (what the app does with the refresh
// answer when it opens, especially with no network).
// Run with: node --experimental-strip-types --test tests/restoreDecision.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRefresh,
  afterRestore,
  afterVerify,
} from '../services/restoreDecision.ts';

test('a 2xx refresh is ok', () => {
  assert.equal(classifyRefresh(200), 'ok');
});

test('only 400 and 401 are a refusal', () => {
  assert.equal(classifyRefresh(400), 'refused');
  assert.equal(classifyRefresh(401), 'refused');
});

test('no answer (offline, timeout), 429 and 5xx are unavailable', () => {
  assert.equal(classifyRefresh(null), 'unavailable');
  assert.equal(classifyRefresh(429), 'unavailable');
  assert.equal(classifyRefresh(500), 'unavailable');
  assert.equal(classifyRefresh(503), 'unavailable');
});

test('other statuses (403, 404) do not sign the runner out', () => {
  assert.equal(classifyRefresh(403), 'unavailable');
  assert.equal(classifyRefresh(404), 'unavailable');
});

test('refresh ok: signed in', () => {
  assert.equal(afterRestore('ok', true), 'signed-in');
  assert.equal(afterRestore('ok', false), 'signed-in');
});

test('refresh refused: sign out, saved runner or not', () => {
  assert.equal(afterRestore('refused', true), 'sign-out');
  assert.equal(afterRestore('refused', false), 'sign-out');
});

test('server unavailable with a saved runner: continue offline', () => {
  assert.equal(afterRestore('unavailable', true), 'continue-offline');
});

test('server unavailable without a saved runner: Welcome, tokens kept', () => {
  assert.equal(afterRestore('unavailable', false), 'welcome-keep-tokens');
});

test('offline check: done once the server answered, otherwise try again', () => {
  assert.equal(afterVerify(true), 'done');
  assert.equal(afterVerify(false), 'retry-later');
});
