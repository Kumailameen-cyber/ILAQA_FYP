// Full-screen location notices on the ILAQA dark layout: the "why we need
// location" screen before Android's prompt, the "location is off" screens
// (OPEN SETTINGS / NOT NOW) and the background-location explainer. It does not
// ask for anything itself: the buttons only call what the screen passes in.

import { ComponentProps } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './ui';
import FadeIn from './ui/FadeIn';
import { colors, radius, sizes, text } from '../theme/tokens';

type LocationNoticeProps = {
  visible: boolean;
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  intro: string;
  // Optional check-marked list under the intro.
  points?: string[];
  primaryLabel: string;
  primaryIcon?: ComponentProps<typeof Ionicons>['name'];
  secondaryLabel: string;
  onPrimary: () => void;
  // The secondary button and the Android back key.
  onSecondary: () => void;
};

export default function LocationNotice({
  visible,
  icon,
  title,
  intro,
  points = [],
  primaryLabel,
  primaryIcon,
  secondaryLabel,
  onPrimary,
  onSecondary,
}: LocationNoticeProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onSecondary}>
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <FadeIn style={styles.body} durationMs={300}>
          <View style={styles.iconCircle}>
            <Ionicons name={icon} size={44} color={colors.volt} />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.intro}>{intro}</Text>

          <View style={styles.list}>
            {points.map((point) => (
              <View key={point} style={styles.point}>
                <Ionicons name="checkmark" size={20} color={colors.success} style={styles.check} />
                <Text style={styles.pointText}>{point}</Text>
              </View>
            ))}
          </View>
        </FadeIn>

        <Button
          label={primaryLabel}
          onPress={onPrimary}
          icon={
            primaryIcon ? <Ionicons name={primaryIcon} size={20} color={colors.onVolt} /> : undefined
          }
        />
        <Button label={secondaryLabel} variant="secondary" onPress={onSecondary} style={styles.secondary} />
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
  secondary: { marginTop: 12 },
});
