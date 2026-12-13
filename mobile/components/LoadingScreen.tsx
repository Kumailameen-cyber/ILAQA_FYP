// Board 01 (splash): ink background, volt pentagon, ILAQA wordmark and the
// "loop closes" animation: a dotted volt ring draws itself around the logo.
// Plain Views + Animated (react-native-svg is not installed). With
// "reduce motion" on, the ring is shown complete and nothing moves.

import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../theme/tokens';

type LoadingScreenProps = {
  message?: string;
};

const LOGO_SIZE = 180;
const RING_RADIUS = 76;
const DOT_COUNT = 32;
const DOT_SIZE = 4;
const BAR_WIDTH = 120;

// Dot positions on the ring, starting at the top and going clockwise.
const dots = Array.from({ length: DOT_COUNT }, (_, i) => {
  const angle = (i / DOT_COUNT) * Math.PI * 2 - Math.PI / 2;
  return {
    left: LOGO_SIZE / 2 + RING_RADIUS * Math.cos(angle) - DOT_SIZE / 2,
    top: LOGO_SIZE / 2 + RING_RADIUS * Math.sin(angle) - DOT_SIZE / 2,
  };
});

export default function LoadingScreen({
  message = 'Checking your session…',
}: LoadingScreenProps) {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => alive && setReduceMotion(value))
      .catch(() => alive && setReduceMotion(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion !== false) return;

    const ring = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(500),
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    const slider = Animated.loop(
      Animated.timing(bar, {
        toValue: 1,
        duration: 1400,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );

    ring.start();
    slider.start();
    return () => {
      ring.stop();
      slider.stop();
    };
  }, [reduceMotion, progress, bar]);

  const animated = reduceMotion === false;
  const fillWidth = BAR_WIDTH * 0.45;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
    >
      <View style={styles.center}>
        <View style={styles.logo}>
          {dots.map((dot, i) => (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                dot,
                {
                  opacity: animated
                    ? progress.interpolate({
                        inputRange: [i / DOT_COUNT, i / DOT_COUNT + 0.001, 1],
                        outputRange: [0, 0.55, 0.55],
                        extrapolate: 'clamp',
                      })
                    : 0.55,
                },
              ]}
            />
          ))}
          <View style={styles.pentagon}>
            <MaterialCommunityIcons
              name="pentagon"
              size={116}
              color={colors.volt}
            />
          </View>
          <View style={styles.marker} />
        </View>

        <Text style={styles.wordmark}>ILAQA</Text>
        <Text style={styles.urdu}>علاقہ</Text>
      </View>

      <View style={styles.bottom}>
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.fill,
              {
                width: fillWidth,
                transform: [
                  {
                    translateX: animated
                      ? bar.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-fillWidth, BAR_WIDTH],
                        })
                      : 0,
                  },
                ],
              },
            ]}
          />
        </View>
        <Text style={styles.message}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pentagon: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: colors.volt,
  },
  // Hollow circle where the loop starts and ends (top of the ring).
  marker: {
    position: 'absolute',
    top: LOGO_SIZE / 2 - RING_RADIUS - 6,
    left: LOGO_SIZE / 2 - 6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.ink,
    borderWidth: 3,
    borderColor: colors.volt,
  },
  wordmark: {
    color: colors.chalk,
    fontFamily: fonts.wordmark,
    fontSize: 46,
    letterSpacing: 1.84, // .04em
  },
  urdu: {
    color: colors.text2,
    fontSize: 24,
    marginTop: -10,
  },
  bottom: {
    alignItems: 'center',
    gap: 14,
    paddingBottom: 48,
  },
  track: {
    width: BAR_WIDTH,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.raised,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.volt,
  },
  message: {
    color: colors.text2,
    fontFamily: fonts.body,
    fontSize: 13,
  },
});
