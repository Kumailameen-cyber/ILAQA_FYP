// Tests for services/otp.ts (cleaning a typed or pasted verification code).
// Run with: node --experimental-strip-types --test tests/otp.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanOtpCode } from '../services/otp.ts';

test('plain digits are kept', () => {
  assert.equal(cleanOtpCode('123456'), '123456');
  assert.equal(cleanOtpCode('12'), '12');
});

test('spaces and dashes in a paste are removed', () => {
  assert.equal(cleanOtpCode('123 456'), '123456');
  assert.equal(cleanOtpCode('123-456'), '123456');
  assert.equal(cleanOtpCode(' 1 2 3 - 4 5 6 '), '123456');
});

test('only the first six digits are kept', () => {
  assert.equal(cleanOtpCode('1234567890'), '123456');
});

test('letters are dropped', () => {
  assert.equal(cleanOtpCode('Code: 482 913'), '482913');
  assert.equal(cleanOtpCode('abc'), '');
});
