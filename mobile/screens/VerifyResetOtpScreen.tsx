// Forgot password, step 2: enter the six-digit reset code. A correct code
// returns a reset token for the New Password screen.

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
import { MessagePopup, usePopup } from '../components/AppPopup';
import { Button, Logo, OtpInput } from '../components/ui';
import { authStyles } from '../components/authStyles';
import { colors, fonts, text } from '../theme/tokens';
import { useOtpCode } from '../hooks/useOtpCode';
import { postJson } from '../services/api';
import { NO_CONNECTION_MESSAGE, TOO_MANY_REQUESTS_MESSAGE, failureMessage } from '../services/errorText';

type Props = {
  email: string;
  onVerified: (resetToken: string) => void;
  onBack: () => void;
};

export default function VerifyResetOtpScreen({
  email,
  onVerified,
  onBack,
}: Props) {
  const { code, setCode, isCodeComplete, resendCountdown, restartCountdown } =
    useOtpCode();
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const { popup, showPopup, closePopup } = usePopup();

  const showError = (message: string) =>
    showPopup('error', 'VERIFICATION ERROR', message);

  const handleVerify = async () => {
    if (loading || resending) return;

    if (!isCodeComplete) {
      showError('Please enter a valid six-digit code.');
      return;
    }

    setLoading(true);
    closePopup();

    try {
      const { response, data } = await postJson('/api/auth/verify-reset-otp', {
        email,
        code,
      });

      if (response.status === 429) {
        showError(data?.message || TOO_MANY_REQUESTS_MESSAGE);
        return;
      }

      if (!response.ok) {
        showError(failureMessage(response.status, data?.message, "Couldn't check that code. Try again."));
        return;
      }

      if (
        data?.verified !== true ||
        typeof data?.resetToken !== 'string' ||
        !data.resetToken
      ) {
        showError("Couldn't check that code. Try again.");
        return;
      }

      // Pass the secure 15-minute reset token, not the six-digit OTP.
      onVerified(data.resetToken);
    } catch {
      showError(NO_CONNECTION_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || loading || resendCountdown > 0) return;

    setResending(true);
    closePopup();

    try {
      const { response, data } = await postJson('/api/auth/forgot-password', {
        email,
      });

      if (response.status === 429) {
        showError(data?.message || TOO_MANY_REQUESTS_MESSAGE);
        return;
      }

      if (!response.ok) {
        showError(failureMessage(response.status, data?.message, "Couldn't send a new code. Try again."));
        return;
      }

      restartCountdown();
      // Keep the entered code: it may still be valid.
      showPopup(
        'success',
        'CODE REQUESTED',
        'If a password reset is available for this email, a code will be sent. Check your inbox.'
      );
    } catch {
      showError(NO_CONNECTION_MESSAGE);
    } finally {
      setResending(false);
    }
  };

  const busy = loading || resending;

  // 45 -> "0:45"
  const countdownText = `${Math.floor(resendCountdown / 60)}:${String(
    resendCountdown % 60
  ).padStart(2, '0')}`;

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
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Change email"
            >
              <Ionicons name="chevron-back" size={24} color={colors.chalk} />
            </Pressable>
            <Logo iconSize={24} textSize={20} />
            <View style={authStyles.topRowSpacer} />
          </View>

          <Text style={[authStyles.title, styles.title]}>
            Verify{'\n'}
            <Text style={authStyles.accent}>your code</Text>
          </Text>
          <Text style={[authStyles.subtitle, styles.subtitle]}>
            Enter the six-digit password reset code sent to{' '}
            <Text style={authStyles.bold}>{email}</Text>.
          </Text>
          <Text style={[authStyles.hint, styles.otpHint]}>
            Your code is valid for 10 minutes. You can request a new one after
            60 seconds.
          </Text>

          <View style={styles.codeBlock}>
            <Text style={text.caption}>Verification code</Text>
            <OtpInput
              value={code}
              onChangeText={setCode}
              editable={!busy}
              autoFocus
            />
          </View>

          {resendCountdown > 0 ? (
            <Text style={[styles.resend, styles.resendText]}>
              Resend code in <Text style={styles.countdown}>{countdownText}</Text>
            </Text>
          ) : (
            <Pressable
              style={styles.resend}
              onPress={handleResend}
              disabled={busy}
              accessibilityRole="link"
            >
              <Text style={authStyles.link}>
                {resending ? 'Requesting code…' : 'Resend code'}
              </Text>
            </Pressable>
          )}

          <Button
            label="Verify code"
            onPress={handleVerify}
            loading={loading}
            disabled={resending}
            style={styles.submit}
            icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
          />

          <Pressable style={styles.ghost} onPress={onBack} disabled={busy}>
            <Text style={authStyles.ghostLabel}>Change email</Text>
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
  otpHint: { marginTop: 10 },
  codeBlock: { gap: 10, marginTop: 28 },
  resend: { alignSelf: 'flex-start', marginTop: 18, paddingVertical: 2 },
  resendText: {
    color: colors.text2,
    fontFamily: fonts.body,
    fontSize: 14,
  },
  countdown: {
    color: colors.chalk,
    fontFamily: fonts.number,
    fontVariant: ['tabular-nums'],
  },
  submit: { marginTop: 32 },
});
