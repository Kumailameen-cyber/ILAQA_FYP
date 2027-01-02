// Tests for services/sessionEnded.ts (the one message when the session ends).
// Run with: node --experimental-strip-types --test tests/sessionEnded.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRefusalCode, sessionEndedNotice } from '../services/sessionEnded.ts';

test('SESSION_REPLACED: says another phone logged in, offers reset password', () => {
  const notice = sessionEndedNotice('SESSION_REPLACED');
  assert.equal(notice.replaced, true);
  assert.equal(notice.title, 'Logged in on another phone');
  assert.equal(
    notice.message,
    "Your account was just used to log in on another phone, so this phone was signed out. If this wasn't you, reset your password."
  );
});

test('no code, another code or an empty code: never guess the reason', () => {
  for (const code of [undefined, null, '', 'SOMETHING_ELSE', 'session_replaced']) {
    const notice = sessionEndedNotice(code);
    assert.equal(notice.replaced, false);
    assert.equal(notice.title, 'Session ended');
    assert.equal(notice.message, 'Please log in again.');
  }
});

test('the code is read from the 401 body only when it is a string', () => {
  assert.equal(readRefusalCode({ message: 'x', code: 'SESSION_REPLACED' }), 'SESSION_REPLACED');
  assert.equal(readRefusalCode({ message: 'x' }), undefined);
  assert.equal(readRefusalCode({ code: 5 }), undefined);
  assert.equal(readRefusalCode(null), undefined);
  assert.equal(readRefusalCode('text'), undefined);
});
