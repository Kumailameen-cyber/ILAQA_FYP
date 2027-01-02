// Home run panel (board 09 idle, 11 running): "your land" and START when
// idle; time, distance, pace and Pause / Resume / Finish during a run.
// Display only: all handlers come from useRunTracking through HomeScreen.

import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RunStatus } from '../hooks/useRunTracking';
import {
  formatClock,
  formatLandArea,
  formatPace,
} from '../services/runStats';
import { landText } from '../services/displayCache';
import { colors, fonts, radius, sizes, text } from '../theme/tokens';
import { Button } from './ui';
import CountUp from './ui/CountUp';

type RunPanelProps = {
  runStatus: RunStatus;
  locationError: string;
  syncMessage: string;
  // Shown when the land figures come from the phone or the refresh failed.
  dataNotice: string | null;
  distanceMeters: number;
  elapsedSeconds: number;
  // "Your land" tiles (idle). null = not known yet: shown as a dash, never 0.
  landSquareMeters: number | null;
  territoryCount: number | null;
  // Start stays disabled while any of these is true.
  loading: boolean;
  startingRun: boolean;
  restoringRun: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
};

export default function RunPanel({
  runStatus,
  locationError,
  syncMessage,
  dataNotice,
  distanceMeters,
  elapsedSeconds,
  landSquareMeters,
  territoryCount,
  loading,
  startingRun,
  restoringRun,
  onStart,
  onPause,
  onResume,
  onFinish,
}: RunPanelProps) {
  const startDisabled = loading || startingRun || restoringRun;

  return (
    <View style={styles.panel}>
      {!!syncMessage && <Text style={styles.syncText}>{syncMessage}</Text>}
      {!!dataNotice && <Text style={styles.syncText}>{dataNotice}</Text>}
      {locationError ? (
        <Text style={styles.errorText}>{locationError}</Text>
      ) : null}

      {runStatus === 'idle' ? (
        <>
          <View style={styles.landRow}>
            <View>
              <Text style={text.caption}>Your land</Text>
              <Text style={styles.landNumber}>
                {landText(landSquareMeters, formatLandArea)}
                {landSquareMeters !== null && ' '}
                {landSquareMeters !== null && <Text style={styles.landUnit}>m²</Text>}
              </Text>
            </View>
            <View style={styles.landRight}>
              <Text style={text.caption}>Territories</Text>
              {territoryCount === null ? (
                <Text style={styles.landNumber}>—</Text>
              ) : (
                <CountUp value={territoryCount} style={styles.landNumber} />
              )}
            </View>
          </View>

          <Button
            label={startingRun ? 'Starting…' : 'Start'}
            onPress={onStart}
            disabled={startDisabled}
            pressScale={0.96}
            style={styles.startButton}
            labelStyle={styles.startLabel}
          />
        </>
      ) : (
        <>
          <View>
            <Text style={text.caption}>Time</Text>
            <Text style={styles.clock}>{formatClock(elapsedSeconds)}</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={text.caption}>Distance</Text>
              <Text style={styles.statNumber}>
                {(distanceMeters / 1000).toFixed(2)}{' '}
                <Text style={styles.statUnit}>km</Text>
              </Text>
            </View>
            <View style={[styles.stat, styles.statDivider]}>
              <Text style={text.caption}>Pace</Text>
              <Text style={styles.statNumber}>
                {formatPace(distanceMeters, elapsedSeconds)}{' '}
                <Text style={styles.statUnit}>/km</Text>
              </Text>
            </View>
          </View>

          <View style={styles.buttonRow}>
            {runStatus === 'running' ? (
              <Button
                label="Pause"
                variant="secondary"
                onPress={onPause}
                disabled={startingRun}
                style={styles.pauseButton}
                icon={<Ionicons name="pause" size={20} color={colors.chalk} />}
              />
            ) : (
              <Button
                label="Resume"
                onPress={onResume}
                disabled={startingRun}
                style={styles.pauseButton}
                icon={<Ionicons name="play" size={20} color={colors.onVolt} />}
              />
            )}
            <Button
              label="Finish"
              variant="secondary"
              onPress={onFinish}
              disabled={startingRun}
              style={styles.finishButton}
            />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Board panel: surface, 24 radius on top, 20 padding, 14 gap.
  panel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: sizes.screenPadding,
    paddingTop: 18,
    paddingBottom: 20,
    gap: 14,
    flexShrink: 0,
  },
  syncText: {
    color: colors.warning,
    fontFamily: fonts.bodySemi,
    fontSize: 12,
  },
  errorText: {
    color: colors.danger,
    fontFamily: fonts.bodySemi,
    fontSize: 12,
  },

  landRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  landRight: { alignItems: 'flex-end' },
  landNumber: { ...text.number, fontSize: 30, marginTop: 6 },
  landUnit: { fontSize: 18 },
  startButton: { height: sizes.startButtonHeight },
  startLabel: {
    fontFamily: fonts.display,
    fontSize: 28,
    letterSpacing: 0.28, // .01em
  },

  clock: { ...text.number, fontSize: 58, marginTop: 6 },
  statsRow: { flexDirection: 'row' },
  stat: { flex: 1 },
  statDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.borderSubtle,
    paddingLeft: 16,
  },
  statNumber: { ...text.number, fontSize: 26, marginTop: 6 },
  statUnit: { fontSize: 15 },

  buttonRow: { flexDirection: 'row', gap: 12 },
  pauseButton: { flex: 2 },
  finishButton: { flex: 3 },
});
