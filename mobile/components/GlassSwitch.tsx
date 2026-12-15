// Glass pill bar with icon + label segments. A volt bubble slides under the
// selected one (Animated.spring); with "reduce motion" it just jumps.

import { ComponentProps, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { colors, fonts, radius } from '../theme/tokens';

type Segment<Key extends string> = {
  key: Key;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
};

type GlassSwitchProps<Key extends string> = {
  segments: Segment<Key>[];
  value: Key;
  onChange: (key: Key) => void;
};

export default function GlassSwitch<Key extends string>({
  segments,
  value,
  onChange,
}: GlassSwitchProps<Key>) {
  const reduceMotion = useReduceMotion();
  const [innerWidth, setInnerWidth] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  const index = Math.max(
    0,
    segments.findIndex((segment) => segment.key === value)
  );
  const segmentWidth = innerWidth / segments.length;

  useEffect(() => {
    if (innerWidth === 0) return;
    const target = index * segmentWidth;
    // The first placement and "reduce motion" jump; otherwise the bubble springs.
    if (!placed.current || reduceMotion) {
      slide.setValue(target);
      placed.current = true;
      return;
    }
    Animated.spring(slide, {
      toValue: target,
      speed: 16,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [index, segmentWidth, innerWidth, reduceMotion, slide]);

  return (
    <View style={styles.bar} accessibilityRole="tablist">
      <View
        style={styles.inner}
        onLayout={(event) => setInnerWidth(event.nativeEvent.layout.width)}
      >
        {innerWidth > 0 && (
          <Animated.View
            style={[
              styles.bubble,
              { width: segmentWidth, transform: [{ translateX: slide }] },
            ]}
          />
        )}
        {segments.map((segment) => {
          const selected = segment.key === value;
          const tint = selected ? colors.onVolt : colors.text2;
          return (
            <Pressable
              key={segment.key}
              style={styles.segment}
              onPress={() => onChange(segment.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={segment.label}
            >
              <Ionicons name={segment.icon} size={16} color={tint} />
              <Text
                style={[styles.label, { color: tint }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {segment.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.panelGlass,
    borderRadius: radius.pill,
    borderTopWidth: 1,
    borderTopColor: colors.glassHighlight,
    padding: 4,
    shadowColor: colors.ink,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  inner: {
    flexDirection: 'row',
  },
  bubble: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.pill,
    backgroundColor: colors.volt,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  label: {
    flexShrink: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.66,
  },
});
