// Welcome slides (board 02-04): three slides shown once, before the first
// Login. NEXT moves on, SKIP leaves at once; the last slide's button says
// GET STARTED. Each slide has a small illustration drawn with Views and
// icons (no photos), all in the same frame and size:
//   1. a block with a volt dashed loop drawing itself around it and a runner
//   2. the same block filled in volt with the owner badge (crown) in the middle
//   3. the filled block with a shield and a "3 days" chip
// The frame size comes from the free space above the text, so nothing is cut
// off on a small phone. With "reduce motion" on, the art shows finished.

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Logo, Pill } from '../components/ui';
import FadeIn from '../components/ui/FadeIn';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { colors, sizes, text } from '../theme/tokens';

type Art = 'loop' | 'own' | 'shield';

type Slide = {
  art: Art;
  caption?: string;
  title: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    art: 'loop',
    caption: 'Run  |  Explore  |  Own',
    title: 'Your city\nis the\nfield.',
    body: 'Turn your runs into territory. Build your streak, protect your zone, and climb Karachi.',
  },
  {
    art: 'own',
    title: 'Run a loop.\nOwn the block.',
    body: 'Finish near where you started and the land inside is yours on the city map.',
  },
  {
    art: 'shield',
    title: 'Hold it.\nOr lose it.',
    body: 'New land is shielded for 3 days. Keep running to keep it. Your live location is never public.',
  },
];

// Space taken by everything under the text block (fixed heights).
const DOTS_BLOCK = 24 + 6 + 28; // dots margin top + dot + margin bottom
const BUTTONS_BLOCK = sizes.buttonHeight + sizes.buttonHeight + 12; // NEXT + SKIP
const TOP_BAR_GAP = 24; // safe area to the logo row
const ART_GAP = 16; // clear space above and below the art
const ART_MAX = 280;
const ART_MIN = 80; // below this the art is left out rather than squeezed

const VOLT_FILL = 'rgba(212,255,0,0.16)'; // owned land, like the map

type WelcomeScreenProps = {
  onFinish: () => void;
};

export default function WelcomeScreen({ onFinish }: WelcomeScreenProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  // Height of the tallest text block of the three slides, measured once from
  // hidden copies, so the art is the same size on every slide.
  const [textHeights, setTextHeights] = useState<number[]>([]);
  const measured = textHeights.filter((h) => h > 0).length === SLIDES.length;
  const tallestText = measured ? Math.max(...textHeights) : 0;

  const topReserved = insets.top + TOP_BAR_GAP + sizes.pillHeight + ART_GAP;
  const bottomReserved =
    insets.bottom + 24 + BUTTONS_BLOCK + DOTS_BLOCK + tallestText + ART_GAP;
  const free = window.height - topReserved - bottomReserved;
  const artSize = Math.floor(Math.min(free, window.width * 0.68, ART_MAX));
  const showArt = measured && artSize >= ART_MIN;
  const artTop = topReserved + Math.max(0, (free - artSize) / 2);

  const onTextLayout = (slideIndex: number) => (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    setTextHeights((prev) => {
      if (prev[slideIndex] === height) return prev;
      const next = [...prev];
      next[slideIndex] = height;
      return next;
    });
  };

  return (
    <View style={styles.screen}>
      {showArt && (
        // key replays the fade and the art's own motion for each slide
        <FadeIn
          key={index}
          durationMs={250}
          style={[styles.artWrap, { top: artTop, height: artSize }]}
        >
          <View
            style={{ width: artSize, height: artSize }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {slide.art === 'loop' && <LoopArt size={artSize} />}
            {slide.art === 'own' && <OwnArt size={artSize} />}
            {slide.art === 'shield' && <ShieldArt size={artSize} />}
          </View>
        </FadeIn>
      )}

      <View style={[styles.topBar, { top: insets.top + TOP_BAR_GAP }]}>
        <Logo />
        <Pill label="Karachi" />
      </View>

      {/* Hidden copies of the three text blocks, only for measuring. */}
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {SLIDES.map((item, slideIndex) => (
          <View key={slideIndex} style={styles.measureItem} onLayout={onTextLayout(slideIndex)}>
            <SlideText slide={item} first={slideIndex === 0} />
          </View>
        ))}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <FadeIn key={`text-${index}`} style={styles.textBlock} durationMs={250}>
          <SlideText slide={slide} first={index === 0} />
        </FadeIn>

        <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, dot) => (
            <View key={dot} style={[styles.dot, dot === index && styles.dotActive]} />
          ))}
        </View>

        <Button
          label={last ? 'GET STARTED' : 'NEXT'}
          onPress={last ? onFinish : () => setIndex(index + 1)}
          icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
        />
        {/* Same height on every slide so the layout does not jump. */}
        {last ? (
          <View style={styles.skipSpace} />
        ) : (
          <Button label="SKIP" variant="secondary" onPress={onFinish} style={styles.skip} />
        )}
      </View>
    </View>
  );
}

