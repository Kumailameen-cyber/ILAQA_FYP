// Welcome (board 02-04): shown whenever nobody is signed in (first launch,
// after sign-out, after deleting the account). Three photo slides: swipe
// left/right, or they move on by themselves every 5 seconds (paused while a
// finger is on them, off with "reduce motion"). The photo fills the top of
// the screen and fades to black behind the text.
// SIGN UP opens Sign up (onCreateAccount), LOG IN opens Log in; both stay on
// every slide. Every slide's text block has the same size and position.
// Profile's "How it works" opens the same slides with onClose: then a single
// CLOSE button replaces the two account buttons.

import { useEffect, useRef, useState } from 'react';
import {
  Image,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PixelRatio,
  ScrollView,
  StyleSheet,
  Text,
  TextLayoutEventData,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Logo, Pill } from '../components/ui';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { colors, sizes, text } from '../theme/tokens';

type Slide = {
  image: ImageSourcePropType;
  imageLabel: string;
  // Two lines at most; the volt underline goes under the last word.
  title: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    image: require('../assets/welcome/track.jpg'),
    imageLabel: 'A runner on a city street at night',
    title: 'Your city\nis the field.',
    body: 'Turn closed-loop runs into territory and climb the Karachi ranks.',
  },
  {
    image: require('../assets/welcome/night.jpg'),
    imageLabel: 'A runner on an open road',
    title: 'Run a loop.\nOwn the block.',
    body: 'Close a loop around a block and the land inside becomes yours.',
  },
  {
    image: require('../assets/welcome/mazar.jpg'),
    imageLabel: 'The Mazar-e-Quaid in Karachi',
    title: 'Hold it.\nOr lose it.',
    body: 'Your land is shielded for 3 days after a run. Keep running to keep it.',
  },
];

// The dark fade is a stretched PNG laid over the photo (no gradient package).
const FADE_PHOTO = require('../assets/welcome/fade-photo.png');

const AUTO_MS = 5000;
const DOTS_HEIGHT = 6;
const DOTS_GAP = 28; // dots to the first button
const TEXT_GAP = 24; // text block to the dots
const PHOTO_SHARE = 0.68; // the photo covers this much of the screen height
const TITLE_LINES = 2;
const BODY_LINES = 3;
const BODY_MAX_SCALE = 1.3;
const UNDERLINE_ROOM = 10; // space under the title for the volt underline
const LONGEST_TITLE_LINE = 14; // characters, "OWN THE BLOCK."

type WelcomeScreenProps =
  | { onCreateAccount: () => void; onLogIn: () => void; onClose?: undefined }
  | { onClose: () => void; onCreateAccount?: undefined; onLogIn?: undefined };

export default function WelcomeScreen({ onCreateAccount, onLogIn, onClose }: WelcomeScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const listRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const [touching, setTouching] = useState(false);
  // Bumped after every swipe so the 5 s wait starts again from zero.
  const [cycle, setCycle] = useState(0);

  // Buttons + dots block at the bottom; the slide text sits just above it.
  const buttonsHeight = onClose ? sizes.buttonHeight : sizes.buttonHeight * 2 + 12;
  const footerHeight = insets.bottom + 24 + buttonsHeight + DOTS_GAP + DOTS_HEIGHT;
  const textBottom = footerHeight + TEXT_GAP;

  // One title size for all slides, from the width, so the longest line fits;
  // adjustsFontSizeToFit is the safety net. The title never grows with the
  // phone's font size (it shrinks to fit instead); the body grows up to 1.3x
  // and its box grows with it, so nothing overlaps.
  const titleSize = Math.min(
    44,
    Math.floor((width - sizes.screenPadding * 2) / (LONGEST_TITLE_LINE * 0.68))
  );
  const bodyScale = Math.min(PixelRatio.getFontScale(), BODY_MAX_SCALE);
  const bodySize = height < 700 ? 15 : 16; // small phones
  const bodyLine = Math.round(bodySize * 1.45 * bodyScale);

  useEffect(() => {
    if (reduceMotion || touching) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % SLIDES.length;
      listRef.current?.scrollTo({ x: next * width, animated: true });
      setIndex(next);
    }, AUTO_MS);
    return () => clearTimeout(timer);
  }, [index, cycle, touching, reduceMotion, width]);

  const onSwipeEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(event.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, page)));
    setCycle((value) => value + 1);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <ScrollView
        ref={listRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setTouching(true)}
        onMomentumScrollEnd={onSwipeEnd}
        // The finger is off: start the 5 s wait again (a drag that stays on
        // the same page may give no momentum event).
        onScrollEndDrag={() => {
          setTouching(false);
          setCycle((value) => value + 1);
        }}
      >
        {SLIDES.map((slide, slideIndex) => (
          <View key={slideIndex} style={{ width, height }}>
            <SlideBackground slide={slide} width={width} height={Math.round(height * PHOTO_SHARE)} />
            <View
              style={[styles.textBlock, { bottom: textBottom }]}
              accessible
              accessibilityLabel={`${slide.title.replace(/\n/g, ' ')} ${slide.body}`}
            >
              <Text style={styles.caption} maxFontSizeMultiplier={1.2}>
                Run. Explore. Own.
              </Text>
              <SlideTitle title={slide.title} size={titleSize} />
              <Text
                style={[
                  styles.body,
                  { fontSize: bodySize, lineHeight: bodyLine, height: bodyLine * BODY_LINES },
                ]}
                numberOfLines={BODY_LINES}
                maxFontSizeMultiplier={BODY_MAX_SCALE}
              >
                {slide.body}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.topBar, { top: insets.top + 24 }]} pointerEvents="none">
        <Logo />
        <Pill label="Karachi" />
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, dot) => (
            <View key={dot} style={[styles.dot, dot === index && styles.dotActive]} />
          ))}
        </View>
        {onClose ? (
          <Button label="CLOSE" onPress={onClose} />
        ) : (
          <>
            <Button
              label="SIGN UP"
              onPress={onCreateAccount}
              icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
              iconAfter
            />
            <Button label="LOG IN" variant="secondary" onPress={onLogIn} style={styles.logIn} />
          </>
        )}
      </View>
    </View>
  );
}

