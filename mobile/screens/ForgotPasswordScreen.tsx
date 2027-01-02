// Forgot password, step 1: enter the account email to receive a reset code.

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
import { Button, Logo, TextField } from '../components/ui';
import { authStyles } from '../components/authStyles';
import { colors } from '../theme/tokens';
import { postJson } from '../services/api';
import { NO_CONNECTION_MESSAGE, TOO_MANY_REQUESTS_MESSAGE, failureMessage } from '../services/errorText';

type Props = {
  onOtpRequested: (email: string) => void;
  onBackToLogin: () => void;
};

export default function ForgotPasswordScreen({
  onOtpRequested,
  onBackToLogin,
}: Props) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const { popup, showPopup, closePopup } = usePopup();

  const showError = (message: string) =>
    showPopup('error', 'UNABLE TO SEND CODE', message);

  const handleSendOtp = async () => {
    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      showError('Please enter your email address.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      showError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    closePopup();

    try {
      const { response, data } = await postJson('/api/auth/forgot-password', {
        email: normalizedEmail,
      });

      if (response.status === 429) {
        showError(TOO_MANY_REQUESTS_MESSAGE);
        return;
      }

      if (!response.ok) {
        showError(failureMessage(response.status, data?.message, "Couldn't send the code. Try again."));
        return;
      }

      onOtpRequested(normalizedEmail);
    } catch {
      showError(NO_CONNECTION_MESSAGE);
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
              onPress={onBackToLogin}
              accessibilityRole="button"
              accessibilityLabel="Back to log in"
            >
              <Ionicons name="chevron-back" size={24} color={colors.chalk} />
            </Pressable>
            <Logo iconSize={24} textSize={20} />
            <View style={authStyles.topRowSpacer} />
          </View>

          <Text style={[authStyles.title, styles.title]}>
            Forgot{'\n'}
            <Text style={authStyles.accent}>password?</Text>
          </Text>
          <Text style={[authStyles.subtitle, styles.subtitle]}>
            Enter your registered email address. We will send you a six-digit
            code to reset your password.
          </Text>

          <View style={styles.fields}>
            <TextField
              label="Email"
              icon="mail-outline"
              placeholder="Enter your email"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              editable={!loading}
            />
          </View>

          <Button
            label="Send code"
            onPress={handleSendOtp}
            loading={loading}
            style={styles.submit}
            icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
          />

          <Pressable
            style={styles.ghost}
            onPress={onBackToLogin}
            disabled={loading}
          >
            <Text style={authStyles.ghostLabel}>Back to log in</Text>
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
  fields: { marginTop: 32 },
  submit: { marginTop: 32 },
});