function SlideText({ slide, first }: { slide: Slide; first: boolean }) {
  return (
    <>
      {!!slide.caption && <Text style={styles.caption}>{slide.caption}</Text>}
      <Text style={[styles.title, !first && styles.titleSmall]}>{slide.title}</Text>
      <Text style={styles.body}>{slide.body}</Text>
    </>
  );
}

// ---------------------------------------------------------------------------
// Shared geometry: every illustration uses the same square frame `size`, the
// same block in the middle and (slide 1) the same loop around it.

function blockRect(size: number) {
  const inset = size * 0.22;
  return { left: inset, top: inset, side: size - inset * 2, radius: size * 0.1 };
}

function loopRect(size: number) {
  const inset = size * 0.08;
  return { left: inset, top: inset, side: size - inset * 2, radius: size * 0.2 };
}

type PathPoint = { x: number; y: number; angle: number };

// A point on a rounded square, `distance` along its edge, going clockwise
// from the start of the top edge. `angle` is the direction of travel.
function pointOnRoundedSquare(
  left: number,
  top: number,
  side: number,
  r: number,
  distance: number
): PathPoint {
  const straight = side - 2 * r;
  const arc = (Math.PI * r) / 2;
  const total = 4 * (straight + arc);
  let s = ((distance % total) + total) % total;

  // Corner centres: top-right, bottom-right, bottom-left, top-left.
  const centres = [
    { x: left + side - r, y: top + r },
    { x: left + side - r, y: top + side - r },
    { x: left + r, y: top + side - r },
    { x: left + r, y: top + r },
  ];
  // Start of each straight edge: top, right, bottom, left.
  const starts = [
    { x: left + r, y: top },
    { x: left + side, y: top + r },
    { x: left + side - r, y: top + side },
    { x: left, y: top + side - r },
  ];
  const directions = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];

  for (let edge = 0; edge < 4; edge++) {
    const base = (edge * Math.PI) / 2;
    if (s <= straight) {
      return {
        x: starts[edge].x + directions[edge].x * s,
        y: starts[edge].y + directions[edge].y * s,
        angle: base,
      };
    }
    s -= straight;
    if (s <= arc) {
      const a = base + s / r;
      return {
        x: centres[edge].x + r * Math.sin(a),
        y: centres[edge].y - r * Math.cos(a),
        angle: a,
      };
    }
    s -= arc;
  }
  return { x: starts[0].x, y: starts[0].y, angle: 0 };
}

function useArtProgress(durationMs: number, spring = false) {
  const reduceMotion = useReduceMotion();
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      value.stopAnimation();
      value.setValue(1);
      return;
    }
    const animation = spring
      ? Animated.spring(value, {
          toValue: 1,
          friction: 5,
          tension: 120,
          useNativeDriver: true,
        })
      : Animated.timing(value, {
          toValue: 1,
          duration: durationMs,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        });
    // A short wait so the motion starts after the slide has faded in.
    const sequence = Animated.sequence([Animated.delay(200), animation]);
    sequence.start();
    return () => sequence.stop();
  }, [reduceMotion, durationMs, spring, value]);

  return value;
}

// The block as plain outline (slide 1) or owned land (slides 2 and 3).
function Block({ size, owned, fill }: { size: number; owned: boolean; fill?: Animated.Value }) {
  const block = blockRect(size);
  const frame = {
    position: 'absolute' as const,
    left: block.left,
    top: block.top,
    width: block.side,
    height: block.side,
    borderRadius: block.radius,
  };
  if (!owned) {
    return (
      <View
        style={[
          frame,
          { borderWidth: 2, borderColor: colors.borderStrong, backgroundColor: colors.surface },
        ]}
      />
    );
  }
  return (
    <>
      <Animated.View
        style={[frame, { backgroundColor: VOLT_FILL, opacity: fill ?? 1 }]}
      />
      <View style={[frame, { borderWidth: 2, borderColor: colors.volt }]} />
    </>
  );
}

// Slide 1: the loop draws itself (dash by dash) around the block, starting
// and ending at the runner, like the loading screen's ring.
const DASH_COUNT = 26;

