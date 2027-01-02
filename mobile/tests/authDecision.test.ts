// Tests for services/authDecision.ts (when to refresh, retry or sign out).
// Run with: node --experimental-strip-types --test tests/authDecision.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterResponse, afterRefresh } from '../services/authDecision.ts';

test('a good answer needs no refresh', () => {
  assert.equal(afterResponse(200, false), 'done');
  assert.equal(afterResponse(404, false), 'done');
  assert.equal(afterResponse(500, false), 'done');
});

test('a 401 on the first try asks for one refresh and a retry', () => {
  assert.equal(afterResponse(401, false), 'refresh-and-retry');
});

test('a 401 after the retry gives up (no loop)', () => {
  assert.equal(afterResponse(401, true), 'done');
});

test('refresh works: retry the request', () => {
  assert.equal(afterRefresh({ ok: true }), 'retry');
});

test('refresh refused (400/401, revoked or replaced): sign out', () => {
  assert.equal(afterRefresh({ ok: false, status: 401 }), 'sign-out');
  assert.equal(afterRefresh({ ok: false, status: 400 }), 'sign-out');
});

test('no saved refresh token: already signed out, nothing to announce', () => {
  assert.equal(afterRefresh({ ok: false, status: null, noToken: true }), 'no-session');
});

test('network error, timeout, 429 or 5xx: keep the session', () => {
  assert.equal(afterRefresh({ ok: false, status: null }), 'keep-session');
  assert.equal(afterRefresh({ ok: false, status: 429 }), 'keep-session');
  assert.equal(afterRefresh({ ok: false, status: 503 }), 'keep-session');
});
