// Board .btn: primary (volt), secondary (outline) and danger (outline) buttons.

import { ReactNode, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { colors, fonts, radius, sizes } from '../../theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  small?: boolean; // board .btn-sm
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  iconAfter?: boolean; // icon after the label (board: "LOG IN ->")
  // Scale while pressed, e.g. 0.96 for START. Omit for no scale.
  pressScale?: number;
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
  iconAfter = false,
  pressScale,
  style,
  labelStyle,
}: ButtonProps) {
  const reduceMotion = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  // Pressed state kept here: an Animated Pressable drops a style FUNCTION
  // ({ pressed }) => [...] on some phones, which lost every button style.
  const [pressed, setPressed] = useState(false);
  const springTo = (toValue: number) => {
    if (!pressScale || reduceMotion) return;
    Animated.spring(scale, {
      toValue,
      speed: 40,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };
  const inactive = disabled || loading;
  const textColor =
    variant === 'primary'
      ? colors.onVolt
      : variant === 'danger'
        ? colors.danger
        : colors.chalk;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        setPressed(true);
        springTo(pressScale ?? 1);
      }}
      onPressOut={() => {
        setPressed(false);
        springTo(1);
      }}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityLabel={label}
      style={[
        styles.base,
        small && styles.small,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        disabled && styles.disabled,
        pressed && !inactive && styles.pressed,
        style,
        { transform: [{ scale }] },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {!iconAfter && icon}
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
          {iconAfter && icon}
        </>
      )}
    </AnimatedPressable>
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
