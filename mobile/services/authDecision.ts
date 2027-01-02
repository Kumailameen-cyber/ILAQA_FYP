// Decisions for signed-in requests, kept free of network and storage code so
// they can be tested on their own (tests/authDecision.test.ts).

// After a response: is a refresh needed? Only the first 401 triggers one, so
// a request is never retried more than once (no loop).
export function afterResponse(
  status: number,
  alreadyRetried: boolean
): 'done' | 'refresh-and-retry' {
  return status === 401 && !alreadyRetried ? 'refresh-and-retry' : 'done';
}

export type RefreshOutcome =
  | { ok: true }
  // status is null when no answer came (offline, timeout).
  // code is the server's reason for a refusal (for example SESSION_REPLACED).
  | { ok: false; status: number | null; noToken?: boolean; code?: string };

// After a refresh attempt:
// - retry: new token saved, send the request again.
// - sign-out: the server refused the refresh token (400/401): it was revoked,
//   replaced by a login on another phone, or simply expired.
// - keep-session: a temporary problem (offline, 429, 5xx): keep the tokens.
// - no-session: no refresh token is saved, so the runner is already signed out.
export function afterRefresh(
  outcome: RefreshOutcome
): 'retry' | 'sign-out' | 'keep-session' | 'no-session' {
  if (outcome.ok) return 'retry';
  if (outcome.noToken) return 'no-session';
  if (outcome.status === 400 || outcome.status === 401) return 'sign-out';
  return 'keep-session';
}
