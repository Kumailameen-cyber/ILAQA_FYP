// Fades its children in when it mounts (tab change). Give it a new `key` to
// replay. With "reduce motion" on it shows at once.

import { ReactNode, useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';

type FadeInProps = {
  children: ReactNode;
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
};

export default function FadeIn({ children, durationMs = 180, style }: FadeInProps) {
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, {
      toValue: 1,
      duration: durationMs,
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, durationMs, opacity]);

  return <Animated.View style={[{ flex: 1, opacity }, style]}>{children}</Animated.View>;
}
