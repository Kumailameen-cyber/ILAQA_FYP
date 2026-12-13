// Home tab: the run-tracking screen. Puts together the header (GPS pill and
// logout), the map (RunMap) and the run controls (RunPanel). The run logic
// lives in hooks/useRunTracking and the map territories in
// hooks/useMapTerritories.

import { View, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import RunMap from '../components/RunMap';
import RunPanel from '../components/RunPanel';
import { Pill } from '../components/ui';
import { useMapTerritories } from '../hooks/useMapTerritories';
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
  const run = useRunTracking({ runnerId, refreshTerritories, onLogout });

  const pill = gpsPill(run.runStatus, run.location !== null);
  const ownLand = summarizeOwnLand(savedTerritories);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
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

      <RunMap
        mapRef={run.mapRef}
        location={run.location}
        routeSegments={run.routeSegments}
        territories={savedTerritories}
        loading={run.loading}
        onRecenter={run.recenterMap}
        highlightIds={newLand.highlightIds}
        claimMessage={newLand.message}
      />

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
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
