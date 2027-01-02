// HTTP helpers for the auth and profile screens: JSON POSTs to the public
// auth endpoints, signed-in requests, and reading error messages.

import { API_URL } from '../config/api';
import { authorizedFetch } from './authRequest';
import { RequestFailure } from './requestFailure';

export { TOO_MANY_REQUESTS_MESSAGE } from './errorText';

// POSTs a JSON body. `data` is the parsed reply, or null if it has no JSON.
export async function postJson(path: string, body: unknown) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  return { response, data };
}

// Sends a request with the saved access token. An expired token is renewed
// once silently (see authRequest.ts).
export function authFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  return authorizedFetch(path, init);
}

// A failed response as an error that keeps its status and the server's own
// text. services/errorText.ts turns it into the words the runner reads.
export async function responseFailure(response: Response): Promise<RequestFailure> {
  const data = await response.json().catch(() => null);
  const message = typeof data?.message === 'string' ? data.message : null;
  return new RequestFailure(response.status, message);
}
