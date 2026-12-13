// Board .btn: primary (volt), secondary (outline) and danger (outline) buttons.

import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { colors, fonts, radius, sizes } from '../../theme/tokens';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  small?: boolean; // board .btn-sm
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
};

export default function Button({
  label,
  onPress,
  variant = 'primary',
  small = false,
  loading = false,
  disabled = false,
  icon,
  style,
  labelStyle,
}: ButtonProps) {
  const inactive = disabled || loading;
  const textColor =
    variant === 'primary'
      ? colors.onVolt
      : variant === 'danger'
        ? colors.danger
        : colors.chalk;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        disabled && styles.disabled,
        pressed && !inactive && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.label,
              small && styles.labelSmall,
              { color: textColor },
              labelStyle,
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: sizes.buttonHeight,
    borderRadius: radius.button,
    paddingHorizontal: 16,
    alignSelf: 'stretch',
  },
  small: {
    height: sizes.buttonSmallHeight,
    borderRadius: radius.buttonSmall,
    alignSelf: 'auto',
  },
  primary: { backgroundColor: colors.volt },
  secondary: { borderWidth: 1.5, borderColor: colors.chalk },
  danger: { borderWidth: 1.5, borderColor: colors.danger },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
  label: {
    fontFamily: fonts.number,
    fontSize: 15,
    letterSpacing: 0.6, // .04em
    textTransform: 'uppercase',
  },
  labelSmall: { fontSize: 13 },
});
