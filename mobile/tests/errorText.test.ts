// Tests for services/errorText.ts (what the runner reads when a request fails).
// Run with: node --experimental-strip-types --test tests/errorText.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_CONNECTION_MESSAGE,
  SERVER_PROBLEM_MESSAGE,
  TOO_MANY_REQUESTS_MESSAGE,
  failureMessage,
  failureText,
  inlineFailureText,
} from '../services/errorText.ts';
import {
  NetworkError,
  RequestFailure,
  ServerAnswerError,
  SignedOutError,
} from '../services/requestFailure.ts';

test('no answer or timeout: no connection, never "server problem"', () => {
  assert.equal(
    failureMessage(null, null, 'Could not upload.'),
    'No connection. Check your internet and try again.'
  );
  assert.equal(failureMessage(null, null, 'x'), NO_CONNECTION_MESSAGE);
});

test('a 5xx is the server\'s problem, not the connection, and its text is not shown', () => {
  assert.equal(
    failureMessage(503, 'An unexpected error occurred.', 'x'),
    'The server has a problem. Try again in a moment.'
  );
  assert.equal(failureMessage(500, null, 'x'), SERVER_PROBLEM_MESSAGE);
});

test('a useful server text (wrong password, picture too large) still shows', () => {
  assert.equal(failureMessage(401, 'Invalid email or password.', 'x'), 'Invalid email or password.');
  assert.equal(failureMessage(400, 'Image must be 2 MB or smaller.', 'x'), 'Image must be 2 MB or smaller.');
});

test('a 4xx without a server text uses the fallback for what failed', () => {
  assert.equal(failureMessage(404, null, "Couldn't load your profile."), "Couldn't load your profile.");
  assert.equal(failureMessage(400, '   ', 'Fallback.'), 'Fallback.');
});

test('429 says to wait, whatever the server wrote', () => {
  assert.equal(failureMessage(429, 'Slow down', 'x'), TOO_MANY_REQUESTS_MESSAGE);
});

test('failureText reads the error type', () => {
  assert.equal(failureText(new NetworkError('timeout'), 'x'), NO_CONNECTION_MESSAGE);
  assert.equal(failureText(new ServerAnswerError('HTTP 503'), 'x'), SERVER_PROBLEM_MESSAGE);
  assert.equal(failureText(new RequestFailure(500, null), 'x'), SERVER_PROBLEM_MESSAGE);
  assert.equal(failureText(new RequestFailure(400, 'Too large.'), 'x'), 'Too large.');
});

test('signed out: nothing is shown (the app is already on the Welcome screen)', () => {
  assert.equal(failureText(new SignedOutError(), 'x'), null);
});

test('an unknown error never leaks technical text: the fallback is used', () => {
  assert.equal(failureText(new Error('JSON Parse error: Unexpected token'), 'Could not save.'), 'Could not save.');
  assert.equal(failureText('weird', 'Could not save.'), 'Could not save.');
});

test('an inline box says what failed, then why or what to do', () => {
  assert.equal(
    inlineFailureText(new NetworkError('x'), "Couldn't load rankings."),
    "Couldn't load rankings. No connection. Check your internet and try again."
  );
  assert.equal(
    inlineFailureText(new RequestFailure(503, null), "Couldn't load rankings."),
    "Couldn't load rankings. The server has a problem. Try again in a moment."
  );
  assert.equal(
    inlineFailureText(new RequestFailure(404, null), "Couldn't load rankings."),
    "Couldn't load rankings. Try again."
  );
});

test('an inline box shows nothing when the session ended', () => {
  assert.equal(inlineFailureText(new SignedOutError(), "Couldn't load rankings."), null);
});
