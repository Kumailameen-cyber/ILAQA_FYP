// Welcome slides (board 02-04): three slides shown once, before the first
// Login. NEXT moves on, SKIP leaves at once; the last slide's button says
// GET STARTED. Each slide has an icon in a circle (no photos). The slide
// changes with a short fade.

import { ComponentProps, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Logo, Pill } from '../components/ui';
import FadeIn from '../components/ui/FadeIn';
import { colors, fonts, radius, sizes, text } from '../theme/tokens';

type Slide = {
  icon: ComponentProps<typeof Ionicons>['name'];
  caption?: string;
  title: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    icon: 'walk-outline',
    caption: 'Run  |  Explore  |  Own',
    title: 'Your city\nis the\nfield.',
    body: 'Turn your runs into territory. Build your streak, protect your zone, and climb Karachi.',
  },
  {
    icon: 'repeat-outline',
    title: 'Run a loop.\nOwn the block.',
    body: 'Finish near where you started and the land inside is yours on the city map.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Hold it.\nOr lose it.',
    body: 'New land is shielded for 3 days. Keep running to keep it. Your live location is never public.',
  },
];

type WelcomeScreenProps = {
  onFinish: () => void;
};

export default function WelcomeScreen({ onFinish }: WelcomeScreenProps) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  return (
    <View style={styles.screen}>
      {/* key replays the fade for each slide */}
      <FadeIn key={index} style={StyleSheet.absoluteFill} durationMs={250}>
        <View style={styles.iconWrap}>
          <View style={styles.iconCircle}>
            <Ionicons name={slide.icon} size={56} color={colors.volt} />
          </View>
        </View>
      </FadeIn>

      <View style={[styles.topBar, { top: insets.top + 24 }]}>
        <Logo />
        <Pill label="Karachi" />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <FadeIn key={`text-${index}`} style={styles.textBlock} durationMs={250}>
          {!!slide.caption && <Text style={styles.caption}>{slide.caption}</Text>}
          <Text style={[styles.title, index > 0 && styles.titleSmall]}>{slide.title}</Text>
          <Text style={styles.body}>{slide.body}</Text>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  iconWrap: {
    position: 'absolute',
    top: 120,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  iconCircle: {
    width: 128,
    height: 128,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  topBar: {
    position: 'absolute',
    left: sizes.screenPadding,
    right: sizes.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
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
});
