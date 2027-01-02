// Login session: the saved tokens, restoring the session when the app
// opens, and logging out on the server.

import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config/api';
import { authFetch, postJson } from './api';
import { fetchWithTimeout } from './http';
import { afterRestore, classifyRefresh } from './restoreDecision';
import { clearTokens, saveTokens } from './tokens';
import { NetworkError, RequestFailure } from './requestFailure';

export { clearTokens, saveTokens };

// A bad network must not hold the loading screen.
const RESTORE_TIMEOUT_MS = 8000;

export type Runner = {
  id: string;
  username: string;
  displayName: string;
  // undefined = not known (for example right after login).
  pictureUrl?: string | null;
};

// What the app needs to show the runner when it opens without network:
// id, name and photo link. Nothing else is saved.
type SavedRunner = { id: string; displayName: string; pictureUrl: string | null };

export async function loadSavedRunner(): Promise<Runner | null> {
  try {
    const raw = await SecureStore.getItemAsync('runner');
    if (!raw) return null;
    const saved: SavedRunner = JSON.parse(raw);
    if (!saved.id) return null;
    return {
      id: saved.id,
      username: '',
      displayName: saved.displayName || 'Runner',
      pictureUrl: saved.pictureUrl ?? null,
    };
  } catch {
    return null;
  }
}

// An unknown photo link keeps the saved one (same runner only).
export async function saveRunner(runner: Runner): Promise<void> {
  const saved = await loadSavedRunner();
  const pictureUrl =
    runner.pictureUrl !== undefined
      ? runner.pictureUrl
      : saved?.id === runner.id
        ? (saved.pictureUrl ?? null)
        : null;
  const data: SavedRunner = {
    id: runner.id,
    displayName: runner.displayName,
    pictureUrl,
  };
  await SecureStore.setItemAsync('runner', JSON.stringify(data));
}

// Keeps the photo link on the phone current (same runner only).
export async function saveRunnerPicture(
  runnerId: string,
  pictureUrl: string | null
): Promise<void> {
  const saved = await loadSavedRunner();
  if (saved?.id !== runnerId || saved.pictureUrl === pictureUrl) return;
  await saveRunner({ ...saved, pictureUrl });
}

export type RestoreResult = {
  runner: Runner | null;
  // True when the runner comes from the phone because the server could not
  // be reached: the app keeps checking until it can (see App.tsx).
  offline: boolean;
};

// Restores the session when the app opens. Only a real refusal (400/401)
// clears the tokens. No network, a timeout, 429 or 5xx keeps the saved
// session and continues with the saved runner.
export async function restoreSession(): Promise<RestoreResult> {
  const refreshToken = await SecureStore.getItemAsync('refreshToken');
  if (!refreshToken) return { runner: null, offline: false };

  const saved = await loadSavedRunner();

  // A saved token alone does not prove the session is valid: check it.
  const requestRefresh = async () => {
    try {
      const response = await fetchWithTimeout(
        `${API_URL}/api/auth/refresh`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        },
        RESTORE_TIMEOUT_MS
      );
      const data = await response.json().catch(() => null);
      return { status: response.status as number | null, data };
    } catch {
      return { status: null as number | null, data: null };
    }
  };

  let { status, data } = await requestRefresh();

  // Busy server: one more try. No answer at all is not retried here: the
  // app continues offline at once.
  if (status === 429 || (status !== null && status >= 500)) {
    console.log('Temporary refresh failure. Retrying once...');
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5000);
    });
    ({ status, data } = await requestRefresh());
  }

  const offlineResult: RestoreResult = { runner: saved, offline: true };
  // A 200 without tokens is treated like a server that is not usable now.
  let outcome = classifyRefresh(status);
  if (outcome === 'ok' && !(data?.accessToken && data?.refreshToken)) {
    outcome = 'unavailable';
  }
  const decision = afterRestore(outcome, saved !== null);

  if (decision === 'sign-out') {
    await clearTokens();
    return { runner: null, offline: false };
  }
  if (decision === 'welcome-keep-tokens') {
    console.log('Server not reachable and no saved runner. Tokens kept.');
    return { runner: null, offline: false };
  }
  if (decision === 'continue-offline') return offlineResult;

  await saveTokens(data.accessToken, data.refreshToken);

  // Fetch the current runner's profile using the new access token.
  try {
    const profileResponse = await authFetch('/api/runner/me');
    if (profileResponse.ok) {
      const profile = await profileResponse.json();
      return {
        runner: {
          id: String(profile.id ?? profile.userId ?? ''),
          username: String(profile.username ?? ''),
          displayName: String(
            profile.displayName ?? profile.username ?? 'Runner'
          ),
          pictureUrl: profile.profilePictureUrl ?? null,
        },
        offline: false,
      };
    }
  } catch {
    // The profile call failed after a good refresh: use the saved runner.
  }
  return saved ? offlineResult : { runner: null, offline: false };
}

// Ends the session on the server. Throws if the server refused.
export async function logoutOnServer(): Promise<void> {
  const refreshToken = await SecureStore.getItemAsync('refreshToken');
  if (!refreshToken) return;

  let result;
  try {
    result = await postJson('/api/auth/logout', { refreshToken });
  } catch {
    throw new NetworkError('Logout could not reach the server.');
  }
  const { response, data } = result;

  // If the session is already invalid (401), local logout is safe.
  if (!response.ok && response.status !== 401) {
    throw new RequestFailure(
      response.status,
      typeof data?.message === 'string' ? data.message : null
    );
  }
}
