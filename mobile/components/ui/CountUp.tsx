// A number that counts up to its value (Volt Night motion). Built-in Animated
// only. With "reduce motion" on, or on a zero value, it shows the final number
// at once. When the value changes it counts from the old number to the new one.

import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleProp, Text, TextProps, TextStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';

type CountUpProps = Omit<TextProps, 'children' | 'style'> & {
  value: number;
  // 1234.6 -> "1,235". Defaults to a rounded whole number.
  format?: (value: number) => string;
  durationMs?: number;
  style?: StyleProp<TextStyle>;
};

const defaultFormat = (value: number) => String(Math.round(value));

export default function CountUp({
  value,
  format = defaultFormat,
  durationMs = 700,
  style,
  ...textProps
}: CountUpProps) {
  const reduceMotion = useReduceMotion();
  const animated = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    const id = animated.addListener(({ value: current }) => setShown(current));
    return () => animated.removeListener(id);
  }, [animated]);

  useEffect(() => {
    if (reduceMotion) {
      animated.stopAnimation();
      animated.setValue(value);
      return;
    }
    const animation = Animated.timing(animated, {
      toValue: value,
      duration: durationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // text cannot run on the native driver
    });
    animation.start();
    return () => animation.stop();
  }, [value, reduceMotion, durationMs, animated]);

  return (
    <Text style={style} {...textProps}>
      {format(shown)}
    </Text>
  );
}
