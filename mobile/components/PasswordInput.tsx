// Password field (board .inp with lock icon and a show/hide eye), used by
// Login, Register, New Password and Delete Account.

import { useState } from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TextField } from './ui';
import { colors } from '../theme/tokens';

type PasswordInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  label?: string;
  placeholder?: string;
  editable?: boolean;
  autoComplete?: 'password' | 'new-password' | 'current-password';
  onBlur?: () => void;
};

export default function PasswordInput({
  value,
  onChangeText,
  label,
  placeholder = 'Enter your password',
  editable = true,
  autoComplete,
  onBlur,
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <TextField
      label={label}
      icon="lock-closed-outline"
      placeholder={placeholder}
      secureTextEntry={!showPassword}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={autoComplete}
      value={value}
      onChangeText={onChangeText}
      editable={editable}
      onBlur={onBlur}
      right={
        <Pressable
          onPress={() => setShowPassword((current) => !current)}
          disabled={!editable}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
        >
          <Ionicons
            name={showPassword ? 'eye-outline' : 'eye-off-outline'}
            size={20}
            color={colors.text2}
          />
        </Pressable>
      }
    />
  );
}
