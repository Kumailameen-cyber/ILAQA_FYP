// Tests for services/runStats.ts (numbers on the Home run panel).
// Run with: node --experimental-strip-types --test tests/runStats.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatClock,
  formatPace,
  formatLandArea,
  summarizeOwnLand,
} from '../services/runStats.ts';

test('the clock always shows hours, minutes and seconds', () => {
  assert.equal(formatClock(0), '00:00:00');
  assert.equal(formatClock(59), '00:00:59');
  assert.equal(formatClock(1458), '00:24:18');
  assert.equal(formatClock(3725), '01:02:05');
});

test('a bad clock value shows zeros', () => {
  assert.equal(formatClock(NaN), '00:00:00');
  assert.equal(formatClock(-5), '00:00:00');
});

test('pace is minutes:seconds per km', () => {
  // 3420 m in 24:18 (1458 s) = 7:06 /km
  assert.equal(formatPace(3420, 1458), '7:06');
  // 1000 m in 300 s = 5:00 /km
  assert.equal(formatPace(1000, 300), '5:00');
});

test('pace shows dashes until there is enough distance (under 50 m)', () => {
  assert.equal(formatPace(0, 120), '--:--');
  assert.equal(formatPace(49, 120), '--:--');
  assert.equal(formatPace(50, 20), '6:40');
});

test('pace shows dashes for bad values', () => {
  assert.equal(formatPace(NaN, 100), '--:--');
  assert.equal(formatPace(1000, 0), '--:--');
  assert.equal(formatPace(1000, -3), '--:--');
});

test('pace never rolls over to 60 seconds', () => {
  // 1000 m in 359.7 s would round to 6:00, not 5:60
  assert.equal(formatPace(1000, 359.7), '6:00');
});

test('land area has thousands commas and no decimals', () => {
  assert.equal(formatLandArea(0), '0');
  assert.equal(formatLandArea(48320.4), '48,320');
  assert.equal(formatLandArea(999.6), '1,000');
});

test('a bad land area shows zero', () => {
  assert.equal(formatLandArea(NaN), '0');
  assert.equal(formatLandArea(-10), '0');
});

test('your land counts only your own territories', () => {
  const result = summarizeOwnLand([
    { isMine: true, areaSquareMeters: 100.5 },
    { isMine: false, areaSquareMeters: 9999 },
    { isMine: true, areaSquareMeters: 200 },
    { areaSquareMeters: 50 },
  ]);
  assert.deepEqual(result, { areaSquareMeters: 300.5, count: 2 });
});

test('no territories gives zero land', () => {
  assert.deepEqual(summarizeOwnLand([]), { areaSquareMeters: 0, count: 0 });
});

test('a territory with a bad area still counts but adds no land', () => {
  const result = summarizeOwnLand([
    { isMine: true, areaSquareMeters: NaN },
    { isMine: true, areaSquareMeters: 40 },
  ]);
  assert.deepEqual(result, { areaSquareMeters: 40, count: 2 });
});
