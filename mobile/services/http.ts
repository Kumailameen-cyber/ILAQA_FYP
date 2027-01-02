// Network requests with a time limit. React Native's fetch has no timeout:
// one request that never answers (e.g. while the phone switches between
// Wi-Fi and mobile data) kept the map refresh and the GPS upload loop
// waiting forever, until the app was reopened.

import { NetworkError } from './requestFailure';

const REQUEST_TIMEOUT_MS = 20000;

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new NetworkError(`Request timed out after ${timeoutMs / 1000} s.`));
    }, timeoutMs);
  });
  try {
    // Also stop waiting if the request ignores the abort signal.
    return await Promise.race([
      fetch(url, { ...init, signal: controller.signal }),
      timeout,
    ]);
  } catch (error) {
    // Any failure before an answer came (offline, timeout, no route).
    throw error instanceof NetworkError
      ? error
      : new NetworkError(error instanceof Error ? error.message : 'Network failed.');
  } finally {
    clearTimeout(timer);
  }
}
