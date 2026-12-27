// Shared bottom-sheet frame (TerritorySheet, RunnerSheet): a transparent Modal
// with a scrim that fades in and a sheet that slides up. Tap the scrim to
// close. With "reduce motion" on the sheet simply appears.

import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { colors } from '../theme/tokens';

type SlideUpSheetProps = {
  onClose: () => void;
  style?: StyleProp<ViewStyle>; // the sheet card
  children: ReactNode;
};

// Further than any sheet is tall; it starts below the screen edge.
const START_OFFSET = 420;

export default function SlideUpSheet({ onClose, style, children }: SlideUpSheetProps) {
  const reduceMotion = useReduceMotion();
  const progress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, progress]);

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]}>
        {/* Tap the scrim to dismiss. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheetHolder,
          {
            transform: [
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [START_OFFSET, 0],
                }),
              },
            ],
          },
        ]}
        pointerEvents="box-none"
      >
        <View style={style}>{children}</View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.scrim },
  // Sits at the bottom; touches beside the sheet fall through to the scrim.
  sheetHolder: {
    flex: 1,
    justifyContent: 'flex-end',
  },
});
