// "Show once" flags kept in SecureStore (already used for the login tokens),
// so they survive a restart and a logout. Used by the welcome slides, the
// background-location explainer and the "why we need location" screen (marked
// seen after CONTINUE only, never after NOT NOW). If the store cannot be read,
// the screen is treated as not seen yet; if it cannot be written, it simply
// shows again.

import * as SecureStore from 'expo-secure-store';

export type FirstRunFlag = 'welcomeSeen' | 'backgroundExplainerSeen' | 'locationExplainerSeen';

export async function hasSeen(flag: FirstRunFlag): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(flag)) === '1';
  } catch {
    return false;
  }
}

export async function markSeen(flag: FirstRunFlag): Promise<void> {
  try {
    await SecureStore.setItemAsync(flag, '1');
  } catch (error) {
    console.log('Could not save first-run flag:', error);
  }
}
