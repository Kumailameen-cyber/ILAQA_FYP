// Forgot password, step 3: choose a new password with the reset token, or
// cancel the reset and go back to Sign In.

import { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import PasswordInput from '../components/PasswordInput';
import { MessagePopup, usePopup } from '../components/AppPopup';
import { Button, Logo } from '../components/ui';
import { authStyles } from '../components/authStyles';
import { colors } from '../theme/tokens';
import {
  errorMessage,
  postJson,
  TOO_MANY_REQUESTS_MESSAGE,
} from '../services/api';

type Props = {
  email: string;
  resetToken: string;
  onResetSuccess: () => void;
  onResetCancelled: () => void;
};

export default function NewPasswordScreen({
  email,
  resetToken,
  onResetSuccess,
  onResetCancelled,
}: Props) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { popup, showPopup, closePopup } = usePopup();

  const busy = loading || cancelling;

  const showError = (message: string, title = 'SOMETHING WENT WRONG') =>
    showPopup('error', title, message);

  // Tells the server to drop the reset token, then returns to Sign In.
  const handleBackToLogin = async () => {
    if (busy) return;

    setCancelling(true);
    closePopup();

    try {
      const { response, data } = await postJson(
        '/api/auth/cancel-password-reset',
        { email, resetToken }
      );

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error(TOO_MANY_REQUESTS_MESSAGE);
        }
        throw new Error(data?.message || 'Password reset cancellation failed.');
      }

      onResetCancelled();
    } catch (error) {
      showError(
        errorMessage(error, 'Unable to cancel password reset. Please try again.'),
        'CANNOT GO BACK'
      );
    } finally {
      setCancelling(false);
    }
  };

  const handleResetPassword = async () => {
    if (busy) return;

    if (!newPassword || !confirmPassword) {
      showError('Please fill in both password fields.', 'MISSING PASSWORD');
      return;
    }

    if (newPassword !== confirmPassword) {
      showError('Passwords do not match.', 'PASSWORD MISMATCH');
      return;
    }

    setLoading(true);
    closePopup();

    try {
      const { response, data } = await postJson('/api/auth/reset-password', {
        email,
        resetToken,
        newPassword,
      });

      if (response.status === 429) {
        showError(data?.message || TOO_MANY_REQUESTS_MESSAGE, 'TOO MANY REQUESTS');
        return;
      }

      if (!response.ok) {
        const details = Array.isArray(data?.errors) ? data.errors.join('\n') : '';
        showError(
          details || data?.message || 'Unable to reset password. Please try again.',
          'RESET FAILED'
        );
        return;
      }

      onResetSuccess();
    } catch {
      showError(
        'Unable to connect to the server. Please try again.',
        'CONNECTION ERROR'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={authStyles.container}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={authStyles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={authStyles.topRow}>
            <Pressable
              style={authStyles.backButton}
              onPress={handleBackToLogin}
              accessibilityRole="button"
              accessibilityLabel="Back to log in"
            >
              <Ionicons name="chevron-back" size={24} color={colors.chalk} />
            </Pressable>
            <Logo iconSize={24} textSize={20} />
            <View style={authStyles.topRowSpacer} />
          </View>

          <Text style={[authStyles.title, styles.title]}>
            New{'\n'}
            <Text style={authStyles.accent}>password</Text>
          </Text>
          <Text style={[authStyles.subtitle, styles.subtitle]}>
            Your verification code was accepted. Create a new password to secure
            your ILAQA account.
          </Text>

          <View style={styles.fields}>
            <PasswordInput
              label="New password"
              placeholder="Enter new password"
              value={newPassword}
              onChangeText={setNewPassword}
              editable={!busy}
              autoComplete="new-password"
            />
            <PasswordInput
              label="Confirm password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              editable={!busy}
              autoComplete="new-password"
            />
          </View>

          <Text style={[authStyles.hint, styles.hint]}>
            Use a strong password that meets the registration requirements.
          </Text>

          <Button
            label="Reset password"
            onPress={handleResetPassword}
            loading={loading}
            disabled={cancelling}
            style={styles.submit}
            icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
          />

          <Pressable
            style={styles.ghost}
            onPress={handleBackToLogin}
            disabled={busy}
          >
            <Text style={authStyles.ghostLabel}>
              {cancelling ? 'Going back…' : 'Back to log in'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <MessagePopup popup={popup} onClose={closePopup} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  title: { marginTop: 22 },
  subtitle: { marginTop: 14 },
  ghost: { alignItems: 'center', justifyContent: 'center', height: 56, marginTop: 8 },
  fields: { gap: 20, marginTop: 32 },
  hint: { marginTop: 14 },
  submit: { marginTop: 24 },
});