// The photo in the top part of the slide (cover) with the dark fade on it.
function SlideBackground({ slide, width, height }: { slide: Slide; width: number; height: number }) {
  const box = { position: 'absolute' as const, left: 0, top: 0, width, height };
  return (
    <>
      <Image
        source={slide.image}
        style={box}
        resizeMode="cover"
        accessible
        accessibilityRole="image"
        accessibilityLabel={slide.imageLabel}
      />
      <Image
        source={FADE_PHOTO}
        style={box}
        resizeMode="stretch"
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </>
  );
}

// The title (two lines at most, shrinks to fit) with a volt underline under
// its last word. The box is two lines high on every slide, so the text under
// it does not move. The underline is placed from the measured last line, by
// the share of its characters that the last word takes.
function SlideTitle({ title, size }: { title: string; size: number }) {
  const [underline, setUnderline] = useState<{ left: number; top: number; width: number } | null>(null);
  const lineHeight = size;

  const onTextLayout = (event: { nativeEvent: TextLayoutEventData }) => {
    const lines = event.nativeEvent.lines;
    const last = lines[lines.length - 1];
    if (!last) return;
    const lineText = last.text.trim();
    const word = lineText.split(' ').pop() ?? '';
    if (!lineText || !word) return;
    const width = (last.width * word.length) / lineText.length;
    setUnderline({
      left: last.x + last.width - width,
      top: last.y + last.height - 1,
      width,
    });
  };

  return (
    <View style={[styles.titleBox, { height: lineHeight * TITLE_LINES + UNDERLINE_ROOM }]}>
      <Text
        style={[styles.title, { fontSize: size, lineHeight }]}
        numberOfLines={TITLE_LINES}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        maxFontSizeMultiplier={1}
        onTextLayout={onTextLayout}
      >
        {title}
      </Text>
      {underline && <View style={[styles.underline, underline]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  topBar: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textBlock: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
  },
  caption: {
    ...text.caption,
    color: colors.volt,
    fontSize: 12,
    letterSpacing: 1.7,
  },
  titleBox: { marginTop: 10 },
  title: { ...text.display, textTransform: 'uppercase' },
  underline: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.volt,
  },
  body: {
    ...text.body,
    color: colors.text2,
    marginTop: 12,
    maxWidth: 330,
  },
  footer: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
    bottom: 0,
  },
  dots: { flexDirection: 'row', gap: 8, marginBottom: DOTS_GAP },
  dot: {
    width: 8,
    height: DOTS_HEIGHT,
    borderRadius: 3,
    backgroundColor: colors.borderStrong,
  },
  dotActive: { width: 24, backgroundColor: colors.volt },
  logIn: { marginTop: 12 },
});
