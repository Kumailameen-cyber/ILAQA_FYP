// Ranks tab (board 15): the Karachi leaderboard by area, distance or
// territory count (FR-23), optionally for one neighbourhood, plus a compact
// "YOU" card with my rank and stats (FR-22). Private runners show as
// "Anonymous profile". Swipe sideways on the list to change the ranking.

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Pressable,
  PanResponder,
  useWindowDimensions,
  Animated,
  Easing,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import GlassSwitch from '../components/GlassSwitch';
import LoadingScreen from '../components/LoadingScreen';
import RunnerAvatar from '../components/RunnerAvatar';
import RunnerSheet from '../components/RunnerSheet';
import { Button, Card } from '../components/ui';
import CountUp from '../components/ui/CountUp';
import { useMyPicture } from '../hooks/useMyPicture';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useRunnerStats } from '../hooks/useRunnerStats';
import { authFetch, responseFailure } from '../services/api';
import { inlineFailureText } from '../services/errorText';
import { NEIGHBOURHOODS, Neighbourhood, findNeighbourhood } from '../services/neighbourhoods';
import { pickColor } from '../services/ownerBadge';
import {
  Leaderboard,
  LeaderboardEntry,
  MyStats,
  RankMetric,
  formatRank,
  formatRankValue,
} from '../services/ranks';
import { colors, fonts, radius, territoryColors, text } from '../theme/tokens';

const METRICS: {
  key: RankMetric;
  label: string;
  icon: 'map-outline' | 'walk-outline' | 'flag-outline';
}[] = [
  { key: 'area', label: 'AREA', icon: 'map-outline' },
  { key: 'distance', label: 'DISTANCE', icon: 'walk-outline' },
  { key: 'territories', label: 'TERRITORIES', icon: 'flag-outline' },
];

const SCREEN_PADDING = 20;
const PODIUM_GAP = 8;

async function getJson<T>(path: string): Promise<T> {
  const response = await authFetch(path);
  if (!response.ok) throw await responseFailure(response);
  return response.json();
}

// The phone's position, if location is already allowed (nothing is asked
// here). Gives up after 5 s and falls back to the last known position.
async function currentCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted') return null;

    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);
    const position = current ?? (await Location.getLastKnownPositionAsync());
    return position ? position.coords : null;
  } catch {
    return null;
  }
}

// How far I am behind the runner just above me, or null when that is not
// known (I am #1, not ranked, or outside the part of the list we have).
function gapToRunnerAbove(
  entries: LeaderboardEntry[],
  mine: LeaderboardEntry
): { gap: number; rank: number } | null {
  const position = entries.findIndex((entry) => entry.isMine);
  if (position <= 0) return null;
  const above = entries[position - 1];
  return above.value > mine.value ? { gap: above.value - mine.value, rank: above.rank } : null;
}

type RanksScreenProps = {
  runnerId: string;
};

