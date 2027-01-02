// Verify email: enter the six-digit code sent after registration, resend
// it, or register again when the 24-hour registration has expired.

import { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { MessagePopup, usePopup } from '../components/AppPopup';
import { Button, OtpInput } from '../components/ui';
import { authStyles } from '../components/authStyles';
import { colors, fonts, text } from '../theme/tokens';
import { useOtpCode } from '../hooks/useOtpCode';
import { postJson } from '../services/api';
import { NO_CONNECTION_MESSAGE, TOO_MANY_REQUESTS_MESSAGE, failureMessage } from '../services/errorText';

type Props = {
  email: string;
  onVerified: () => void;
  onBackToLogin: () => void;
  onRegisterAgain: () => void;
};

export default function VerifyEmailScreen({
  email,
  onVerified,
  onBackToLogin,
  onRegisterAgain,
}: Props) {
  const { code, setCode, isCodeComplete, resendCountdown, restartCountdown } =
    useOtpCode();
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [registrationExpired, setRegistrationExpired] = useState(false);
  const { popup, showPopup, closePopup } = usePopup();

  const showError = (message: string) =>
    showPopup('error', 'VERIFICATION ERROR', message);

  // Shows the "registration expired" view when the server says so.
  const checkRegistrationExpired = (status: number, message?: string) => {
    if (
      status === 410 ||
      (message ?? '').toLowerCase().includes('registration expired')
    ) {
      setRegistrationExpired(true);
      setCode('');
      closePopup();
      return true;
    }
    return false;
  };

  const handleVerify = async () => {
    if (loading) return;

    if (!isCodeComplete) {
      showError('Enter the six-digit code from your email.');
      return;
    }

    closePopup();
    setLoading(true);

    try {
      const { response, data } = await postJson('/api/auth/verify-email', {
        email: email.trim(),
        code,
      });

      if (response.status === 429) {
        showError(data?.message || TOO_MANY_REQUESTS_MESSAGE);
        return;
      }

      if (!response.ok) {
        if (checkRegistrationExpired(response.status, data?.message)) return;
        showError(failureMessage(response.status, data?.message, 'Verification failed. Check your code.'));
        return;
      }

      onVerified();
    } catch {
      showError(NO_CONNECTION_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || loading || resendCountdown > 0) return;

    setCode('');
    setResending(true);
    closePopup();

    try {
      const { response, data } = await postJson('/api/auth/resend-email-otp', {
        email: email.trim(),
      });

      if (response.status === 429) {
        showError(data?.message || TOO_MANY_REQUESTS_MESSAGE);
        return;
      }

      if (!response.ok) {
        if (checkRegistrationExpired(response.status, data?.message)) return;
        showError(failureMessage(response.status, data?.message, "Couldn't send a new code. Try again."));
        return;
      }

      setCode('');
      restartCountdown();
      showPopup(
        'success',
        'CODE REQUESTED',
        'If verification is required, a new code will be sent. Check your inbox.'
      );
    } catch {
      showError(NO_CONNECTION_MESSAGE);
    } finally {
      setResending(false);
    }
  };

  const resendDisabled = loading || resending || resendCountdown > 0;

  // 45 -> "0:45"
  const countdownText = `${Math.floor(resendCountdown / 60)}:${String(
    resendCountdown % 60
  ).padStart(2, '0')}`;

  return (
    <SafeAreaView style={authStyles.container}>
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={authStyles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          style={authStyles.backButton}
          onPress={onBackToLogin}
          accessibilityRole="button"
          accessibilityLabel="Back to log in"
        >
          <Ionicons name="chevron-back" size={24} color={colors.chalk} />
        </Pressable>

        {registrationExpired ? (
          <>
            <View style={[authStyles.badge, styles.badge]}>
              <Ionicons name="hourglass-outline" size={30} color={colors.volt} />
            </View>

            <Text style={[authStyles.title, styles.title]}>
              Registration{'\n'}
              <Text style={authStyles.accent}>expired.</Text>
            </Text>

            <Text style={[authStyles.subtitle, styles.subtitle]}>
              Your 24-hour email verification period has ended. Please register
              again to create your ILAQA account.
            </Text>

            <Button
              label="Register again"
              onPress={onRegisterAgain}
              style={styles.submit}
              icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
            />

            <Pressable style={styles.ghost} onPress={onBackToLogin}>
              <Text style={authStyles.ghostLabel}>Back to log in</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={[authStyles.badge, styles.badge]}>
              <Ionicons name="mail-outline" size={30} color={colors.volt} />
            </View>

            <Text style={[authStyles.title, styles.title]}>
              Check your{'\n'}email
            </Text>

            <Text style={[authStyles.subtitle, styles.subtitle]}>
              We sent a 6-digit code to{' '}
              <Text style={authStyles.bold}>{email}</Text>.
            </Text>

            <View style={styles.codeBlock}>
              <Text style={text.caption}>Verification code</Text>
              <OtpInput
                value={code}
                onChangeText={(value) => {
                  setCode(value);
                  closePopup();
                }}
                editable={!loading}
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
                disabled={resendDisabled}
                accessibilityRole="link"
              >
                <Text style={authStyles.link}>
                  {resending ? 'Sending…' : "Didn't get it? Resend code"}
                </Text>
              </Pressable>
            )}

            <Text style={[authStyles.hint, styles.expiry]}>
              Your code is valid for 10 minutes. You can request a new one
              after 60 seconds.
            </Text>

            <Button
              label="Verify"
              onPress={handleVerify}
              loading={loading}
              style={styles.submit}
              icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
            />

            <Pressable style={styles.ghost} onPress={onBackToLogin}>
              <Text style={authStyles.ghostLabel}>Back to log in</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <MessagePopup popup={popup} onClose={closePopup} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  badge: { marginTop: 28 },
  title: { marginTop: 24, lineHeight: 38 },
  subtitle: { marginTop: 14 },
  codeBlock: { gap: 10, marginTop: 32 },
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
  expiry: { marginTop: 6 },
  submit: { marginTop: 32 },
  ghost: { alignItems: 'center', justifyContent: 'center', height: 56, marginTop: 8 },
});
