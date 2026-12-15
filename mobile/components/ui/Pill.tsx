// Board .pill: small glass label that floats on the map (e.g. GPS good).

import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, fonts, radius, sizes } from '../../theme/tokens';

type PillProps = {
  label: string;
  dotColor?: string;
  style?: StyleProp<ViewStyle>;
};

export default function Pill({ label, dotColor, style }: PillProps) {
  return (
    <View style={[styles.pill, style]}>
      {dotColor ? (
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
      ) : null}
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    height: sizes.pillHeight,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.panelGlass,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: {
    color: colors.chalk,
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    letterSpacing: 0.72, // .06em
    textTransform: 'uppercase',
  },
});
