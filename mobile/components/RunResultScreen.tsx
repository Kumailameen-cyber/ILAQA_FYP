// Full-screen run result (board 13 "claimed" and 14 "no land"). Shown over the
// whole app when a run ends, in place of the old "Run Finished" / "Run Saved"
// popups. Display only: the numbers come from useRunTracking and HomeScreen.

import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RunResult, formatDuration } from '../hooks/useRunTracking';
import { formatLandArea, formatPace } from '../services/runStats';
import { colors, fonts, radius, sizes, text } from '../theme/tokens';
import { Button } from './ui';
import CountUp from './ui/CountUp';
import FadeIn from './ui/FadeIn';

type RunResultScreenProps = {
  // null = hidden.
  result: RunResult | null;
  // Land gained during this run, in m² (only meaningful once sync is "synced").
  landWonSquareMeters: number;
  onDone: () => void;
  onViewOnMap: () => void;
};

// "Tue 10 Nov · 6:42 pm"
function whenText(): string {
  const now = new Date();
  const day = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
  return `${day} · ${time}`;
}

export default function RunResultScreen({
  result,
  landWonSquareMeters,
  onDone,
  onViewOnMap,
}: RunResultScreenProps) {
  const insets = useSafeAreaInsets();
  if (!result) return null;

  const won = result.sync === 'synced' && landWonSquareMeters >= 1;
  const noLand = result.sync === 'synced' && !won;
  const title = won ? 'Territory claimed' : result.sync === 'pending' ? 'Run finished' : 'Run saved';

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onDone}>
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <FadeIn style={styles.body} durationMs={300}>
          <Text style={text.caption}>{whenText()}</Text>
          <Text style={styles.title}>{title}</Text>
          {!!result.note && <Text style={styles.note}>{result.note}</Text>}

          {won && (
            <View style={styles.wonBlock}>
              <Text style={styles.wonCaption}>New territory</Text>
              <CountUp
                value={landWonSquareMeters}
                format={(value) => `+${formatLandArea(value)} m²`}
                durationMs={1100}
                style={styles.wonNumber}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.5}
              />
              <View style={styles.shieldChip}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.volt} />
                <Text style={styles.shieldChipText}>Shielded · 3 days</Text>
              </View>
            </View>
          )}

          <View style={styles.statsCard}>
            <Stat label="Distance" value={`${(result.distanceMeters / 1000).toFixed(2)} km`} />
            <Stat label="Time" value={formatDuration(result.activeSeconds)} divider />
            <Stat
              label="Pace"
              value={formatPace(result.distanceMeters, result.activeSeconds)}
              divider
            />
          </View>

          {result.sync === 'pending' && (
            <View style={styles.infoCard}>
              <ActivityIndicator color={colors.volt} />
              <Text style={styles.infoText}>Counting your land…</Text>
            </View>
          )}

          {result.sync === 'queued' && (
            <View style={styles.infoCard}>
              <Ionicons name="cloud-offline-outline" size={22} color={colors.warning} />
              <Text style={styles.infoText}>
                Saved on this phone. Your land is counted when you are back online.
              </Text>
            </View>
          )}

          {noLand && (
            <View style={styles.noLandCard}>
              <Text style={styles.noLandTitle}>No land this time</Text>
              <Text style={styles.noLandText}>
                A loop must enclose at least 100 m² and be at least 16 m wide. There-and-back
                routes and loops that use a ride don&apos;t count.
              </Text>
            </View>
          )}
        </FadeIn>

        <View style={styles.actions}>
          <Button label="DONE" onPress={onDone} />
          <Button label="VIEW ON MAP" variant="secondary" onPress={onViewOnMap} />
        </View>
      </View>
    </Modal>
  );
}

function Stat({ label, value, divider = false }: { label: string; value: string; divider?: boolean }) {
  return (
    <View style={[styles.stat, divider && styles.statDivider]}>
      <Text style={text.caption}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.ink,
    paddingHorizontal: sizes.screenPadding,
  },
  body: { flex: 1 },
  title: { ...text.display, fontSize: 44, lineHeight: 44, marginTop: 10 },
  note: { ...text.body, color: colors.text2, fontSize: 14, marginTop: 10 },

  wonBlock: { alignItems: 'center', marginTop: 28 },
  wonCaption: { ...text.caption, color: colors.chalk, letterSpacing: 1.4 },
  wonNumber: {
    ...text.display,
    color: colors.volt,
    fontSize: 64,
    lineHeight: 66,
    marginTop: 10,
    width: '100%',
    textAlign: 'center',
  },
  shieldChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: sizes.chipHeight,
    paddingHorizontal: 12,
    marginTop: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.forest,
  },
  shieldChipText: {
    color: colors.chalk,
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.66, // .06em
    textTransform: 'uppercase',
  },

  statsCard: {
    flexDirection: 'row',
    marginTop: 24,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  stat: { flex: 1 },
  statDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.borderSubtle,
    paddingLeft: 14,
  },
  statValue: { ...text.number, fontSize: 24, marginTop: 6 },

  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  infoText: { ...text.body, flex: 1, color: colors.text2, fontSize: 14 },

  noLandCard: {
    marginTop: 16,
    padding: 18,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  noLandTitle: { ...text.display, fontSize: 22, lineHeight: 24 },
  noLandText: { ...text.body, color: colors.text2, fontSize: 14, lineHeight: 20, marginTop: 10 },

  actions: { gap: 12 },
});
