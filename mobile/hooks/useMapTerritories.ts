// Map territories: loads every runner's active land from the backend and
// keeps it fresh, so other players' claims appear on the map. The last good
// list is kept on the phone (display only) and shown when the server cannot
// be reached; `loaded` stays false for that saved list, so it is never used
// for claiming land or "land won".

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ConfirmedTerritory } from '../services/runStorage';
import { fetchSavedTerritories } from '../services/runSync';
import { displayTicket, loadDisplay, saveDisplay } from '../services/displayStore';
import { refreshLabel } from '../services/displayCache';
import { FailureKind, failureKind } from '../services/requestFailure';

const REFRESH_INTERVAL_MS = 10000;

export function useMapTerritories(runnerId: string) {
  const [savedTerritories, setSavedTerritories] =
    useState<ConfirmedTerritory[]>([]);
  // False until the first successful load for this runner, so callers can
  // tell "no land yet" apart from "not loaded yet".
  const [loaded, setLoaded] = useState(false);
  // The list on screen came from the phone, not from the server.
  const [fromSaved, setFromSaved] = useState(false);
  // How the latest refresh failed ('none' = it worked).
  const [failure, setFailure] = useState<'none' | FailureKind>('none');

  // Points at the current effect's loader (a no-op after unmount).
  const refreshRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let mounted = true;
    let fetching = false;
    setLoaded(false);
    setFromSaved(false);
    setFailure('none');
    let freshLoaded = false;
    let lastSavedJson = '';

    // Until the server answers, show the list saved on the phone.
    loadDisplay('territories', runnerId).then((saved) => {
      if (mounted && !freshLoaded && Array.isArray(saved)) {
        setSavedTerritories(saved as ConfirmedTerritory[]);
        setFromSaved(true);
      }
    });

    const loadSavedTerritories = async () => {
      if (fetching) return;
      fetching = true;
      // Remembered now: a sign-out before the answer arrives cancels the save.
      const ticket = displayTicket(runnerId);

      try {
        const territories = await fetchSavedTerritories();

        if (mounted) {
          freshLoaded = true;
          setSavedTerritories(territories);
          setLoaded(true);
          setFromSaved(false);
          setFailure('none');
          // Saved only when it changed, not every 10 s.
          const json = JSON.stringify(territories);
          if (json !== lastSavedJson) {
            lastSavedJson = json;
            void saveDisplay('territories', territories, ticket);
          }
        }
      } catch (error) {
        console.log('Territory refresh failed:', error);
        if (mounted) setFailure(failureKind(error));
      } finally {
        fetching = false;
      }
    };

    refreshRef.current = loadSavedTerritories;
    void loadSavedTerritories();

    // Check every 10 s, and at once when the app comes back to the screen
    // (timers do not run while it is in the background).
    const interval = setInterval(() => {
      void loadSavedTerritories();
    }, REFRESH_INTERVAL_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadSavedTerritories();
    });

    return () => {
      mounted = false;
      clearInterval(interval);
      appState.remove();
      refreshRef.current = async () => {};
    };
  }, [runnerId]);

  // Reload now, e.g. after a sync claimed new land. Stable between renders.
  // The promise resolves once the new list is in place.
  const refreshTerritories = useCallback(() => refreshRef.current(), []);

  // Is there a land figure to show (from the server or from the phone)?
  const hasKnownLand = loaded || fromSaved;
  // "Offline - showing last saved data" or the server-error wording; null
  // when there is nothing to say.
  const refreshNotice = refreshLabel(failure, hasKnownLand);

  return { savedTerritories, loaded, hasKnownLand, refreshNotice, refreshTerritories };
}
