// Run tracking for the Home screen: GPS permission and position, the live
// route line, Start / Pause / Resume / Finish, the run timer, restoring an
// unfinished run, auto-finishing a forgotten run, and uploading recorded GPS.
//
// Only the background task saves GPS points (services/backgroundLocationTask);
// the foreground watcher here only draws the live line on the map.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { appAlert } from '../components/AppAlert';
import MapView, { LatLng } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Crypto from 'expo-crypto';
import { LocationIssue, locationAccess, needsWhyScreen } from '../services/locationAccess';
import { hasSeen, markSeen } from '../services/firstRun';

import {
  startBackgroundTracking,
  stopBackgroundTracking,
} from '../services/backgroundLocationTask';
import {
  setActiveRun,
  setRunRecording,
  clearActiveRun,
  getRunPoints,
  resumeRunRecording,
  registerRunForSync,
  markRunFinishRequested,
  getActiveRunState,
  saveRunTiming,
  ActiveRunState,
  getRunSyncRecord,
  getActiveRunId,
} from '../services/runStorage';
import { stopRunClosedByServer } from '../services/idleFinish';
import { syncRun, syncPendingRuns } from '../services/runSync';
import { calculateGpsDistance } from '../services/geo';

export type RunStatus = 'idle' | 'running' | 'paused';

const AUTO_FINISHED_MESSAGE =
  'Your run was finished automatically. Any land you closed still counts.';
const RUN_CLOSED_BY_SERVER_MESSAGE =
  'This run had no GPS for over 6 hours, so the server had already finished it. GPS recorded after that could not be added.';

// Zoom used when centering the map on the runner.
const MAP_DELTA = 0.003;

// Live route drawing limits (display only).
const LIVE_MAX_ACCURACY_METERS = 20;
const LIVE_MAX_SPEED_MPS = 8;

