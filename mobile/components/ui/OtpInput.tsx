// Six code boxes (board 07). One hidden TextInput holds the digits, so the
// screens keep using the same `code` string from useOtpCode; the boxes only
// draw it. The box that takes the next digit gets the 2 px volt border.

import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius } from '../../theme/tokens';
import { cleanOtpCode, OTP_LENGTH } from '../../services/otp';

const LENGTH = OTP_LENGTH;
// A paste such as "123 456" or "123-456" is longer than 6 characters.
const MAX_PASTE_LENGTH = 12;

type OtpInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  editable?: boolean;
  autoFocus?: boolean;
};

export default function OtpInput({
  value,
  onChangeText,
  editable = true,
  autoFocus = false,
}: OtpInputProps) {
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, LENGTH - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus()} style={styles.row}>
      {Array.from({ length: LENGTH }, (_, i) => {
        const active = focused && editable && i === activeIndex;
        return (
          <View
            key={i}
            style={[styles.box, active && styles.boxActive]}
            importantForAccessibility="no-hide-descendants"
          >
            <Text style={styles.digit}>{value[i] ?? ''}</Text>
          </View>
        );
      })}

      <TextInput
        ref={inputRef}
        style={styles.hidden}
        value={value}
        onChangeText={(text) => onChangeText(cleanOtpCode(text))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={MAX_PASTE_LENGTH}
        editable={editable}
        autoFocus={autoFocus}
        autoCorrect={false}
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        caretHidden
        accessibilityLabel="Six-digit verification code"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  box: {
    flex: 1,
    maxWidth: 56,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  boxActive: { borderWidth: 2, borderColor: colors.volt },
  digit: {
    color: colors.chalk,
    fontFamily: fonts.number,
    fontSize: 26,
  },
  // Covers the row so a tap anywhere opens the keyboard; invisible.
  hidden: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    color: 'transparent',
  },
});
