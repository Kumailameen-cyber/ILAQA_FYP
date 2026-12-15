// My profile picture URL for the map badge, from the same call the Profile
// screen uses (GET /api/runner/me). Null until loaded, or if I have none.
// The picture is prefetched first, so it is already cached when the map
// marker draws it (a marker is drawn once, an image that is still loading
// would show blank).

import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { authFetch } from '../services/api';

export function useMyPicture(runnerId: string): string | null {
  const [pictureUrl, setPictureUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const response = await authFetch('/api/runner/me');
        if (!response.ok) {
          console.log('ILAQA my picture: HTTP', response.status);
          return;
        }
        const data = await response.json();
        console.log('ILAQA my picture:', data.profilePictureUrl ?? null, 'HTTP', response.status);
        const url: string | null = data.profilePictureUrl ?? null;
        if (url) {
          // A failed prefetch is only logged: the badge then reports its own
          // load error and keeps showing the initials.
          await Image.prefetch(url).catch((error) =>
            console.log('ILAQA my picture prefetch failed:', error)
          );
        }
        if (mounted) setPictureUrl(url);
      } catch (error) {
        // The badge falls back to initials.
        console.log('Profile picture load failed:', error);
      }
    };

    void load();
    return () => {
      mounted = false;
    };
  }, [runnerId]);

  return pictureUrl;
}
