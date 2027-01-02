// What the app does with the refresh answer when it opens, kept free of
// network and storage code so it can be tested on its own
// (tests/restoreDecision.test.ts). Only a real refusal (400/401) signs the
// runner out; no network must not.

export type RestoreOutcome = 'ok' | 'refused' | 'unavailable';

// status is null when no answer came (offline, timeout).
export function classifyRefresh(status: number | null): RestoreOutcome {
  if (status === null) return 'unavailable';
  if (status >= 200 && status < 300) return 'ok';
  if (status === 400 || status === 401) return 'refused';
  return 'unavailable'; // 429, 5xx, anything else: keep the session
}

// - signed-in: a new token was saved.
// - sign-out: the server refused the saved session.
// - continue-offline: server not reachable, use the saved runner.
// - welcome-keep-tokens: not reachable and no saved runner yet (first start
//   after an update): show Welcome but keep the tokens.
export function afterRestore(
  outcome: RestoreOutcome,
  hasSavedRunner: boolean
): 'signed-in' | 'sign-out' | 'continue-offline' | 'welcome-keep-tokens' {
  if (outcome === 'ok') return 'signed-in';
  if (outcome === 'refused') return 'sign-out';
  return hasSavedRunner ? 'continue-offline' : 'welcome-keep-tokens';
}

// While the app runs on the saved session, it checks with the server until
// the server answers (see App.tsx).
export function afterVerify(serverAnswered: boolean): 'done' | 'retry-later' {
  return serverAnswered ? 'done' : 'retry-later';
}
