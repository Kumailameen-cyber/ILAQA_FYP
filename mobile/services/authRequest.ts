// One path for every signed-in request: send with the access token; on a 401
// try ONE silent refresh and retry once. If the server refuses the refresh
// (session revoked, replaced by another phone, or expired) the tokens are
// cleared and the app is told once, so it can go back to Welcome.
// GPS points waiting in SQLite are not touched by any of this.

import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config/api';
import { fetchWithTimeout } from './http';
import { clearTokens, saveTokens } from './tokens';
import { afterRefresh, afterResponse, RefreshOutcome } from './authDecision';
import { NetworkError, ServerAnswerError, SignedOutError } from './requestFailure';
import { readRefusalCode } from './sessionEnded';

type RefreshResult = { accessToken: string } | { failed: RefreshOutcome };

let refreshInFlight: Promise<RefreshResult> | null = null;
let onSignedOut: ((code?: string) => void) | null = null;
// True while the runner is signing out or deleting the account on purpose.
let userSigningOut = false;

// App.tsx registers what happens when the session ended without the runner
// asking for it (pass null to remove it). It gets the server's reason code,
// if the server sent one (for example SESSION_REPLACED).
export function setSignedOutListener(listener: ((code?: string) => void) | null): void {
  onSignedOut = listener;
}

// Call with true when the runner starts Sign out / Delete account (false if
// it fails and the runner stays signed in): no "signed out" message then.
export function setUserSigningOut(value: boolean): void {
  userSigningOut = value;
}

// One refresh at a time: requests that fail together share the same result.
function renewAccessToken(): Promise<RefreshResult> {
  if (!refreshInFlight) {
    refreshInFlight = (async (): Promise<RefreshResult> => {
      const result = await attemptRefresh();
      // Signed out here, once, however many requests were waiting: so the
      // runner sees one message only.
      if ('failed' in result && afterRefresh(result.failed) === 'sign-out') {
        const failed = result.failed;
        await endSession(failed.ok ? undefined : failed.code);
      }
      return result;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function attemptRefresh(): Promise<RefreshResult> {
  const refreshToken = await SecureStore.getItemAsync('refreshToken');
  if (!refreshToken) {
    return { failed: { ok: false, status: null, noToken: true } };
  }
  let response: Response;
  try {
    response = await fetchWithTimeout(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return { failed: { ok: false, status: null } };
  }
  if (!response.ok) {
    // The server's reason, if it sent one. Nothing is guessed without it.
    const code = readRefusalCode(await response.json().catch(() => null));
    return { failed: { ok: false, status: response.status, code } };
  }
  const data = await response.json().catch(() => null);
  if (!data?.accessToken || !data?.refreshToken) {
    return { failed: { ok: false, status: null } };
  }
  await saveTokens(data.accessToken, data.refreshToken);
  return { accessToken: data.accessToken as string };
}

// Tokens are cleared here only when the server refused the refresh.
async function endSession(code?: string): Promise<void> {
  await clearTokens();
  if (!userSigningOut) onSignedOut?.(code);
}

export async function authorizedFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  let token = await SecureStore.getItemAsync('accessToken');
  if (!token) {
    const renewed = await renewAccessToken();
    if ('failed' in renewed) throw failureError(renewed.failed);
    token = renewed.accessToken;
  }

  const send = (authToken: string) =>
    fetchWithTimeout(`${API_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${authToken}`,
        ...(init.headers as Record<string, string> | undefined),
      },
    });

  const response = await send(token);
  if (afterResponse(response.status, false) === 'done') return response;

  const renewed = await renewAccessToken();
  if ('failed' in renewed) throw failureError(renewed.failed);
  // Second and last try: a second 401 is returned as it is.
  return send(renewed.accessToken);
}

// The request cannot continue without a new token: the error to throw. The
// words shown to the runner come from services/errorText.ts.
function failureError(outcome: RefreshOutcome): Error {
  const decision = afterRefresh(outcome);
  // Signed out (the app shows one message on Welcome) or nobody signed in.
  if (decision === 'sign-out' || decision === 'no-session') return new SignedOutError();
  // The server answered (429, 5xx) or nothing came back (offline, timeout).
  if (!outcome.ok && outcome.status !== null) {
    return new ServerAnswerError(`Refresh failed (HTTP ${outcome.status})`);
  }
  return new NetworkError('Refresh could not reach the server.');
}
