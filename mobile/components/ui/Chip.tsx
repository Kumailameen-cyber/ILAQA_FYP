// Board .chip / .chip-on: pill used for filters and metric tabs.

import { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, sizes } from '../../theme/tokens';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ComponentProps<typeof Ionicons>['name'];
};

export default function Chip({
  label,
  selected = false,
  onPress,
  icon,
}: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.selected]}
    >
      {icon ? <Ionicons name={icon} size={14} color={colors.chalk} /> : null}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    height: sizes.chipHeight,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  selected: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  label: {
    color: colors.chalk,
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.66, // .06em
    textTransform: 'uppercase',
  },
});
