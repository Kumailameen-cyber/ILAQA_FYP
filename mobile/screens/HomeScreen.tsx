// Home tab: the run-tracking screen (board 09/11/12). The map (RunMap) fills
// the screen; the header (GPS pill, logout) and the run panel (RunPanel)
// float on top of it. Their measured heights are given to the map as padding
// so the blue dot and the Google logo stay clear of them. The run logic
// lives in hooks/useRunTracking and the map territories in
// hooks/useMapTerritories.

import { useMemo, useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import RunMap from '../components/RunMap';
import RunPanel from '../components/RunPanel';
import { Pill } from '../components/ui';
import { useMapTerritories } from '../hooks/useMapTerritories';
import { useMyPicture } from '../hooks/useMyPicture';
import { useNewLand } from '../hooks/useNewLand';
import { RunStatus, useRunTracking } from '../hooks/useRunTracking';
import { summarizeOwnLand } from '../services/runStats';
import { colors, sizes } from '../theme/tokens';

type HomeScreenProps = {
  runnerId: string;
  displayName: string;
  onLogout: () => void;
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

export default function HomeScreen({ runnerId, onLogout }: HomeScreenProps) {
  const { savedTerritories, loaded, refreshTerritories } =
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
  const run = useRunTracking({ runnerId, refreshTerritories, onLogout });

  // Measured heights of the floating header and panel.
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [panelHeight, setPanelHeight] = useState(0);

  const pill = gpsPill(run.runStatus, run.location !== null);
  const ownLand = summarizeOwnLand(savedTerritories);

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
        claimMessage={newLand.message}
        topInset={headerHeight}
        bottomInset={panelHeight}
      />

      <View
        style={[styles.header, { paddingTop: insets.top + 12 }]}
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
        pointerEvents="box-none"
      >
        <Pill label={pill.label} dotColor={pill.dotColor} />

        <Pressable
          style={styles.iconButton}
          onPress={run.confirmLogout}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Ionicons name="log-out-outline" size={22} color={colors.chalk} />
        </Pressable>
      </View>

      <View
          style={styles.panelWrapper}
          onLayout={(event) => setPanelHeight(event.nativeEvent.layout.height)}
        >
        <RunPanel
          runStatus={run.runStatus}
          locationError={run.locationError}
          syncMessage={run.syncMessage}
          distanceMeters={run.distanceMeters}
          elapsedSeconds={run.elapsedSeconds}
          landSquareMeters={ownLand.areaSquareMeters}
          territoryCount={ownLand.count}
          loading={run.loading}
          startingRun={run.startingRun}
          restoringRun={run.restoringRun}
          onStart={run.startRun}
          onPause={run.pauseRun}
        onResume={run.resumeRun}
        onFinish={run.finishRun}
      />
      </View>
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
  // Board .iconbtn.
  iconButton: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: sizes.iconButton / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
