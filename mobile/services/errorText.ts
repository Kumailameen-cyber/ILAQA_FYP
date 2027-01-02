// The words the runner reads when a request fails. One rule everywhere:
// no answer or timeout = connection; 5xx = the server's problem; a useful
// server text (wrong password, picture too large) is shown as it is.
// Tests: tests/errorText.test.ts.

import {
  NetworkError,
  RequestFailure,
  ServerAnswerError,
  SignedOutError,
} from './requestFailure.ts';

export const NO_CONNECTION_MESSAGE = 'No connection. Check your internet and try again.';
export const SERVER_PROBLEM_MESSAGE = 'The server has a problem. Try again in a moment.';
export const TOO_MANY_REQUESTS_MESSAGE =
  'Too many requests. Please wait a minute before trying again.';

// status is null when no answer came. fallback says what failed and what to
// do; it is used when the server gave no text of its own.
export function failureMessage(
  status: number | null,
  serverMessage: string | null | undefined,
  fallback: string
): string {
  if (status === null) return NO_CONNECTION_MESSAGE;
  if (status === 429) return TOO_MANY_REQUESTS_MESSAGE;
  if (status >= 500) return SERVER_PROBLEM_MESSAGE;
  const text = serverMessage?.trim();
  return text ? text : fallback;
}

// The text for a caught error, or null when nothing should be shown (the
// session ended and the Welcome screen already says so). Unknown errors never
// show their own (technical) text.
export function failureText(error: unknown, fallback: string): string | null {
  if (error instanceof SignedOutError) return null;
  if (error instanceof RequestFailure) {
    return failureMessage(error.status, error.serverMessage, fallback);
  }
  if (error instanceof ServerAnswerError) return SERVER_PROBLEM_MESSAGE;
  if (error instanceof NetworkError) return NO_CONNECTION_MESSAGE;
  return fallback;
}

// For an error box inside a screen (it has no title): what failed, then why
// or what to do. null when the session ended.
export function inlineFailureText(error: unknown, whatFailed: string): string | null {
  const cause = failureText(error, 'Try again.');
  return cause === null ? null : `${whatFailed} ${cause}`;
}