// Seconds -> "mm:ss" or "hh:mm:ss".
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  const pad = (value: number) => String(value).padStart(2, '0');

  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(remainingSeconds)}`
    : `${pad(minutes)}:${pad(remainingSeconds)}`;
}

// What the result screen shows when a run ends.
export type RunResult = {
  runId: string | null;
  distanceMeters: number;
  activeSeconds: number;
  // pending: Finish is being sent; synced: the server finished the run and
  // the map list is refreshed; queued: offline, Finish is sent later.
  sync: 'pending' | 'synced' | 'queued';
  // Set when the run ended by itself (not with the Finish button).
  note?: string;
};

type Options = {
  runnerId: string;
  // May return a promise that resolves when the new land is loaded.
  refreshTerritories: () => void | Promise<void>;
};

export function useRunTracking({
  runnerId,
  refreshTerritories,
}: Options) {
  const mapRef = useRef<MapView>(null);
  const gpsSubscription = useRef<Location.LocationSubscription | null>(null);

  // Live line: last drawn point and its GPS time, and the current leg.
  const lastLivePointRef = useRef<LatLng | null>(null);
  const lastLiveTimeRef = useRef(0);
  const activeSegmentRef = useRef<LatLng[]>([]);

  // Wall-clock timer: running time of earlier legs + start of this leg.
  const elapsedBeforeSegmentRef = useRef(0);
  const segmentStartedAtRef = useRef<number | null>(null);

  // Refs read inside GPS callbacks and timers, which outlive one render.
  const busyRef = useRef(false);
  const statusRef = useRef<RunStatus>('idle');
  const activeRunIdRef = useRef<string | null>(null);

  const [location, setLocation] =
    useState<Location.LocationObjectCoords | null>(null);
  const [loading, setLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  // Why the run cannot start (location refused, GPS off, background refused):
  // Home shows a screen with OPEN SETTINGS / NOT NOW while this is set.
  const [locationIssue, setLocationIssue] = useState<LocationIssue | null>(null);
  // The "why we need location" screen, shown before Android's first prompt.
  const [whyOpen, setWhyOpen] = useState(false);
  const [runStatus, setRunStatus] = useState<RunStatus>('idle');
  const [routeSegments, setRouteSegments] = useState<LatLng[][]>([]);
  const [syncMessage, setSyncMessage] = useState('');
  const [distanceMeters, setDistanceMeters] = useState(0);
  // Read by callbacks that outlive one render (a run that ended by itself).
  const distanceRef = useRef(0);
  distanceRef.current = distanceMeters;
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  // True while Start, Pause, Resume, Finish or Log Out is in progress.
  const [startingRun, setStartingRun] = useState(false);
  // True until an unfinished run in SQLite has been restored.
  const [restoringRun, setRestoringRun] = useState(true);

  const updateRunStatus = useCallback((status: RunStatus) => {
    statusRef.current = status;
    setRunStatus(status);
  }, []);

  const stopGpsWatcher = useCallback(() => {
    gpsSubscription.current?.remove();
    gpsSubscription.current = null;
  }, []);

  // Glide the camera to the runner, keeping the user's zoom and rotation.
  const followRunner = useCallback((point: LatLng) => {
    mapRef.current?.animateCamera({ center: point }, { duration: 900 });
  }, []);

  const centerMap = useCallback((latitude: number, longitude: number) => {
    mapRef.current?.animateToRegion(
      { latitude, longitude, latitudeDelta: MAP_DELTA, longitudeDelta: MAP_DELTA },
      700
    );
  }, []);

  // Adds the current leg's running time to the total and stops the leg clock.
  const closeTimerSegment = () => {
    const started = segmentStartedAtRef.current;
    if (started !== null) {
      elapsedBeforeSegmentRef.current += Date.now() - started;
    }
    segmentStartedAtRef.current = null;
  };

  // Removes a finished run from the screen.
  const clearRunFromScreen = useCallback(() => {
    activeRunIdRef.current = null;
    lastLivePointRef.current = null;
    activeSegmentRef.current = [];
    segmentStartedAtRef.current = null;
    elapsedBeforeSegmentRef.current = 0;
    setRouteSegments([]);
    setDistanceMeters(0);
    setElapsedSeconds(0);
    updateRunStatus('idle');
  }, [updateRunStatus]);

  // Updates the result screen of this run (ignored if another one is shown).
  const setResultSync = useCallback((runId: string, sync: RunResult['sync']) => {
    setRunResult((current) =>
      current && current.runId === runId ? { ...current, sync } : current
    );
  }, []);

  // Sends a finished run's Finish now (or later, if offline) and shows its land.
  const sendFinish = useCallback(
    (runId: string) => {
      void syncRun(runId)
        .then(async () => {
          // Takeovers and merges are applied at Finish.
          await refreshTerritories();
          setSyncMessage('');
          setResultSync(runId, 'synced');
        })
        .catch((error) => {
          console.log('Finish queued for retry:', error);
          setSyncMessage("Run saved on your phone. It will finish uploading when you're online.");
          setResultSync(runId, 'queued');
        });
    },
    [refreshTerritories, setResultSync]
  );

  // The run finished by itself (idle, or closed by the server).
  const showRunEndedAutomatically = useCallback(
    (runId: string, message: string) => {
      stopGpsWatcher();
      const started = segmentStartedAtRef.current;
      const activeMs =
        elapsedBeforeSegmentRef.current + (started !== null ? Date.now() - started : 0);
      setRunResult({
        runId,
        distanceMeters: distanceRef.current,
        activeSeconds: Math.floor(activeMs / 1000),
        sync: 'pending',
        note: message,
      });
      clearRunFromScreen();
      sendFinish(runId);
    },
    [stopGpsWatcher, clearRunFromScreen, sendFinish]
  );

  // The first GPS position (location is allowed and GPS is on).
  const loadFirstPosition = useCallback(async () => {
    try {
      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setLocation(currentLocation.coords);
      setLocationError('');
      centerMap(
        currentLocation.coords.latitude,
        currentLocation.coords.longitude
      );
    } catch {
      setLocationError("Can't find your position. Go outdoors and check GPS is on.");
    }
  }, [centerMap]);

  // When the screen opens: explain first if Android is about to ask for the
  // first time, then check location and GPS, then find the position. `explained`
  // is true after the runner pressed CONTINUE on the explanation.
  const openWithLocation = useCallback(
    async (explained: boolean) => {
      try {
        let permission = await Location.getForegroundPermissionsAsync();

        if (permission.status !== 'granted') {
          if (!explained && needsWhyScreen(permission, await hasSeen('locationExplainerSeen'))) {
            setWhyOpen(true);
            return;
          }
          // Android will not ask any more: only Settings can help.
          if (!permission.canAskAgain) {
            setLocationIssue('foreground-denied');
            return;
          }
          permission = await Location.requestForegroundPermissionsAsync();
        }

        const enabled =
          permission.status === 'granted' ? await Location.hasServicesEnabledAsync() : undefined;
        const issue = locationAccess({
          foreground: permission.status,
          servicesEnabled: enabled,
        });
        if (issue !== 'ok') {
          setLocationIssue(issue);
          return;
        }

        await loadFirstPosition();
      } catch {
        setLocationError("Can't find your position. Go outdoors and check GPS is on.");
      } finally {
        setLoading(false);
      }
    },
    [loadFirstPosition]
  );

  useEffect(() => {
    void openWithLocation(false);
    return () => {
      stopGpsWatcher();
    };
  }, [openWithLocation, stopGpsWatcher]);

  // CONTINUE on the explanation: remember it, then Android's prompt comes.
  const continueWhy = () => {
    setWhyOpen(false);
    void markSeen('locationExplainerSeen');
    setLoading(true);
    void openWithLocation(true);
  };

  // NOT NOW: no prompt. Pressing START later asks again.
  const notNowWhy = () => {
    setWhyOpen(false);
    setLocationError('Location is off. Tap Start to allow it.');
  };

  // Check again when the app comes back (for example from Settings). A shown
  // screen closes by itself once everything is allowed.
  const hasPosition = location !== null;
  useEffect(() => {
    if (whyOpen || (locationIssue === null && hasPosition)) return;
    const subscription = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      try {
        const foreground = await Location.getForegroundPermissionsAsync();
        const enabled = await Location.hasServicesEnabledAsync();
        const background =
          locationIssue === 'background-denied'
            ? (await Location.getBackgroundPermissionsAsync()).status
            : undefined;
        const issue = locationAccess({
          foreground: foreground.status,
          servicesEnabled: enabled,
          background,
        });
        if (issue === 'ok') {
          setLocationIssue(null);
          setLocationError('');
          if (locationIssue !== 'background-denied') await loadFirstPosition();
        } else if (locationIssue !== null) {
          setLocationIssue(issue);
        }
      } catch (error) {
        console.log('Location re-check failed:', error);
      }
    });
    return () => subscription.remove();
  }, [whyOpen, locationIssue, hasPosition, loadFirstPosition]);

  // Upload the current run's GPS and retry unsent runs every 5 seconds.
  // SQLite keeps the GPS while the phone is offline.
  useEffect(() => {
    let mounted = true;
    let busy = false;

    const syncAndRefresh = async () => {
      if (busy) return;
      busy = true;
      try {
        // Upload the current run first, then any pending finished runs.
        const current = activeRunIdRef.current;
        let endedNow = 0;
        let newLand = false;

        if (current) {
          const result = await syncRun(current);
          if (result.endedNow) endedNow++;
          if (result.newlyClaimedCount > 0) newLand = true;

          // The server had already finished this run (6 hours without
          // GPS): stop recording into it on the phone.
          if (
            result.serverEnded &&
            !busyRef.current &&
            activeRunIdRef.current === current &&
            (await stopRunClosedByServer(current, stopBackgroundTracking))
          ) {
            if (mounted) {
              showRunEndedAutomatically(current, RUN_CLOSED_BY_SERVER_MESSAGE);
            }
          }
        }

        endedNow += await syncPendingRuns(runnerId);

        // Show new or changed land at once instead of at the next check.
        if (mounted && (newLand || endedNow > 0)) {
          refreshTerritories();
        }

        if (mounted) setSyncMessage('');
      } catch (error) {
        console.log('ILAQA: live territory sync pending:', error);
        if (mounted) setSyncMessage("Saved on your phone. Will upload when you're online.");
      } finally {
        busy = false;
      }
    };

    void syncAndRefresh();
    const timer = setInterval(() => {
      void syncAndRefresh();
    }, 5000);

    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [runnerId, refreshTerritories, showRunEndedAutomatically]);

  // Wall-clock timing keeps working when the phone is locked.
  useEffect(() => {
    if (runStatus !== 'running') return;

    const updateTimer = () => {
      const started = segmentStartedAtRef.current;
      if (started !== null) {
        setElapsedSeconds(
          Math.floor(
            (elapsedBeforeSegmentRef.current + Date.now() - started) / 1000
          )
        );
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [runStatus]);

  // Resting never finishes a run. Every 15 s, check whether the background
  // task stopped this run because the server had already finished it
  // (abandoned-run safety net), and tell the runner.
  useEffect(() => {
    if (runStatus !== 'running') return;

    let checking = false;

    const check = async () => {
      const runId = activeRunIdRef.current;
      if (
        checking ||
        busyRef.current ||
        statusRef.current !== 'running' ||
        !runId
      ) {
        return;
      }
      checking = true;
      try {
        if (
          statusRef.current === 'running' &&
          activeRunIdRef.current === runId &&
          !busyRef.current &&
          (await getActiveRunId()) !== runId
        ) {
          // The background task stopped it (the server had finished it).
          showRunEndedAutomatically(runId, AUTO_FINISHED_MESSAGE);
        }
      } catch (error) {
        console.log('ILAQA: run state check failed:', error);
      } finally {
        checking = false;
      }
    };

    void check();
    const timer = setInterval(() => {
      void check();
    }, 15000);
    return () => clearInterval(timer);
  }, [runStatus, showRunEndedAutomatically]);

  // Watches GPS while running, to draw the live line and follow the runner.
  const startGpsWatcher = async () => {
    stopGpsWatcher();

    const subscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: 5, // FR-06: record a point every 5 m
        timeInterval: 1000,
      },
      (position) => {
        if (statusRef.current !== 'running') return;

        const coords = position.coords;
        setLocation(coords);

        // Live line only (the server still receives every raw GPS point):
        // draw good fixes, ignore wobble while standing still and
        // impossible jumps, and soften zig-zags.
        const accuracy = coords.accuracy ?? LIVE_MAX_ACCURACY_METERS;
        if (accuracy > LIVE_MAX_ACCURACY_METERS) return;

        const raw: LatLng = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        let point = raw;

        const lastPoint = lastLivePointRef.current;

        if (lastPoint) {
          const rawDistance = calculateGpsDistance(lastPoint, raw);
          const seconds = Math.max(
            0.5,
            (position.timestamp - lastLiveTimeRef.current) / 1000
          );

          // Standing still: movement smaller than the fix's own error.
          if (rawDistance < Math.max(3, accuracy * 0.5)) return;

          // Faster than any runner: a GPS jump, not real movement.
          if (rawDistance / seconds > LIVE_MAX_SPEED_MPS) return;

          // Move most of the way to the new fix; good fixes count more.
          const weight = accuracy <= 8 ? 0.7 : 0.5;
          point = {
            latitude:
              lastPoint.latitude + (raw.latitude - lastPoint.latitude) * weight,
            longitude:
              lastPoint.longitude + (raw.longitude - lastPoint.longitude) * weight,
          };

          setDistanceMeters(
            (previous) => previous + calculateGpsDistance(lastPoint, point)
          );
        }

        lastLivePointRef.current = point;
        lastLiveTimeRef.current = position.timestamp;

        const nextSegment = [...activeSegmentRef.current, point];
        activeSegmentRef.current = nextSegment;
        setRouteSegments((segments) => [...segments.slice(0, -1), nextSegment]);

        followRunner(point);
      }
    );

    if (statusRef.current === 'running') {
      gpsSubscription.current = subscription;
    } else {
      subscription.remove();
    }
  };

  // Bring back a run that is still active in SQLite: after switching tabs
  // (this screen unmounts), or after Android restarted the app. Background
  // GPS kept recording meanwhile; the timer and route continue from storage.
  const restoreActiveRun = async (state: ActiveRunState) => {
    activeRunIdRef.current = state.runId;
    elapsedBeforeSegmentRef.current = state.activeMsBefore;

    // Redraw the route recorded so far, one line per leg.
    const points = await getRunPoints(state.runId);
    const segments: LatLng[][] = [];
    let lastLeg = -1;
    let meters = 0;
    for (const stored of points) {
      const point = { latitude: stored.latitude, longitude: stored.longitude };
      if (stored.legNo !== lastLeg) {
        segments.push([]);
        lastLeg = stored.legNo;
      } else {
        const current = segments[segments.length - 1];
        meters += calculateGpsDistance(current[current.length - 1], point);
      }
      segments[segments.length - 1].push(point);
    }
    lastLivePointRef.current = null;
    activeSegmentRef.current = [];
    setDistanceMeters(meters);

    if (state.isRecording) {
      const segmentStart = state.segmentStartedAt ?? Date.now();
      segmentStartedAtRef.current = segmentStart;
      if (state.segmentStartedAt === null) {
        await saveRunTiming(state.runId, state.activeMsBefore, segmentStart);
      }
      setRouteSegments([...segments, []]);
      updateRunStatus('running');
      try {
        await startBackgroundTracking();
      } catch (error) {
        console.error('Unable to restart background GPS:', error);
        setSyncMessage('Background tracking is off. Check location access.');
      }
      await startGpsWatcher();
    } else {
      segmentStartedAtRef.current = null;
      setRouteSegments(segments);
      setElapsedSeconds(Math.floor(state.activeMsBefore / 1000));
      updateRunStatus('paused');
    }
  };

  // A run left on this phone by another account (for example after an
  // expired session signed that runner out) belongs to that account: finish
  // it for its owner, so it syncs when they sign in again, instead of
  // recording this runner's GPS into it.
  const belongsToAnotherAccount = async (state: ActiveRunState) => {
    const record = await getRunSyncRecord(state.runId);
    return !record || record.ownerUserId !== runnerId;
  };

  const finishForOtherAccount = async (state: ActiveRunState) => {
    const points = await getRunPoints(state.runId);
    const lastFix =
      points.length > 0 ? points[points.length - 1].timestamp : Date.now();
    const runningMs =
      state.isRecording && state.segmentStartedAt !== null
        ? Math.max(0, lastFix - state.segmentStartedAt)
        : 0;
    await setRunRecording(state.runId, false);
    await stopBackgroundTracking();
    await markRunFinishRequested(
      state.runId,
      new Date(lastFix).toISOString(),
      Math.floor((state.activeMsBefore + runningMs) / 1000)
    );
    await clearActiveRun();
  };

  // Restore an unfinished run once, when the screen opens (runnerId does
  // not change while this screen is shown).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let state = await getActiveRunState();
        if (state && (await belongsToAnotherAccount(state))) {
          await finishForOtherAccount(state);
          state = null;
        }
        if (active && state && statusRef.current === 'idle') {
          await restoreActiveRun(state);
          // The screen closed while restoring: stop the live map watcher.
          if (!active) stopGpsWatcher();
        }
      } catch (error) {
        console.error('Unable to restore the active run:', error);
      } finally {
        if (active) setRestoringRun(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const startRun = async () => {
    if (startingRun || statusRef.current !== 'idle') return;

    // Never start a second run over an unfinished one: continue it instead
    // (or finish it for its owner if another account left it here).
    const unfinished = await getActiveRunState().catch(() => null);
    if (unfinished) {
      if (await belongsToAnotherAccount(unfinished)) {
        await finishForOtherAccount(unfinished);
      } else {
        await restoreActiveRun(unfinished);
        return;
      }
    }

    setStartingRun(true);
    let backgroundStarted = false;

    try {
      const permission = await Location.requestForegroundPermissionsAsync();

      // Same checks in the same order as before; a problem now shows the
      // OPEN SETTINGS screen instead of a popup.
      const foregroundIssue = locationAccess({ foreground: permission.status });
      if (foregroundIssue !== 'ok') {
        setLocationIssue(foregroundIssue);
        return;
      }
      setLocationError('');

      const enabled = await Location.hasServicesEnabledAsync();
      const gpsIssue = locationAccess({
        foreground: permission.status,
        servicesEnabled: enabled,
      });
      if (gpsIssue !== 'ok') {
        setLocationIssue(gpsIssue);
        return;
      }

      // Ask for background location before creating the run.
      const backgroundPermission =
        await Location.requestBackgroundPermissionsAsync();
      const backgroundIssue = locationAccess({
        foreground: permission.status,
        servicesEnabled: enabled,
        background: backgroundPermission.status,
      });
      if (backgroundIssue !== 'ok') {
        setLocationIssue(backgroundIssue);
        return;
      }

      const initialLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const runId = Crypto.randomUUID();
      // Keep the original UTC start time so /start can be safely retried.
      // GPS points carry GPS fix times, so never start after the first fix:
      // a phone clock running fast would otherwise make the server reject
      // every batch as "before run start" and the run could never sync.
      const startedAtMs = Math.min(Date.now(), initialLocation.timestamp);
      await registerRunForSync(runId, runnerId, new Date(startedAtMs).toISOString());

      await setActiveRun(runId);
      activeRunIdRef.current = runId;

      // Start Android's background location service.
      await startBackgroundTracking();
      backgroundStarted = true;

      // Allow the background task to save GPS points.
      await setRunRecording(runId, true);

      stopGpsWatcher();

      lastLivePointRef.current = null;
      activeSegmentRef.current = [];
      setRouteSegments([[]]);
      setDistanceMeters(0);

      elapsedBeforeSegmentRef.current = 0;
      segmentStartedAtRef.current = Date.now();
      await saveRunTiming(runId, 0, segmentStartedAtRef.current);
      setElapsedSeconds(0);
      setLocation(initialLocation.coords);

      updateRunStatus('running');
      await startGpsWatcher();

      // Starting the server run is part of syncRun; it retries offline.
      void syncRun(runId)
        .then(() => setSyncMessage(''))
        .catch((error) => {
          console.log('Run will sync when online:', error);
          setSyncMessage("Saved on your phone. Will upload when you're online.");
        });

      centerMap(initialLocation.coords.latitude, initialLocation.coords.longitude);
    } catch (error) {
      console.error('Unable to start run:', error);

      updateRunStatus('idle');
      stopGpsWatcher();

      if (activeRunIdRef.current) {
        try {
          await markRunFinishRequested(activeRunIdRef.current);
          await setRunRecording(activeRunIdRef.current, false);
        } catch (cleanupError) {
          console.error('Unable to disable run recording:', cleanupError);
        }
      }

      if (backgroundStarted) {
        try {
          await stopBackgroundTracking();
        } catch (cleanupError) {
          console.error('Unable to stop background GPS:', cleanupError);
        }
      }

      // Only clear the run this attempt created, never another active run.
      if (activeRunIdRef.current) {
        try {
          await clearActiveRun();
          activeRunIdRef.current = null;
        } catch (cleanupError) {
          console.error('Unable to clear active run:', cleanupError);
        }
      }

      appAlert('error', 'Start failed', "Couldn't start your run. Try again.");
    } finally {
      setStartingRun(false);
    }
  };

  const pauseRun = async () => {
    if (statusRef.current !== 'running' || busyRef.current) return;
    busyRef.current = true;
    setStartingRun(true);

    // Freeze the UI immediately, then disable SQLite recording.
    closeTimerSegment();
    setElapsedSeconds(Math.floor(elapsedBeforeSegmentRef.current / 1000));
    updateRunStatus('paused');
    stopGpsWatcher();
    lastLivePointRef.current = null;

    try {
      const runId = activeRunIdRef.current;
      if (runId) await setRunRecording(runId, false);
      if (runId) await saveRunTiming(runId, elapsedBeforeSegmentRef.current, null);
      await stopBackgroundTracking();
    } catch (error) {
      console.error('Unable to fully pause GPS:', error);
      // The run is paused on screen; the buttons in this state are Resume
      // and Finish, so the text names only those.
      appAlert(
        'warning',
        'Pause not complete',
        'Tracking may not have stopped. Tap Resume to continue your run, or Finish to end it.'
      );
    } finally {
      busyRef.current = false;
      setStartingRun(false);
    }
  };

  const resumeRun = async () => {
    if (statusRef.current !== 'paused' || busyRef.current) return;
    const runId = activeRunIdRef.current;
    if (!runId) {
      appAlert('error', 'Run error', 'No run in progress.');
      return;
    }
    busyRef.current = true;
    setStartingRun(true);

    try {
      await startBackgroundTracking();
      await resumeRunRecording(runId);
      lastLivePointRef.current = null; // No distance across the pause.
      activeSegmentRef.current = [];
      setRouteSegments((segments) => [...segments, []]);
      segmentStartedAtRef.current = Date.now();
      await saveRunTiming(
        runId,
        elapsedBeforeSegmentRef.current,
        segmentStartedAtRef.current
      );
      updateRunStatus('running');
      await startGpsWatcher();
    } catch (error) {
      console.error('Unable to resume GPS:', error);
      closeTimerSegment();
      updateRunStatus('paused');
      stopGpsWatcher();
      try { await setRunRecording(runId, false); } catch (e) { console.error(e); }
      try { await saveRunTiming(runId, elapsedBeforeSegmentRef.current, null); } catch (e) { console.error(e); }
      try { await stopBackgroundTracking(); } catch (e) { console.error(e); }
      appAlert('error', 'Resume failed', "Couldn't resume tracking. Tap Resume to try again.");
    } finally {
      busyRef.current = false;
      setStartingRun(false);
    }
  };

  // Stops recording but keeps the saved GPS points; returns the run id.
  const stopAndKeepSavedPoints = async () => {
    updateRunStatus('paused');
    stopGpsWatcher();
    const runId = activeRunIdRef.current;
    if (runId) await setRunRecording(runId, false);
    await stopBackgroundTracking();
    return runId;
  };

  const finishRun = () => {
    if (busyRef.current) return;
    appAlert('confirm', 'Finish Run?', 'Stop GPS tracking and keep the recorded route on this phone?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Finish',
        onPress: async () => {
          if (busyRef.current) return;
          busyRef.current = true;
          setStartingRun(true);

          const finishedAt = new Date().toISOString();
          closeTimerSegment();
          const activeSeconds = Math.floor(elapsedBeforeSegmentRef.current / 1000);
          const finishedDistance = distanceMeters;

          try {
            const runId = await stopAndKeepSavedPoints();
            // Queue Finish *before* clearing the active marker. The end time
            // and running time go with /end, even if it is sent later.
            if (runId) await markRunFinishRequested(runId, finishedAt, activeSeconds);
            await clearActiveRun();
            clearRunFromScreen();
            setRunResult({
              runId,
              distanceMeters: finishedDistance,
              activeSeconds,
              sync: 'pending',
            });
            if (runId) sendFinish(runId);
          } catch (error) {
            console.error('Unable to finish run safely:', error);
            appAlert('error', 'Finish failed', "Couldn't finish your run. Your route is safe. Try Finish again.");
          } finally {
            busyRef.current = false;
            setStartingRun(false);
          }
        },
      },
    ]);
  };

  // Passed to the memoized map, so it keeps the same identity between renders.
  const recenterMap = useCallback(() => {
    if (location) {
      centerMap(location.latitude, location.longitude);
    }
  }, [location, centerMap]);

  return {
    mapRef,
    location,
    loading,
    locationError,
    locationIssue,
    dismissLocationIssue: () => setLocationIssue(null),
    whyOpen,
    continueWhy,
    notNowWhy,
    runStatus,
    routeSegments,
    syncMessage,
    distanceMeters,
    elapsedSeconds,
    startingRun,
    restoringRun,
    startRun,
    pauseRun,
    resumeRun,
    finishRun,
    recenterMap,
    runResult,
    dismissRunResult: () => setRunResult(null),
  };
}
