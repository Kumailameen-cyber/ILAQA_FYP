// Tests for services/neighbourhoods.ts (which neighbourhood a point is in).
// Run with: node --experimental-strip-types --test tests/neighbourhoods.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEIGHBOURHOODS, distanceMeters, findNeighbourhood } from '../services/neighbourhoods.ts';

test('the centre of a neighbourhood is inside it', () => {
  const saddar = NEIGHBOURHOODS.find((area) => area.slug === 'saddar')!;
  assert.equal(findNeighbourhood(saddar.latitude, saddar.longitude)?.slug, 'saddar');
});

test('a point outside every circle has no neighbourhood', () => {
  assert.equal(findNeighbourhood(25.4, 67.5), null);
  assert.equal(findNeighbourhood(0, 0), null);
});

test('inside several circles: the nearest centre wins', () => {
  // Between Nazimabad and North Nazimabad, nearer to North Nazimabad.
  const point = findNeighbourhood(24.93, 67.04);
  assert.equal(point?.slug, 'north-nazimabad');
});

test('distance is about 111 km per degree of latitude', () => {
  const metres = distanceMeters(24, 67, 25, 67);
  assert.ok(metres > 110000 && metres < 112000);
});