export default function RanksScreen({ runnerId }: RanksScreenProps) {
  const [metric, setMetric] = useState<RankMetric>('area');
  // My neighbourhood from the phone's position: undefined while it is being
  // found, null when outside every mapped area or without GPS.
  const [myArea, setMyArea] = useState<Neighbourhood | null | undefined>(undefined);
  // Which pill is selected: 'mine' (default), 'all' (All Karachi) or an area slug.
  const [choice, setChoice] = useState<string>('mine');
  // The slug sent to the API (never coordinates); null = all of Karachi.
  const area = choice === 'mine' ? (myArea?.slug ?? null) : choice === 'all' ? null : choice;
  const [selectedRunner, setSelectedRunner] = useState<LeaderboardEntry | null>(null);
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [stats, setStats] = useState<MyStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  // The leaderboard has no pictures; my own row uses my profile photo.
  const myPicture = useMyPicture(runnerId);

  // Swipe left = next ranking, right = previous. Only a mostly horizontal
  // move is taken, so the vertical scroll still works.
  const metricRef = useRef(metric);
  metricRef.current = metric;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 15 && Math.abs(gesture.dx) > 2 * Math.abs(gesture.dy),
      onPanResponderRelease: (_event, gesture) => {
        if (Math.abs(gesture.dx) < 50 || Math.abs(gesture.dx) < Math.abs(gesture.dy)) return;
        const current = METRICS.findIndex((item) => item.key === metricRef.current);
        const target = METRICS[gesture.dx < 0 ? current + 1 : current - 1];
        if (target) setMetric(target.key);
      },
    })
  ).current;

  const load = useCallback(async (chosen: RankMetric, chosenArea: string | null) => {
    setError('');
    try {
      // An older backend ignores &area and answers city-wide.
      const areaQuery = chosenArea ? `&area=${encodeURIComponent(chosenArea)}` : '';
      const [leaderboard, myStats] = await Promise.all([
        getJson<Leaderboard>(`/api/leaderboard?metric=${chosen}${areaQuery}`),
        // The stats only fill the YOU card; if they fail the card hides them.
        getJson<MyStats>('/api/stats/me').catch(() => null),
      ]);
      setBoard(leaderboard);
      if (myStats) setStats(myStats);
    } catch (err) {
      // Nothing to show when the session ended: the Welcome screen says it.
      setError(inlineFailureText(err, "Couldn't load rankings.") ?? '');
    }
  }, []);

  // Find my neighbourhood once, when the tab opens.
  useEffect(() => {
    let active = true;
    currentCoordinates().then((coords) => {
      if (active) setMyArea(coords ? findNeighbourhood(coords.latitude, coords.longitude) : null);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load when the tab opens (once my area is known) and whenever the ranking
  // type or area changes.
  useEffect(() => {
    if (myArea === undefined) return;
    let active = true;
    setLoading(true);
    load(metric, area).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [metric, area, myArea, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(metric, area);
    setRefreshing(false);
  };

  if ((loading && !board) || myArea === undefined) {
    return <LoadingScreen message="Loading ranks…" />;
  }

  if (error && !board) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={42} color={colors.danger} />
        <Text style={styles.errorText}>{error}</Text>
        <Button
          label="TRY AGAIN"
          variant="secondary"
          onPress={() => load(metric, area)}
          style={styles.retryButton}
        />
      </View>
    );
  }

  const entries = board?.entries ?? [];
  const mine = entries.find((entry) => entry.isMine) ?? board?.me ?? null;
  const meOutsideTop = board?.me && !entries.some((entry) => entry.isMine) ? board.me : null;
  // Asked for a neighbourhood but the server did not say it filtered.
  const areaNotLive = area !== null && board !== null && board.area == null;
  // A neighbourhood other than mine / All Karachi shows its leader instead of
  // the YOU card. An old backend (no "area" in the answer) sent city-wide
  // numbers, so then the YOU card stays.
  const otherArea = choice !== 'mine' && choice !== 'all' ? NEIGHBOURHOODS.find((item) => item.slug === choice) : undefined;
  const showLeader = otherArea !== undefined && board !== null && board.area != null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.volt}
            colors={[colors.volt]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.padded}>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            KARACHI RANKS
          </Text>
          <GlassSwitch segments={METRICS} value={metric} onChange={setMetric} />
        </View>

        <AreaPills myArea={myArea} choice={choice} onChange={setChoice} />

        <View style={styles.padded} {...swipe.panHandlers}>
          {myArea === null && (
            <Text style={styles.areaNote}>You&apos;re outside the mapped areas.</Text>
          )}

          {areaNotLive && (
            <Text style={styles.areaNote}>
              Neighbourhood ranks go live soon. Showing all Karachi.
            </Text>
          )}

          {error ? <Text style={styles.inlineError}>{error}</Text> : null}

          {entries.length === 0 ? (
            <Card style={styles.card}>
              <Text style={styles.emptyText}>
                No runner is ranked yet. Close a loop around a block to be the first.
              </Text>
            </Card>
          ) : (
            <Podium
              entries={entries.slice(0, 3)}
              metric={metric}
              myPicture={myPicture}
              onSelect={setSelectedRunner}
            />
          )}

          {showLeader && otherArea ? (
            <AreaLeaderCard
              areaLabel={otherArea.label}
              leader={loading ? null : (entries[0] ?? null)}
              loading={loading}
              metric={metric}
              myPicture={myPicture}
              onOpen={setSelectedRunner}
            />
          ) : (
            <YouCard
              metric={metric}
              mine={mine}
              gap={mine ? gapToRunnerAbove(entries, mine) : null}
              stats={stats}
            />
          )}

          {entries.length > 3 && (
            <Card style={styles.listCard}>
              {entries.slice(3).map((entry) => (
                <RankRow
                  key={`${entry.rank}-${entry.name}-${entry.colorHex}`}
                  entry={entry}
                  metric={metric}
                  myPicture={myPicture}
                  onSelect={setSelectedRunner}
                />
              ))}
            </Card>
          )}

          {entries.length > 0 && entries.length < 4 && (
            <Card style={styles.card}>
              <Text style={styles.emptyText}>More runners coming. Run a loop to climb.</Text>
            </Card>
          )}

          {meOutsideTop && (
            <>
              <Text style={styles.sectionTitle}>YOUR POSITION</Text>
              <Card style={styles.listCard}>
                <RankRow
                  entry={meOutsideTop}
                  metric={metric}
                  myPicture={myPicture}
                  onSelect={setSelectedRunner}
                />
              </Card>
            </>
          )}
        </View>
      </ScrollView>

      <RunnerSheet
        entry={selectedRunner}
        myPicture={myPicture}
        onClose={() => setSelectedRunner(null)}
      />
    </SafeAreaView>
  );
}

// Compact card: my rank (big, volt), my value for this ranking, the gap to
// the runner above, and my three main stats.
function YouCard({
  metric,
  mine,
  gap,
  stats,
}: {
  metric: RankMetric;
  mine: LeaderboardEntry | null;
  gap: { gap: number; rank: number } | null;
  stats: MyStats | null;
}) {
  let gapLine = 'Run a loop to get ranked';
  if (mine) {
    if (mine.rank === 1) {
      gapLine = "You're #1";
    } else if (gap) {
      const unit = metric === 'territories' ? ' territories' : '';
      gapLine = `${formatRankValue(metric, gap.gap)}${unit} to #${gap.rank}`;
    } else {
      gapLine = ' ';
    }
  }

  return (
    <Card style={styles.youCard}>
      <View style={styles.youTop}>
        <Text style={styles.youRank} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {formatRank(mine?.rank)}
        </Text>
        <View style={styles.youInfo}>
          <Text style={text.caption}>YOU</Text>
          <Text style={styles.youValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {mine ? formatRankValue(metric, mine.value) : '—'}
          </Text>
          <Text style={styles.youGap} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {gapLine}
          </Text>
        </View>
      </View>

      {stats && (
        <>
          <View style={styles.divider} />
          <View style={styles.miniRow}>
            <MiniStat label="LAND" amount={stats.totalAreaSquareMeters} format={(value) => formatRankValue('area', value)} />
            <MiniStat label="TERRITORIES" amount={stats.territoryCount} />
            <MiniStat label="DISTANCE" amount={stats.totalDistanceMeters} format={(value) => formatRankValue('distance', value)} />
          </View>
        </>
      )}
    </Card>
  );
}

// Replaces the YOU card when another neighbourhood is selected: the #1 runner
// there, with their numbers. Tap it to open the runner sheet.
function AreaLeaderCard({
  areaLabel,
  leader,
  loading,
  metric,
  myPicture,
  onOpen,
}: {
  areaLabel: string;
  leader: LeaderboardEntry | null;
  loading: boolean;
  metric: RankMetric;
  myPicture: string | null;
  onOpen: (entry: LeaderboardEntry) => void;
}) {
  const { state } = useRunnerStats(leader);

  if (loading) {
    return (
      <Card style={styles.leaderEmpty}>
        <ActivityIndicator size="large" color={colors.volt} />
      </Card>
    );
  }

  if (!leader) {
    return (
      <Card style={styles.leaderEmpty}>
        <Text style={styles.emptyText}>
          No runners here yet. Run a loop in {areaLabel} to be first.
        </Text>
      </Card>
    );
  }

  const ready = state.kind === 'ready' ? state.stats : null;
  const pictureUrl = ready ? ready.profilePictureUrl : leader.isMine ? myPicture : null;

  return (
    <Pressable
      onPress={() => onOpen(leader)}
      accessibilityRole="button"
      accessibilityLabel={`Area leader in ${areaLabel}: ${leader.name}, ${formatRankValue(metric, leader.value)}`}
    >
      <Card style={styles.leaderCard}>
        <View style={styles.leaderTop}>
          <View style={styles.leaderAvatar}>
            <RunnerAvatar
              name={ready?.name ?? leader.name}
              colorHex={ready?.colorHex ?? leader.colorHex}
              isMine={leader.isMine}
              pictureUrl={pictureUrl}
              size={64}
              crown
            />
          </View>
          <View style={styles.youInfo}>
            <Text style={text.caption} numberOfLines={1}>
              AREA LEADER
            </Text>
            <Text style={styles.leaderName} numberOfLines={1} ellipsizeMode="tail">
              {ready?.name ?? leader.name}
              {leader.isMine ? ' (you)' : ''}
            </Text>
            <Text style={styles.youGap} numberOfLines={1}>
              {areaLabel}
            </Text>
          </View>
        </View>

        <Text style={styles.leaderValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {formatRankValue(metric, leader.value)}
        </Text>

        {state.kind === 'loading' && <ActivityIndicator color={colors.volt} style={styles.leaderSpinner} />}

        {state.kind === 'private' && (
          <Text style={styles.leaderNote}>This profile is private.</Text>
        )}

        {state.kind === 'error' && (
          <Text style={styles.leaderNote}>Couldn&apos;t load this runner&apos;s stats.</Text>
        )}

        {ready && (
          <>
            <View style={styles.divider} />
            <View style={styles.miniRow}>
              <MiniStat label="LAND" amount={ready.totalAreaSquareMeters} format={(value) => formatRankValue('area', value)} />
              <MiniStat label="TERRITORIES" amount={ready.territoryCount} />
              <MiniStat label="DISTANCE" amount={ready.totalDistanceMeters} format={(value) => formatRankValue('distance', value)} />
              <MiniStat label="RUNS" amount={ready.completedRuns} />
            </View>
          </>
        )}
      </Card>
    </Pressable>
  );
}

function MiniStat({
  label,
  amount,
  format,
}: {
  label: string;
  amount: number;
  format?: (value: number) => string;
}) {
  return (
    <View style={styles.miniStat}>
      <CountUp
        value={amount}
        format={format}
        style={styles.miniValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      />
      <Text style={styles.miniLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {label}
      </Text>
    </View>
  );
}

// Row of small glass pills: "My area: <name>" first (selected by default),
// then "All Karachi", then the other neighbourhoods (mine is not listed twice).
// When I am outside every mapped area, or there is no GPS, it starts with
// "All Karachi". The selected pill is scrolled into view. The row spans the
// full screen width (its own padding), so nothing around it blocks the swipe.
function AreaPills({
  myArea,
  choice,
  onChange,
}: {
  myArea: Neighbourhood | null;
  choice: string;
  onChange: (choice: string) => void;
}) {
  const scrollRef = useRef<ScrollView>(null);
  // Left edge of each pill inside the row, from onLayout.
  const positions = useRef<Record<string, number>>({});

  // Without an area of my own, "mine" and "all" both mean All Karachi.
  const selected = choice === 'mine' && !myArea ? 'all' : choice;

  const pills = [
    ...(myArea ? [{ id: 'mine', label: `My area: ${myArea.label}` }] : []),
    { id: 'all', label: 'All Karachi' },
    ...NEIGHBOURHOODS.filter((item) => item.slug !== myArea?.slug).map((item) => ({
      id: item.slug,
      label: item.label,
    })),
  ];

  useEffect(() => {
    const x = positions.current[selected];
    if (x !== undefined) {
      scrollRef.current?.scrollTo({ x: Math.max(0, x - SCREEN_PADDING), animated: true });
    }
  }, [selected]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      style={styles.areaScroll}
      contentContainerStyle={styles.areaContent}
    >
      {pills.map((pill) => {
        const isSelected = pill.id === selected;
        return (
          <Pressable
            key={pill.id}
            onLayout={(event) => {
              positions.current[pill.id] = event.nativeEvent.layout.x;
            }}
            onPress={() => onChange(pill.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            style={[styles.areaPill, isSelected && styles.areaPillSelected]}
          >
            <Text
              style={[styles.areaText, isSelected && { color: colors.volt }]}
              numberOfLines={1}
            >
              {pill.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// Top 3 (board 15): 1st in the middle and tallest, 2nd left, 3rd right. With
// fewer than 3 runners only the ones that exist are shown.
const PODIUM_HEIGHTS = [112, 84, 64]; // 1st, 2nd, 3rd

function Podium({
  entries,
  metric,
  myPicture,
  onSelect,
}: {
  entries: LeaderboardEntry[];
  metric: RankMetric;
  myPicture: string | null;
  onSelect: (entry: LeaderboardEntry) => void;
}) {
  // Three equal columns that fit the screen, whatever its width.
  const { width } = useWindowDimensions();
  const columnWidth = Math.floor((width - SCREEN_PADDING * 2 - PODIUM_GAP * 2) / 3);

  // Left, middle, right = 2nd, 1st, 3rd.
  const places = [1, 0, 2]
    .filter((index) => index < entries.length)
    .map((index) => ({ entry: entries[index], index }));

  return (
    <View style={styles.podium}>
      {places.map(({ entry, index }) => {
        const first = index === 0;
        // 1st is volt; 2nd and 3rd use their palette colour.
        const color = first ? colors.volt : pickColor(entry.colorHex, entry.name, territoryColors);
        return (
          <Pressable
            key={`${entry.rank}-${entry.name}-${entry.colorHex}`}
            style={[styles.podiumColumn, { width: columnWidth }]}
            onPress={() => onSelect(entry)}
            accessibilityRole="button"
            accessibilityLabel={`Rank ${entry.rank}, ${entry.name}, ${formatRankValue(metric, entry.value)}`}
          >
            <View style={first ? styles.crownSpace : undefined}>
              <RunnerAvatar
                name={entry.name}
                colorHex={entry.colorHex}
                isMine={entry.isMine}
                pictureUrl={entry.isMine ? myPicture : null}
                size={first ? 68 : 56}
                color={color}
                crown={first}
              />
            </View>
            <Text style={styles.podiumName} numberOfLines={1} ellipsizeMode="tail">
              {entry.name}
              {entry.isMine ? ' (you)' : ''}
            </Text>
            <Text
              style={[styles.podiumValue, first && { color: colors.volt }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {formatRankValue(metric, entry.value)}
            </Text>
            <RisingBlock
              height={PODIUM_HEIGHTS[index]}
              delayMs={(2 - index) * 120}
              style={[styles.podiumBlock, first && { backgroundColor: colors.forest }]}
            >
              <Text
                style={styles.podiumRank}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {entry.rank}
              </Text>
            </RisingBlock>
          </Pressable>
        );
      })}
    </View>
  );
}

// A podium block that grows from the ground to its height (3rd, 2nd, then 1st).
// With "reduce motion" it is full height at once.
function RisingBlock({
  height,
  delayMs,
  style,
  children,
}: {
  height: number;
  delayMs: number;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduceMotion = useReduceMotion();
  const grown = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      grown.setValue(1);
      return;
    }
    const animation = Animated.timing(grown, {
      toValue: 1,
      duration: 450,
      delay: delayMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // height cannot run on the native driver
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, delayMs, grown]);

  return (
    <Animated.View
      style={[style, { height: grown.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}
    >
      {children}
    </Animated.View>
  );
}

function RankRow({
  entry,
  metric,
  myPicture,
  onSelect,
}: {
  entry: LeaderboardEntry;
  metric: RankMetric;
  myPicture: string | null;
  onSelect: (entry: LeaderboardEntry) => void;
}) {
  return (
    <Pressable
      style={[styles.row, entry.isMine && styles.rowMine]}
      onPress={() => onSelect(entry)}
      accessibilityRole="button"
      accessibilityLabel={`Rank ${entry.rank}, ${entry.name}, ${formatRankValue(metric, entry.value)}`}
    >
      <Text
        style={[styles.rank, entry.rank <= 3 && styles.rankTop]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {entry.rank}
      </Text>
      <RunnerAvatar
        name={entry.name}
        colorHex={entry.colorHex}
        isMine={entry.isMine}
        pictureUrl={entry.isMine ? myPicture : null}
      />
      <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">
        {entry.name}
        {entry.isMine ? '  (you)' : ''}
      </Text>
      <Text
        style={styles.rowValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {formatRankValue(metric, entry.value)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  // No side padding here: the neighbourhood row needs the full width, and the
  // other blocks use `padded`.
  content: {
    paddingTop: SCREEN_PADDING,
    paddingBottom: 40,
  },
  padded: {
    paddingHorizontal: SCREEN_PADDING,
  },
  center: {
    flex: 1,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  // Board .disp heading.
  heading: {
    ...text.display,
    fontSize: 34,
    lineHeight: 38,
    marginBottom: 16,
  },
  sectionTitle: {
    ...text.caption,
    marginTop: 28,
    marginBottom: 12,
  },
  areaScroll: {
    flexGrow: 0,
    marginTop: 12,
    marginBottom: 16,
  },
  areaContent: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 8,
  },
  areaPill: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.panelGlass,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
  },
  areaPillSelected: {
    borderColor: colors.volt,
  },
  areaText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    letterSpacing: 0.36,
    color: colors.text2,
  },
  areaNote: {
    ...text.body,
    fontSize: 12,
    color: colors.text2,
    marginBottom: 12,
  },
  card: {
    padding: 20,
    marginBottom: 12,
  },
  listCard: {
    paddingVertical: 4,
    marginBottom: 12,
  },
  podium: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: PODIUM_GAP,
    marginBottom: 12,
  },
  podiumColumn: {
    alignItems: 'center',
  },
  // Room for the crown above the 1st-place avatar.
  crownSpace: {
    marginTop: 18,
  },
  podiumName: {
    width: '100%',
    textAlign: 'center',
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.chalk,
    marginTop: 8,
  },
  podiumValue: {
    ...text.number,
    width: '100%',
    textAlign: 'center',
    fontSize: 14,
    color: colors.text2,
    marginTop: 2,
    marginBottom: 8,
  },
  podiumBlock: {
    alignSelf: 'stretch',
    overflow: 'hidden', // the rank number stays inside while the block rises
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  podiumRank: {
    ...text.number,
    fontSize: 32,
    color: colors.text2,
  },
  youCard: {
    padding: 16,
    marginBottom: 12,
  },
  youTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  youRank: {
    ...text.number,
    width: 84,
    fontSize: 44,
    lineHeight: 50,
    color: colors.volt,
  },
  youInfo: {
    flex: 1,
    minWidth: 0,
  },
  leaderCard: {
    padding: 16,
    marginBottom: 12,
  },
  leaderEmpty: {
    padding: 20,
    marginBottom: 12,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  // Room above the avatar for the crown.
  leaderAvatar: {
    marginTop: 18,
  },
  leaderName: {
    fontFamily: fonts.bodySemi,
    fontSize: 17,
    color: colors.chalk,
    marginTop: 2,
  },
  leaderValue: {
    ...text.number,
    fontSize: 34,
    lineHeight: 40,
    color: colors.volt,
    marginTop: 12,
  },
  leaderSpinner: {
    marginTop: 12,
  },
  leaderNote: {
    ...text.body,
    fontSize: 13,
    color: colors.text2,
    marginTop: 8,
  },
  youValue: {
    ...text.number,
    fontSize: 20,
    marginTop: 2,
  },
  youGap: {
    ...text.body,
    fontSize: 13,
    color: colors.text2,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: 14,
  },
  miniRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniStat: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  miniValue: {
    ...text.number,
    width: '100%',
    textAlign: 'center',
    fontSize: 16,
    marginBottom: 2,
  },
  miniLabel: {
    ...text.caption,
    width: '100%',
    textAlign: 'center',
    fontSize: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radius.card,
  },
  // My row stands out with a volt outline.
  rowMine: {
    backgroundColor: colors.raised,
    borderColor: colors.volt,
  },
  rank: {
    ...text.number,
    width: 28,
    fontSize: 16,
    color: colors.text2,
  },
  rankTop: {
    color: colors.volt,
  },
  name: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: colors.chalk,
  },
  rowValue: {
    ...text.number,
    maxWidth: '40%',
    textAlign: 'right',
    fontSize: 15,
  },
  emptyText: {
    ...text.body,
    color: colors.text2,
    textAlign: 'center',
  },
  inlineError: {
    ...text.body,
    fontSize: 12,
    color: colors.danger,
    marginBottom: 10,
  },
  retryButton: {
    marginTop: 20,
    alignSelf: 'stretch',
  },
  errorText: {
    ...text.body,
    color: colors.danger,
    textAlign: 'center',
    marginTop: 12,
  },
});
