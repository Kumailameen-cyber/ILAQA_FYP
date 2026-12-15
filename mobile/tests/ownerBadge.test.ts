// Tests for services/ownerBadge.ts (initials, anonymous names, stable colour).
// Run with: node --experimental-strip-types --test tests/ownerBadge.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialsOf, isAnonymousName, pickColor } from '../services/ownerBadge.ts';

test('initials are the first letter of the first two words', () => {
  assert.equal(initialsOf('ABDUL REHMAN'), 'AR');
  assert.equal(initialsOf('kumail'), 'K');
  assert.equal(initialsOf('  muneeb   ahmed  khan '), 'MA');
  assert.equal(initialsOf(''), '');
});

test('missing name and "Anonymous profile" are anonymous', () => {
  assert.equal(isAnonymousName(undefined), true);
  assert.equal(isAnonymousName(null), true);
  assert.equal(isAnonymousName('Anonymous profile'), true);
  assert.equal(isAnonymousName('Kumail'), false);
});

test('the same colorHex always gets the same palette colour', () => {
  const palette = ['a', 'b', 'c', 'd', 'e'];
  const first = pickColor('#3A7BD5', 'Kumail', palette);
  assert.equal(pickColor('#3a7bd5', 'Someone else', palette), first);
  assert.ok(palette.includes(first));
});

test('without colorHex the name is used', () => {
  const palette = ['a', 'b', 'c'];
  assert.equal(pickColor(undefined, 'Zara', palette), pickColor(null, 'zara', palette));
});
