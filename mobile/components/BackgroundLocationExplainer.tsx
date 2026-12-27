// Background-location explainer (board 08). Shown once before the first
// START, so the runner knows why Android is about to ask for location "all
// the time". CONTINUE hands over to the normal start (which opens the system
// prompt); NOT NOW cancels the start. It does not ask for anything itself.

import { Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './ui';
import FadeIn from './ui/FadeIn';
import { colors, radius, sizes, text } from '../theme/tokens';

type BackgroundLocationExplainerProps = {
  visible: boolean;
  onContinue: () => void;
  onNotNow: () => void;
};

const POINTS = [
  'Records your route while your phone is locked',
  'Only during a run you start, stops when you finish',
  'Never shown live to anyone',
];

export default function BackgroundLocationExplainer({
  visible,
  onContinue,
  onNotNow,
}: BackgroundLocationExplainerProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onNotNow}>
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <FadeIn style={styles.body} durationMs={300}>
          <View style={styles.iconCircle}>
            <Ionicons name="phone-portrait-outline" size={44} color={colors.volt} />
          </View>

          <Text style={styles.title}>{'Track with the\nscreen off'}</Text>
          <Text style={styles.intro}>
            Next, Android asks to allow location “all the time”. Here’s what that means:
          </Text>

          <View style={styles.list}>
            {POINTS.map((point) => (
              <View key={point} style={styles.point}>
                <Ionicons name="checkmark" size={20} color={colors.success} style={styles.check} />
                <Text style={styles.pointText}>{point}</Text>
              </View>
            ))}
          </View>
        </FadeIn>

        <Button
          label="CONTINUE"
          onPress={onContinue}
          icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
        />
        <Button label="NOT NOW" variant="secondary" onPress={onNotNow} style={styles.notNow} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.ink,
    paddingHorizontal: sizes.screenPadding,
  },
  body: { flex: 1 },
  iconCircle: {
    alignSelf: 'center',
    width: 112,
    height: 112,
    marginTop: 60,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  title: { ...text.display, fontSize: 38, lineHeight: 36, marginTop: 44 },
  intro: { ...text.body, color: colors.text2, marginTop: 12 },
  list: { gap: 14, marginTop: 20 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  check: { marginTop: 1 },
  pointText: { ...text.body, flex: 1 },
  notNow: { marginTop: 12 },
});
