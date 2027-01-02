// Opens the phone's Settings for a location problem (built into React Native,
// no extra package): the app's permission page, or Android's Location switch
// when GPS is off. Falls back to the app's page if the switch page cannot open.

import { Linking, Platform } from 'react-native';

export async function openLocationSettings(page: 'app' | 'gps'): Promise<void> {
  try {
    if (page === 'gps' && Platform.OS === 'android') {
      await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      return;
    }
  } catch (error) {
    console.log('Could not open the Location switch:', error);
  }
  try {
    await Linking.openSettings();
  } catch (error) {
    console.log('Could not open Settings:', error);
  }
}
