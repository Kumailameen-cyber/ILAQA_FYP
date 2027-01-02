// Was a failed request a network problem or an answer from the server? Used
// for the offline label (tests/requestFailure.test.ts). No imports, so it can
// be tested on its own.

// Thrown when the server answered but with an error (status >= 400, or an
// unusable body). Everything else that fails (no connection, timeout, no
// route) is a network failure.
export class ServerAnswerError extends Error {}

export type FailureKind = 'network' | 'server';

export function failureKind(error: unknown): FailureKind {
  return error instanceof ServerAnswerError ? 'server' : 'network';
}
