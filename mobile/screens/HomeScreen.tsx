// Home tab: the run-tracking screen (board 09/11/12). The map (RunMap) fills
// the screen; the header (GPS pill, logout) and the run panel (RunPanel)
// float on top of it. Their measured heights are given to the map as padding
// so the blue dot and the Google logo stay clear of them. The run logic
// lives in hooks/useRunTracking and the map territories in
// hooks/useMapTerritories.

import { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';

import BackgroundLocationExplainer from '../components/BackgroundLocationExplainer';
import LocationNotice from '../components/LocationNotice';
import RunMap from '../components/RunMap';
import RunPanel from '../components/RunPanel';
import RunResultScreen from '../components/RunResultScreen';
import { Pill } from '../components/ui';
import { useMapTerritories } from '../hooks/useMapTerritories';
import { useMyPicture } from '../hooks/useMyPicture';
import { useNewLand } from '../hooks/useNewLand';
import { RunStatus, useRunTracking } from '../hooks/useRunTracking';
import { hasSeen, markSeen } from '../services/firstRun';
import { summarizeOwnLand } from '../services/runStats';
import { issueScreen } from '../services/locationAccess';
import { openLocationSettings } from '../services/locationSettings';
import { colors } from '../theme/tokens';

type HomeScreenProps = {
  runnerId: string;
  displayName: string;
};

// The pill shows the real state only (no accuracy value is available).
function gpsPill(runStatus: RunStatus, hasLocation: boolean) {
  if (runStatus === 'running') {
    return { label: 'Run in progress', dotColor: colors.success };
  }
  if (runStatus === 'paused') {
    return { label: 'Run paused', dotColor: colors.warning };
  }
  return hasLocation
    ? { label: 'GPS ready', dotColor: colors.success }
    : { label: 'GPS unavailable', dotColor: colors.text3 };
}

export default function HomeScreen({ runnerId }: HomeScreenProps) {
  const { savedTerritories, loaded, hasKnownLand, refreshNotice, refreshTerritories } =
    useMapTerritories(runnerId);
  const newLand = useNewLand(savedTerritories, loaded);
  // My own land shows my profile picture on its badge; rivals are unchanged.
  const myPicture = useMyPicture(runnerId);
  const mapTerritories = useMemo(
    () =>
      myPicture
        ? savedTerritories.map((territory) =>
            territory.isMine ? { ...territory, ownerPictureUrl: myPicture } : territory
          )
        : savedTerritories,
    [savedTerritories, myPicture]
  );
  const run = useRunTracking({ runnerId, refreshTerritories });

  // Measured heights of the floating header and panel.
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [panelHeight, setPanelHeight] = useState(0);

  const pill = gpsPill(run.runStatus, run.location !== null);
  const ownLand = summarizeOwnLand(savedTerritories);

  // Own land when this run began, so the result screen can say how much land
  // the run won (live claims + merges at Finish). Set once per run, cleared
  // when the result screen is closed.
  const landAtStartRef = useRef<number | null>(null);
  useEffect(() => {
    if (loaded && run.runStatus !== 'idle' && landAtStartRef.current === null) {
      landAtStartRef.current = ownLand.areaSquareMeters;
    }
  }, [loaded, run.runStatus, ownLand.areaSquareMeters]);
  const landWon = Math.max(
    0,
    ownLand.areaSquareMeters - (landAtStartRef.current ?? ownLand.areaSquareMeters)
  );
  // Before the first START, explain why background location is needed. It
  // is skipped once seen, or when the permission is already granted. START
  // itself (and its permission prompts) is unchanged: run.startRun().
  const [explainerOpen, setExplainerOpen] = useState(false);
  const handleStart = async () => {
    try {
      const seen = await hasSeen('backgroundExplainerSeen');
      const permission = await Location.getBackgroundPermissionsAsync();
      if (!seen && permission.status !== 'granted') {
        setExplainerOpen(true);
        return;
      }
    } catch (error) {
      console.log('Background explainer check failed:', error);
    }
    run.startRun();
  };
  const continueFromExplainer = () => {
    setExplainerOpen(false);
    void markSeen('backgroundExplainerSeen');
    run.startRun();
  };

  const closeResult = () => {
    landAtStartRef.current = null;
    run.dismissRunResult();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <RunMap
        mapRef={run.mapRef}
        location={run.location}
        routeSegments={run.routeSegments}
        territories={mapTerritories}
        loading={run.loading}
        onRecenter={run.recenterMap}
        highlightIds={newLand.highlightIds}
        claimedArea={newLand.claimedArea}
        topInset={headerHeight}
        bottomInset={panelHeight}
      />

      <View
        style={[styles.header, { paddingTop: insets.top + 12 }]}
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
        pointerEvents="box-none"
      >
        <Pill label={pill.label} dotColor={pill.dotColor} pulse={run.location !== null} />
      </View>

      <View
          style={styles.panelWrapper}
          onLayout={(event) => setPanelHeight(event.nativeEvent.layout.height)}
        >
        <RunPanel
          runStatus={run.runStatus}
          locationError={run.locationError}
          syncMessage={run.syncMessage}
          dataNotice={refreshNotice}
          distanceMeters={run.distanceMeters}
          elapsedSeconds={run.elapsedSeconds}
          landSquareMeters={hasKnownLand ? ownLand.areaSquareMeters : null}
          territoryCount={hasKnownLand ? ownLand.count : null}
          loading={run.loading}
          startingRun={run.startingRun}
          restoringRun={run.restoringRun}
          onStart={handleStart}
          onPause={run.pauseRun}
        onResume={run.resumeRun}
        onFinish={run.finishRun}
      />
      </View>

      <BackgroundLocationExplainer
        visible={explainerOpen}
        onContinue={continueFromExplainer}
        onNotNow={() => setExplainerOpen(false)}
      />

      {/* Before Android's first location prompt: why it is needed. NOT NOW
          does not open the prompt; START asks later. */}
      <LocationNotice
        visible={run.whyOpen}
        icon="location-outline"
        title={'Find you\non the map'}
        intro="Next, Android asks to allow location. Here’s why ILAQA needs it:"
        points={[
          'Shows where you are on the map',
          'Records your route only during a run you start',
          'Never shown live to anyone',
        ]}
        primaryLabel="CONTINUE"
        primaryIcon="arrow-forward"
        secondaryLabel="NOT NOW"
        onPrimary={run.continueWhy}
        onSecondary={run.notNowWhy}
      />

      {/* Location or GPS is refused or off: OPEN SETTINGS, or NOT NOW to stay
          on the map. The screen closes by itself when the app comes back and
          everything is allowed. */}
      <LocationNotice
        visible={run.locationIssue !== null}
        icon={run.locationIssue === 'gps-off' ? 'navigate-circle-outline' : 'location-outline'}
        title={issueScreen(run.locationIssue ?? 'foreground-denied').title}
        intro={issueScreen(run.locationIssue ?? 'foreground-denied').body}
        primaryLabel="OPEN SETTINGS"
        primaryIcon="settings-outline"
        secondaryLabel="NOT NOW"
        onPrimary={() =>
          void openLocationSettings(issueScreen(run.locationIssue ?? 'foreground-denied').settings)
        }
        onSecondary={run.dismissLocationIssue}
      />

      <RunResultScreen
        result={run.runResult}
        landWonSquareMeters={landWon}
        onDone={closeResult}
        onViewOnMap={() => {
          closeResult();
          run.recenterMap();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  // Floats over the top of the map; touches outside the buttons reach the map.
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  // Floats over the bottom of the map, above the tab bar.
  panelWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
