// The saved login tokens (SecureStore). Kept apart from session.ts so the
// shared request code can use them without an import cycle.

import * as SecureStore from 'expo-secure-store';
import { clearDisplayCache } from './displayStore';

export async function saveTokens(
  accessToken: string,
  refreshToken: string
): Promise<void> {
  await SecureStore.setItemAsync('accessToken', accessToken);
  await SecureStore.setItemAsync('refreshToken', refreshToken);
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync('accessToken');
  await SecureStore.deleteItemAsync('refreshToken');
  // The saved runner (see session.ts) goes with the session.
  await SecureStore.deleteItemAsync('runner');
  // The display-only data on the phone goes too. It never fails: a broken
  // cache must not block a sign-out.
  await clearDisplayCache();
}
