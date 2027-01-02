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
import { ServerAnswerError } from './requestFailure';

type RefreshResult = { accessToken: string } | { failed: RefreshOutcome };

let refreshInFlight: Promise<RefreshResult> | null = null;
let onSignedOut: (() => void) | null = null;
// True while the runner is signing out or deleting the account on purpose.
let userSigningOut = false;

// App.tsx registers what happens when the session ended without the runner
// asking for it (pass null to remove it).
export function setSignedOutListener(listener: (() => void) | null): void {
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
        return { failed: { ok: false, status: response.status } };
      }
      const data = await response.json().catch(() => null);
      if (!data?.accessToken || !data?.refreshToken) {
        return { failed: { ok: false, status: null } };
      }
      await saveTokens(data.accessToken, data.refreshToken);
      return { accessToken: data.accessToken as string };
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

// Tokens are cleared here only when the server refused the refresh.
async function endSession(): Promise<void> {
  await clearTokens();
  if (!userSigningOut) onSignedOut?.();
}

export async function authorizedFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  let token = await SecureStore.getItemAsync('accessToken');
  if (!token) {
    const renewed = await renewAccessToken();
    if ('failed' in renewed) throw await failureError(renewed.failed);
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
  if ('failed' in renewed) throw await failureError(renewed.failed);
  // Second and last try: a second 401 is returned as it is.
  return send(renewed.accessToken);
}

// The request cannot continue without a new token: the error to throw.
async function failureError(outcome: RefreshOutcome): Promise<Error> {
  const decision = afterRefresh(outcome);
  if (decision === 'sign-out') {
    await endSession();
    return new Error('You were signed out. Please log in again.');
  }
  if (decision === 'no-session') return new Error('Please log in again.');
  // The server answered (429, 5xx) or nothing came back (offline, timeout).
  if (!outcome.ok && outcome.status !== null) {
    return new ServerAnswerError('The server could not refresh the session. Please try again.');
  }
  return new Error('Could not reach the server. Please try again.');
}
