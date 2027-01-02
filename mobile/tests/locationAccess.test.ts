// Tests for services/locationAccess.ts (why a run cannot start, and when to
// explain first). Run with: node --experimental-strip-types --test tests/locationAccess.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueScreen, locationAccess, needsWhyScreen } from '../services/locationAccess.ts';

test('everything allowed: ok', () => {
  assert.equal(
    locationAccess({ foreground: 'granted', servicesEnabled: true, background: 'granted' }),
    'ok'
  );
});

test('location refused comes first, then GPS off, then background refused', () => {
  assert.equal(
    locationAccess({ foreground: 'denied', servicesEnabled: false, background: 'denied' }),
    'foreground-denied'
  );
  assert.equal(
    locationAccess({ foreground: 'granted', servicesEnabled: false, background: 'denied' }),
    'gps-off'
  );
  assert.equal(
    locationAccess({ foreground: 'granted', servicesEnabled: true, background: 'denied' }),
    'background-denied'
  );
});

test('steps not checked yet are not a problem (startRun checks one at a time)', () => {
  assert.equal(locationAccess({ foreground: 'granted' }), 'ok');
  assert.equal(locationAccess({ foreground: 'granted', servicesEnabled: true }), 'ok');
  assert.equal(locationAccess({ foreground: 'undetermined' }), 'foreground-denied');
});

test('the "why" screen shows before the first prompt only', () => {
  assert.equal(needsWhyScreen({ status: 'undetermined', canAskAgain: true }, false), true);
  assert.equal(needsWhyScreen({ status: 'undetermined', canAskAgain: true }, true), false);
  assert.equal(needsWhyScreen({ status: 'granted', canAskAgain: true }, false), false);
});

test('Android will not prompt any more: go straight to the settings screen', () => {
  assert.equal(needsWhyScreen({ status: 'denied', canAskAgain: false }, false), false);
});

test('each problem has a screen with the right settings page', () => {
  assert.equal(issueScreen('foreground-denied').settings, 'app');
  assert.equal(issueScreen('background-denied').settings, 'app');
  assert.equal(issueScreen('gps-off').settings, 'gps');
  for (const issue of ['foreground-denied', 'background-denied', 'gps-off'] as const) {
    const screen = issueScreen(issue);
    assert.ok(screen.title.length > 0 && screen.body.length > 0);
  }
});
