// Board .pill: small glass label that floats on the map (e.g. GPS good).

import { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { colors, fonts, radius, sizes } from '../../theme/tokens';

type PillProps = {
  label: string;
  dotColor?: string;
  // The dot gently pulses (live GPS). Static with "reduce motion".
  pulse?: boolean;
  style?: StyleProp<ViewStyle>;
};

export default function Pill({ label, dotColor, pulse = false, style }: PillProps) {
  const reduceMotion = useReduceMotion();
  const beat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!pulse || reduceMotion) {
      beat.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(beat, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion, beat]);

  return (
    <View style={[styles.pill, style]}>
      {dotColor ? (
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: dotColor },
            {
              opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }),
              transform: [
                { scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) },
              ],
            },
          ]}
        />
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
