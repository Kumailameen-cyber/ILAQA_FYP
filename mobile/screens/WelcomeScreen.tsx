// Welcome (board 02-04): shown whenever nobody is signed in (first launch,
// after sign-out, after deleting the account). Three slides with the board's
// pictures: swipe left/right, or they move on by themselves every 5 seconds
// (paused while a finger is on them, off with "reduce motion").
// CREATE ACCOUNT opens Sign up, LOG IN opens Log in; both stay on every slide.
// Profile's "How it works" opens the same slides with onClose: then a single
// CLOSE button replaces the two account buttons.

import { useEffect, useRef, useState } from 'react';
import {
  Image,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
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
  // photo: picture in the top part of the screen (board 02, 03)
  // map: picture behind the whole screen (board 04)
  kind: 'photo' | 'map';
  image: ImageSourcePropType;
  imageLabel: string;
  caption?: boolean; // "RUN | EXPLORE | OWN"
  underline?: boolean; // volt stroke under the title
  title: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    kind: 'photo',
    image: require('../assets/welcome/track.jpg'),
    imageLabel: 'Aerial view of a runner on a red track',
    caption: true,
    underline: true,
    title: 'Your city\nis the\nfield.',
    body: 'Turn your runs into territory. Build your streak, protect your zone, and climb Karachi.',
  },
  {
    kind: 'photo',
    image: require('../assets/welcome/night.jpg'),
    imageLabel: 'Runner sprinting through city lights at night',
    title: 'Run a loop.\nOwn the block.',
    body: 'Finish near where you started and the land inside is yours on the city map.',
  },
  {
    kind: 'map',
    image: require('../assets/welcome/map.jpg'),
    imageLabel: 'A block on the Karachi map filled in volt, shielded for 3 days',
    title: 'Hold it.\nOr lose it.',
    body: 'New land is shielded for 3 days. Keep running to keep it. Your live location is never public.',
  },
];

// Dark fades drawn as stretched PNGs (no gradient package needed).
const FADE_PHOTO = require('../assets/welcome/fade-photo.png');
const FADE_MAP = require('../assets/welcome/fade-map.png');

const AUTO_MS = 5000;
const PHOTO_SHARE = 0.52; // the photo covers the top 52% (440 of 844 on the board)
const DOTS_HEIGHT = 6;
const DOTS_GAP = 28; // dots to the first button
const TEXT_GAP = 24; // text to the dots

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

  // Titles shrink a little on narrow phones so "YOUR CITY" fits on one line.
  const bigTitle = Math.min(50, Math.floor(width * 0.125));
  const smallTitle = Math.min(46, Math.floor(width * 0.116));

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
            <SlideBackground slide={slide} width={width} height={height} />
            <View
              style={[styles.textBlock, { bottom: textBottom }]}
              accessible
              accessibilityLabel={`${slide.title.replace(/\n/g, ' ')} ${slide.body}`}
            >
              {slide.caption && (
                <Text style={styles.caption}>
                  RUN <Text style={styles.captionBar}>|</Text> EXPLORE{' '}
                  <Text style={styles.captionBar}>|</Text> OWN
                </Text>
              )}
              <Text
                style={[
                  styles.title,
                  slide.caption && styles.titleAfterCaption,
                  {
                    fontSize: slideIndex === 0 ? bigTitle : smallTitle,
                    lineHeight: (slideIndex === 0 ? bigTitle : smallTitle) * 0.96,
                  },
                ]}
              >
                {slide.title}
              </Text>
              {slide.underline && <View style={styles.underline} />}
              <Text style={styles.body}>{slide.body}</Text>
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
              label="CREATE ACCOUNT"
              onPress={onCreateAccount}
              icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
            />
            <Button
              label="LOG IN"
              variant="secondary"
              onPress={onLogIn}
              style={styles.logIn}
              icon={<Ionicons name="arrow-forward" size={20} color={colors.chalk} />}
            />
          </>
        )}
      </View>
    </View>
  );
}

function SlideBackground({ slide, width, height }: { slide: Slide; width: number; height: number }) {
  const boxHeight = slide.kind === 'photo' ? Math.round(height * PHOTO_SHARE) : height;
  const box = { position: 'absolute' as const, left: 0, top: 0, width, height: boxHeight };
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
        source={slide.kind === 'photo' ? FADE_PHOTO : FADE_MAP}
        style={box}
        resizeMode="stretch"
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </>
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
    color: colors.chalk,
    fontSize: 12,
    letterSpacing: 1.7,
  },
  captionBar: { color: colors.volt },
  title: { ...text.display, textTransform: 'uppercase' },
  titleAfterCaption: { marginTop: 14 },
  underline: {
    width: '58%',
    height: 5,
    borderRadius: 3,
    marginTop: 10,
    marginLeft: 22,
    backgroundColor: colors.volt,
    transform: [{ rotate: '-1deg' }],
  },
  body: {
    ...text.body,
    color: colors.chalk,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 18,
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
