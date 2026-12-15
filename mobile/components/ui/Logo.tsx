// ILAQA logo: volt pentagon + wordmark (Archivo 900, upright, no registered
// mark). Sizes follow the board: 28/24 on Log in, 24/20 on Sign up.

import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../../theme/tokens';

type LogoProps = {
  iconSize?: number;
  textSize?: number;
};

export default function Logo({ iconSize = 28, textSize = 24 }: LogoProps) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="ILAQA">
      <MaterialCommunityIcons name="pentagon" size={iconSize} color={colors.volt} />
      <Text
        style={[
          styles.word,
          { fontSize: textSize, letterSpacing: textSize * 0.02 },
        ]}
      >
        ILAQA
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { color: colors.chalk, fontFamily: fonts.wordmark },
});
