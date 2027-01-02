// Tests for services/photoUpload.ts (which picture types the upload accepts).
// Run with: node --experimental-strip-types --test tests/photoUpload.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { declaredPhotoType } from '../services/photoUpload.ts';

test('JPEG, PNG and WebP are accepted', () => {
  assert.equal(declaredPhotoType('image/jpeg'), 'image/jpeg');
  assert.equal(declaredPhotoType('image/png'), 'image/png');
  assert.equal(declaredPhotoType('image/webp'), 'image/webp');
});

test('upper case and image/jpg are accepted', () => {
  assert.equal(declaredPhotoType('IMAGE/PNG'), 'image/png');
  assert.equal(declaredPhotoType('image/jpg'), 'image/jpeg');
});

test('HEIC, GIF, empty and unknown types are not accepted', () => {
  assert.equal(declaredPhotoType('image/heic'), null);
  assert.equal(declaredPhotoType('image/heif'), null);
  assert.equal(declaredPhotoType('image/gif'), null);
  assert.equal(declaredPhotoType(''), null);
  assert.equal(declaredPhotoType('application/pdf'), null);
});
