
require('dotenv').config({ quiet: true });

module.exports = ({ config }) => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

  // The key is only needed to build the native app. `eas update` (and the
  // GitHub Action) only reads this config and cannot see EAS "sensitive"
  // variables, so stop only when EAS is building; otherwise warn and go on.
  if (!googleMapsApiKey) {
    if (process.env.EAS_BUILD === 'true') {
      throw new Error(
        'GOOGLE_MAPS_API_KEY is missing from the EAS environment.'
      );
    }
    console.warn(
      'GOOGLE_MAPS_API_KEY is not set (check mobile/.env for a local build). Continuing without it.'
    );
  }

  const isDevelopment =
  process.env.APP_VARIANT === 'development' ||
  process.env.EAS_BUILD_PROFILE === 'development';

  return {
    ...config,

    // Different name for the Development APK.
    name: isDevelopment ? 'ILAQA DEV' : config.name,

    // Different package ID prevents replacing the Preview APK.
    android: {
      ...config.android,
      package: isDevelopment
        ? 'com.ilaqa.app.localtest'
        : 'com.ilaqa.app',
    },

    // Keep Google Maps working.
    plugins: [
      ...(config.plugins || []),

      [
        'react-native-maps',
        googleMapsApiKey
          ? { androidGoogleMapsApiKey: googleMapsApiKey }
          : {},
      ],
    ],
  };
};
