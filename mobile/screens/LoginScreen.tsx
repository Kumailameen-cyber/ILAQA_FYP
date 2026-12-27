// Sign in: email/username + password login, and the "email not verified"
// prompt that sends the runner to email verification.

import { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import PasswordInput from '../components/PasswordInput';
import AppPopup from '../components/AppPopup';
import { Button, Logo, TextField } from '../components/ui';
import { authStyles } from '../components/authStyles';
import { colors, radius, text } from '../theme/tokens';
import { postJson } from '../services/api';
import { Runner, saveTokens } from '../services/session';

type LoginScreenProps = {
  onBack?: () => void; // back arrow to the Welcome screen
  onGoToRegister: () => void;
  onLoginSuccess: (runner: Runner) => void;
  onVerifyEmail: (email: string) => void;
  onForgotPassword: () => void;
};

export default function LoginScreen({
  onBack,
  onGoToRegister,
  onLoginSuccess,
  onVerifyEmail,
  onForgotPassword,
}: LoginScreenProps) {
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState('');
  const [errorPopupVisible, setErrorPopupVisible] = useState(false);

  // Set when the account exists but its email is not verified yet.
  const [verificationEmail, setVerificationEmail] = useState('');

  const resetVerification = () => {
    setVerificationEmail('');
    setError('');
  };

  const showLoginError = (message: string) => {
    setError(message);
    setErrorPopupVisible(true);
  };

  const handleLogin = async () => {
    if (loading) return;

    const identifier = emailOrUsername.trim();

    if (!identifier || !password) {
      showLoginError('Please enter your email or username and password.');
      return;
    }

    setLoading(true);
    resetVerification();

    try {
      const { response, data } = await postJson('/api/auth/login', {
        emailOrUsername: identifier,
        password,
      });

      if (response.status === 429) {
        showLoginError(
          'Too many attempts. Please wait a minute before trying again.'
        );
        return;
      }

      if (!response.ok) {
        // Account exists but the email is not verified.
        if (
          data?.requiresEmailVerification === true &&
          typeof data?.email === 'string' &&
          data.email.length > 0
        ) {
          setVerificationEmail(data.email);
          setError('');
          return;
        }

        showLoginError(data?.message || 'Invalid email, username, or password.');
        return;
      }

      if (!data?.accessToken || !data?.refreshToken || !data?.user) {
        showLoginError('The server returned incomplete login details.');
        return;
      }

      await saveTokens(data.accessToken, data.refreshToken);

      const loggedInRunner: Runner = {
        id: String(data.user.id),
        username: String(data.user.username ?? ''),
        displayName: String(
          data.user.displayName ?? data.user.username ?? 'Runner'
        ),
      };

      setPassword('');
      resetVerification();
      onLoginSuccess(loggedInRunner);
    } catch {
      showLoginError(
        'Unable to connect to the server. Check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!verificationEmail) {
      showLoginError('Verification email is missing. Please sign in again.');
      return;
    }

    if (loading) return;

    setLoading(true);
    setError('');

    try {
      const { response, data } = await postJson('/api/auth/resend-email-otp', {
        email: verificationEmail,
      });

      // Distinguish the OTP cooldown from the API rate limit.
      if (response.status === 429) {
        if (data?.message?.includes('wait 60 seconds')) {
          // OTP was already sent recently. Use the existing code.
          setPassword('');
          onVerifyEmail(verificationEmail);
          return;
        }

        showLoginError(
          'Too many requests. Please wait a minute before trying again.'
        );
        return;
      }

      if (!response.ok) {
        showLoginError(data?.message || 'Unable to send verification code.');
        return;
      }

      setPassword('');
      onVerifyEmail(verificationEmail);
    } catch {
      showLoginError('Unable to connect to the server. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={authStyles.container}>
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={authStyles.content}
        keyboardShouldPersistTaps="handled"
      >
        {onBack ? (
          // Same top row as Sign up: back arrow, logo, spacer.
          <View style={authStyles.topRow}>
            <Pressable
              style={authStyles.backButton}
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back to welcome"
            >
              <Ionicons name="chevron-back" size={24} color={colors.chalk} />
            </Pressable>
            <Logo iconSize={24} textSize={20} />
            <View style={authStyles.topRowSpacer} />
          </View>
        ) : (
          <View style={styles.logoRow}>
            <Logo />
          </View>
        )}

        <Text style={[authStyles.title, styles.title]}>
          Welcome{'\n'}
          <Text style={authStyles.accent}>back.</Text>
        </Text>
        <Text style={[authStyles.subtitle, styles.subtitle]}>
          Log in to continue your run.
        </Text>

        <View style={styles.fields}>
          <TextField
            label="Email or username"
            icon="mail-outline"
            placeholder="Enter email or username"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            value={emailOrUsername}
            onChangeText={(value) => {
              setEmailOrUsername(value);
              resetVerification();
            }}
          />

          <PasswordInput
            label="Password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              resetVerification();
            }}
            placeholder="Enter your password"
            autoComplete="password"
          />
        </View>

        <Pressable
          style={styles.forgot}
          onPress={onForgotPassword}
          disabled={loading}
          accessibilityRole="link"
        >
          <Text style={authStyles.link}>Forgot password?</Text>
        </Pressable>

        {verificationEmail ? (
          <View style={styles.verificationBox}>
            <Text style={styles.verificationTitle}>Email not verified</Text>

            <Text style={authStyles.subtitle}>
              Your account is waiting for email verification. Enter the code
              sent to:
            </Text>

            <Text style={[authStyles.bold, styles.verificationEmail]}>
              {verificationEmail}
            </Text>

            <Button
              label="Verify email"
              onPress={handleVerifyEmail}
              loading={loading}
              icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
            />
          </View>
        ) : null}

        <Button
          label="Log in"
          onPress={handleLogin}
          loading={loading}
          style={styles.submit}
          icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
        />

        <View style={styles.spacer} />

        <Text style={authStyles.footer}>
          New to ILAQA?{' '}
          <Text style={authStyles.footerLink} onPress={onGoToRegister}>
            Sign up
          </Text>
        </Text>
      </ScrollView>

      <AppPopup
        visible={errorPopupVisible}
        type="error"
        title="SIGN IN FAILED"
        message={error}
        onClose={() => setErrorPopupVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // No back button on this screen (it is the first one), so the logo sits
  // where the board puts it: 44 dp button + 8 dp gap below the top padding.
  logoRow: { alignItems: 'center', marginTop: 52 },
  title: { fontSize: 44, lineHeight: 42, marginTop: 44 },
  subtitle: { marginTop: 14 },
  fields: { gap: 20, marginTop: 36 },
  forgot: { alignSelf: 'flex-end', marginTop: 14, paddingVertical: 4 },
  submit: { marginTop: 36 },
  spacer: { flex: 1, minHeight: 24 },
  verificationBox: {
    marginTop: 24,
    gap: 12,
    padding: 18,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.volt,
  },
  verificationTitle: {
    ...text.display,
    fontSize: 20,
    lineHeight: 20,
  },
  verificationEmail: { fontSize: 15, marginBottom: 6 },
});
