// Tests for services/requestFailure.ts (was it the network or the server?).
// Run with: node --experimental-strip-types --test tests/requestFailure.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ServerAnswerError, failureKind } from '../services/requestFailure.ts';

test('an answer from the server (any error status) is a server failure', () => {
  assert.equal(failureKind(new ServerAnswerError('HTTP 503')), 'server');
});

test('no answer at all is a network failure', () => {
  assert.equal(failureKind(new TypeError('Network request failed')), 'network');
  assert.equal(failureKind(new Error('Request timed out after 20 s.')), 'network');
});

test('anything that is not a server answer counts as network', () => {
  assert.equal(failureKind('boom'), 'network');
  assert.equal(failureKind(undefined), 'network');
});
