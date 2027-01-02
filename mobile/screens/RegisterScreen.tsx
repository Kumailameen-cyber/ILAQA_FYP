// Create account: registration form; on success the runner goes on to
// verify their email.

import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import PasswordInput from '../components/PasswordInput';
import { MessagePopup, usePopup } from '../components/AppPopup';
import { Button, Logo, TextField } from '../components/ui';
import { authStyles } from '../components/authStyles';
import { colors, fonts } from '../theme/tokens';
import { postJson } from '../services/api';
import { NO_CONNECTION_MESSAGE, failureMessage } from '../services/errorText';

type RegisterScreenProps = {
  onBack?: () => void; // back arrow to the Welcome screen (else to Log in)
  onGoToLogin: () => void;
  onRegistrationSuccess: (email: string) => void;
};

export default function RegisterScreen({
  onBack,
  onGoToLogin,
  onRegistrationSuccess,
}: RegisterScreenProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { popup, showPopup, closePopup } = usePopup();

  const handleRegister = async () => {
    if (loading) return;

    if (!username.trim() || !displayName.trim() || !email.trim() || !password) {
      showPopup('warning', 'MISSING DETAILS', 'Please fill in all fields.');
      return;
    }

    if (username.trim().length < 3 || username.trim().length > 30) {
      showPopup('warning', 'INVALID USERNAME', 'Username must be 3–30 characters.');
      return;
    }

    if (displayName.trim().length < 2 || displayName.trim().length > 50) {
      showPopup('warning', 'INVALID NAME', 'Display name must be 2–50 characters.');
      return;
    }

    if (password.length < 8) {
      showPopup('warning', 'INVALID PASSWORD', 'Password must be at least 8 characters.');
      return;
    }

    setLoading(true);

    try {
      const { response, data } = await postJson('/api/auth/register', {
        username: username.trim(),
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });

      if (response.ok) {
        const registeredEmail = email.trim();

        setUsername('');
        setDisplayName('');
        setEmail('');
        setPassword('');

        // Go to email OTP verification.
        onRegistrationSuccess(registeredEmail);
      } else {
        const details = data?.errors
          ? String(Object.values(data.errors).flat().join('\n'))
          : data?.message || data?.title;

        showPopup(
          'error',
          'REGISTRATION FAILED',
          failureMessage(response.status, details, "Couldn't create your account. Try again.")
        );
      }
    } catch {
      showPopup(
        'error',
        'CONNECTION ERROR',
        NO_CONNECTION_MESSAGE
      );
    } finally {
      setLoading(false);
    }
  };

  // Live hints only; the server still checks the password on submit.
  const passwordRules = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'A number', met: /[0-9]/.test(password) },
    { label: 'Uppercase', met: /[A-Z]/.test(password) },
  ];

  return (
    <SafeAreaView style={authStyles.container}>
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={authStyles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={authStyles.topRow}>
          <Pressable
            style={authStyles.backButton}
            onPress={onBack ?? onGoToLogin}
            accessibilityRole="button"
            accessibilityLabel={onBack ? 'Back to welcome' : 'Back to log in'}
          >
            <Ionicons name="chevron-back" size={24} color={colors.chalk} />
          </Pressable>
          <Logo iconSize={24} textSize={20} />
          <View style={authStyles.topRowSpacer} />
        </View>

        <Text style={[authStyles.title, styles.title]}>
          Create{'\n'}
          <Text style={authStyles.accent}>your account.</Text>
        </Text>
        <Text style={[authStyles.subtitle, styles.subtitle]}>
          Join ILAQA and start owning your city.
        </Text>

        <View style={styles.fields}>
          <TextField
            label="Username"
            icon="at-outline"
            placeholder="Choose a username"
            autoCapitalize="none"
            autoCorrect={false}
            value={username}
            onChangeText={setUsername}
            editable={!loading}
          />

          <TextField
            label="Display name"
            icon="person-outline"
            placeholder="Your name, shown to others"
            value={displayName}
            onChangeText={setDisplayName}
            editable={!loading}
          />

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

          <View style={styles.passwordBlock}>
            <PasswordInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Create a password"
              autoComplete="new-password"
              editable={!loading}
            />

            <View style={styles.rules}>
              {passwordRules.map((rule) => (
                <View key={rule.label} style={styles.rule}>
                  <Ionicons
                    name={rule.met ? 'checkmark' : 'ellipse-outline'}
                    size={14}
                    color={rule.met ? colors.success : colors.text2}
                  />
                  <Text style={styles.ruleText}>{rule.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <Button
          label="Sign up"
          onPress={handleRegister}
          loading={loading}
          style={styles.submit}
          icon={<Ionicons name="arrow-forward" size={20} color={colors.onVolt} />}
        />

        <View style={styles.spacer} />

        <Text style={authStyles.footer}>
          Already have an account?{' '}
          <Text style={authStyles.footerLink} onPress={onGoToLogin}>
            Log in
          </Text>
        </Text>
      </ScrollView>

      <MessagePopup popup={popup} onClose={closePopup} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 38, lineHeight: 36, marginTop: 22 },
  subtitle: { marginTop: 10, fontSize: 15 },
  fields: { gap: 14, marginTop: 22 },
  passwordBlock: { gap: 8 },
  rules: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ruleText: {
    color: colors.text2,
    fontFamily: fonts.body,
    fontSize: 12,
  },
  submit: { marginTop: 24 },
  spacer: { flex: 1, minHeight: 24 },
});
