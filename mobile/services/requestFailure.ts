// What kind of failure was it? Used for the offline label
// (tests/requestFailure.test.ts) and for the text the runner reads
// (services/errorText.ts). No imports, so it can be tested on its own.

// Thrown when the server answered but with an error (status >= 400, or an
// unusable body). Everything else that fails (no connection, timeout, no
// route) is a network failure.
export class ServerAnswerError extends Error {}

// Thrown by fetchWithTimeout when no answer came at all (offline, timeout).
export class NetworkError extends Error {}

// A response that was not ok: its status and the server's own text, if any.
export class RequestFailure extends Error {
  status: number;
  serverMessage: string | null;
  constructor(status: number, serverMessage: string | null) {
    super(serverMessage ?? `HTTP ${status}`);
    this.status = status;
    this.serverMessage = serverMessage;
  }
}

// The session ended and the app is already going back to the Welcome screen,
// which shows the one message. Screens show nothing for this error.
export class SignedOutError extends Error {}

export type FailureKind = 'network' | 'server';

export function failureKind(error: unknown): FailureKind {
  return error instanceof ServerAnswerError ? 'server' : 'network';
}