function LoopArt({ size }: { size: number }) {
  const progress = useArtProgress(1400);
  const loop = loopRect(size);
  const straight = loop.side - 2 * loop.radius;
  const total = 4 * (straight + (Math.PI * loop.radius) / 2);
  // The runner sits at the middle of the bottom edge.
  const runnerAt = 2 * (straight + (Math.PI * loop.radius) / 2) + straight / 2;
  const runnerSize = Math.round(size * 0.16);
  const gap = runnerSize * 0.75; // dashes stop short of the runner on both sides
  const step = (total - 2 * gap) / (DASH_COUNT - 1);
  const dashLength = Math.max(6, size * 0.05);
  const runner = pointOnRoundedSquare(loop.left, loop.top, loop.side, loop.radius, runnerAt);

  return (
    <>
      <Block size={size} owned={false} />
      {Array.from({ length: DASH_COUNT }, (_, i) => {
        const point = pointOnRoundedSquare(
          loop.left,
          loop.top,
          loop.side,
          loop.radius,
          runnerAt + gap + i * step
        );
        const opacity = progress.interpolate({
          inputRange: [i / DASH_COUNT, (i + 1) / DASH_COUNT],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={i}
            style={[
              styles.dash,
              {
                width: dashLength,
                left: point.x - dashLength / 2,
                top: point.y - 1.5,
                opacity,
                transform: [{ rotate: `${point.angle}rad` }],
              },
            ]}
          />
        );
      })}
      <View
        style={[
          styles.runner,
          {
            width: runnerSize,
            height: runnerSize,
            borderRadius: runnerSize / 2,
            left: runner.x - runnerSize / 2,
            top: runner.y - runnerSize / 2,
          },
        ]}
      >
        <Ionicons name="walk" size={Math.round(runnerSize * 0.62)} color={colors.onVolt} />
      </View>
    </>
  );
}

// Slide 2: the block fills in volt and shows my owner badge with the crown,
// in the map badge's style (volt circle for my own land, crown on top).
function OwnArt({ size }: { size: number }) {
  const fill = useArtProgress(700);
  const badge = Math.round(size * 0.2);
  const crown = Math.round(badge * 0.5);
  const centre = size / 2;
  return (
    <>
      <Block size={size} owned fill={fill} />
      <View
        style={[
          styles.badge,
          {
            width: badge,
            height: badge,
            borderRadius: badge / 2,
            left: centre - badge / 2,
            top: centre - badge / 2,
          },
        ]}
      >
        <Ionicons name="person" size={Math.round(badge * 0.5)} color={colors.onVolt} />
      </View>
      <View
        style={[
          styles.crown,
          {
            width: crown,
            height: crown,
            left: centre - crown / 2,
            top: centre - badge / 2 - crown + crown * 0.25,
          },
        ]}
      >
        <MaterialCommunityIcons name="crown" size={crown} color={colors.volt} style={styles.crownIcon} />
      </View>
    </>
  );
}

// Slide 3: the owned block with a shield that pops in, and a "3 days" chip
// sitting on the block's bottom edge.
function ShieldArt({ size }: { size: number }) {
  const pop = useArtProgress(0, true);
  const block = blockRect(size);
  const shield = Math.round(size * 0.26);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const opacity = pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] });
  return (
    <>
      <Block size={size} owned />
      <Animated.View
        style={[
          styles.centred,
          {
            left: 0,
            right: 0,
            top: size / 2 - shield / 2 - sizes.chipHeight * 0.25,
            height: shield,
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <Ionicons name="shield-checkmark" size={shield} color={colors.volt} />
      </Animated.View>
      <View
        style={[
          styles.centred,
          { left: 0, right: 0, top: block.top + block.side - sizes.chipHeight / 2 },
        ]}
      >
        <Chip label="3 days" icon="time-outline" />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  artWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    flex: 0,
    alignItems: 'center',
  },
  topBar: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  measure: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
    top: 0,
    opacity: 0,
  },
  measureItem: { position: 'absolute', left: 0, right: 0, top: 0 },
  bottom: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
    bottom: 0,
  },
  textBlock: { flex: 0 },
  caption: { ...text.caption, color: colors.chalk, letterSpacing: 1.7, fontSize: 12 },
  title: { ...text.display, fontSize: 50, lineHeight: 48, marginTop: 14 },
  titleSmall: { fontSize: 46, lineHeight: 44, marginTop: 0 },
  body: {
    ...text.body,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 18,
    maxWidth: 320,
  },
  dots: { flexDirection: 'row', gap: 8, marginTop: 24, marginBottom: 28 },
  dot: {
    width: 8,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.borderStrong,
  },
  dotActive: { width: 24, backgroundColor: colors.volt },
  skip: { marginTop: 12 },
  skipSpace: { height: sizes.buttonHeight + 12 },
  dash: {
    position: 'absolute',
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.volt,
  },
  runner: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.volt,
    borderWidth: 3,
    borderColor: colors.ink,
  },
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.volt,
    borderWidth: 2,
    borderColor: colors.volt,
  },
  crown: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Dark halo so the crown reads on the volt fill, as on the map badge.
  crownIcon: {
    textShadowColor: colors.ink,
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
  centred: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
