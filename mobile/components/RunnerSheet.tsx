// Bottom sheet shown when a runner is tapped on the Ranks screen (same style
// as TerritorySheet). A public runner shows their numbers from
// GET /api/runners/{id}/stats; a private one (no runnerId, or a 404) shows
// "This profile is private."

import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RunnerAvatar from './RunnerAvatar';
import { Button } from './ui';
import { useRunnerStats } from '../hooks/useRunnerStats';
import {
  LeaderboardEntry,
  formatActiveTime,
  formatRank,
  formatRankValue,
} from '../services/ranks';
import { colors, radius, text } from '../theme/tokens';

type RunnerSheetProps = {
  // null = hidden.
  entry: LeaderboardEntry | null;
  // My own photo, used while my stats load.
  myPicture: string | null;
  onClose: () => void;
};

export default function RunnerSheet({ entry, myPicture, onClose }: RunnerSheetProps) {
  const insets = useSafeAreaInsets();
  const { state, retry } = useRunnerStats(entry);

  if (!entry) return null;

  const ready = state.kind === 'ready' ? state.stats : null;
  const name = ready?.name ?? entry.name;
  const pictureUrl = ready ? ready.profilePictureUrl : entry.isMine ? myPicture : null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* Tap the scrim to dismiss. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />

        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.grab} />

          <View style={styles.header}>
            <RunnerAvatar
              name={name}
              colorHex={ready?.colorHex ?? entry.colorHex}
              isMine={entry.isMine}
              pictureUrl={pictureUrl}
              size={84}
              crown={state.kind === 'ready'}
            />
            <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {name}
              {entry.isMine ? ' (you)' : ''}
            </Text>
          </View>

          {state.kind === 'loading' && <ActivityIndicator size="large" color={colors.volt} />}

          {state.kind === 'private' && (
            <Text style={styles.message}>This profile is private.</Text>
          )}

          {state.kind === 'error' && (
            <View style={styles.errorBlock}>
              <Text style={styles.errorText}>{state.message}</Text>
              <Button
                label="TRY AGAIN"
                variant="secondary"
                small
                onPress={retry}
              />
            </View>
          )}

          {ready && (
            <>
              <View style={styles.statRow}>
                <Stat label="LAND" value={formatRankValue('area', ready.totalAreaSquareMeters)} />
                <Stat label="TERRITORIES" value={String(ready.territoryCount)} />
                <Stat label="DISTANCE" value={formatRankValue('distance', ready.totalDistanceMeters)} />
              </View>
              <View style={styles.statRow}>
                <Stat label="RUNS" value={String(ready.completedRuns)} />
                <Stat label="TIME" value={formatActiveTime(ready.totalActiveSeconds)} />
                <Stat label="RANK" value={formatRank(ready.areaRank)} />
              </View>
            </>
          )}

          <Button label="CLOSE" variant="secondary" onPress={onClose} style={styles.close} />
        </View>
      </View>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 28,
    paddingHorizontal: 20,
  },
  grab: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.grab,
  },
  // Room above the avatar for the crown.
  header: {
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 18,
  },
  name: {
    ...text.display,
    width: '100%',
    textAlign: 'center',
    fontSize: 24,
    lineHeight: 28,
    marginTop: 12,
  },
  message: {
    ...text.body,
    color: colors.text2,
    textAlign: 'center',
    marginVertical: 8,
  },
  errorBlock: {
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    ...text.body,
    color: colors.danger,
    textAlign: 'center',
  },
  statRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  statValue: {
    ...text.number,
    width: '100%',
    textAlign: 'center',
    fontSize: 18,
    marginBottom: 2,
  },
  statLabel: {
    ...text.caption,
    width: '100%',
    textAlign: 'center',
    fontSize: 10,
  },
  close: {
    marginTop: 12,
  },
});
