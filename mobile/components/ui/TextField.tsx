// Board .field + .inp: label above, optional icon, 1 px outline,
// focus = 2 px volt, error = 2 px danger + message below.

import { ComponentProps, ReactNode, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, sizes, text } from '../../theme/tokens';

type TextFieldProps = TextInputProps & {
  label?: string; // shown above the box (board .cap)
  icon?: ComponentProps<typeof Ionicons>['name'];
  error?: string;
  right?: ReactNode; // e.g. the show/hide password button
};

export default function TextField({
  label,
  icon,
  error,
  right,
  onFocus,
  onBlur,
  style,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const thick = focused || !!error;
  const borderColor = error
    ? colors.danger
    : focused
      ? colors.volt
      : colors.borderStrong;

  return (
    <View style={styles.field}>
      {label ? <Text style={text.caption}>{label}</Text> : null}
      <View
        style={[
          styles.input,
          {
            borderColor,
            borderWidth: thick ? 2 : 1,
            paddingHorizontal: thick ? 15 : 16, // keeps the text from shifting
          },
        ]}
      >
        {icon ? (
          <Ionicons name={icon} size={20} color={colors.text2} />
        ) : null}
        <TextInput
          {...inputProps}
          style={[styles.textInput, style]}
          placeholderTextColor={colors.text3}
          selectionColor={colors.volt}
          accessibilityLabel={label ?? inputProps.placeholder}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {right}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: sizes.inputHeight,
    backgroundColor: colors.surface,
    borderRadius: radius.input,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    color: colors.chalk,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.bodySemi,
    fontSize: 13,
  },
});
