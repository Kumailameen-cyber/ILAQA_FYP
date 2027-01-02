// My profile picture URL for the map badge, from the same call the Profile
// screen uses (GET /api/runner/me). Null until loaded, or if I have none.
// The picture is prefetched first, so it is already cached when the map
// marker draws it (a marker is drawn once, an image that is still loading
// would show blank).

import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { authFetch } from '../services/api';
import { loadSavedRunner, saveRunnerPicture } from '../services/session';

export function useMyPicture(runnerId: string): string | null {
  const [pictureUrl, setPictureUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    // Prefetch first (see above); a failed prefetch is only logged: the badge
    // then reports its own load error and keeps showing the initials.
    const show = async (url: string | null) => {
      if (url) {
        await Image.prefetch(url).catch((error) =>
          console.log('ILAQA my picture prefetch failed:', error)
        );
      }
      if (mounted) setPictureUrl(url);
    };

    const load = async () => {
      try {
        const response = await authFetch('/api/runner/me');
        if (!response.ok) {
          console.log('ILAQA my picture: HTTP', response.status);
          return;
        }
        const data = await response.json();
        const url: string | null = data.profilePictureUrl ?? null;
        console.log('ILAQA my picture:', url, 'HTTP', response.status);
        await saveRunnerPicture(runnerId, url);
        await show(url);
      } catch (error) {
        // No network: use the photo link saved on the phone, if any.
        console.log('Profile picture load failed:', error);
        const saved = await loadSavedRunner();
        if (saved?.id === runnerId && saved.pictureUrl) {
          await show(saved.pictureUrl);
        }
      }
    };

    void load();
    return () => {
      mounted = false;
    };
  }, [runnerId]);

  return pictureUrl;
}
