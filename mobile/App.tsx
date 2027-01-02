// App root: restores the login session and switches between the auth
// screens and the signed-in tabs (Home map, Ranks, Profile).

import './services/backgroundLocationTask';
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import RegisterScreen from './screens/RegisterScreen';
import LoginScreen from './screens/LoginScreen';
import { AppAlertHost, appAlert } from './components/AppAlert';
import HomeScreen from './screens/HomeScreen';
import WelcomeScreen from './screens/WelcomeScreen';
import VerifyEmailScreen from './screens/VerifyEmailScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import VerifyResetOtpScreen from './screens/VerifyResetOtpScreen';
import NewPasswordScreen from './screens/NewPasswordScreen';
import ProfileScreen from './screens/ProfileScreen';
import RanksScreen from './screens/RanksScreen';
import BottomTabBar, { MainTab } from './components/BottomTabBar';
import LoadingScreen from './components/LoadingScreen';
import FadeIn from './components/ui/FadeIn';
import { colors, fonts } from './theme/tokens';
import {
  Runner,
  clearTokens,
  logoutOnServer,
  restoreSession,
  saveRunner,
} from './services/session';
import { authFetch } from './services/api';
import { afterVerify } from './services/restoreDecision';
import { setDisplayRunner } from './services/displayStore';
import { setSignedOutListener, setUserSigningOut } from './services/authRequest';
import { sessionEndedNotice } from './services/sessionEnded';
import { failureText } from './services/errorText';

type Screen =
  | 'welcome'
  | 'register'
  | 'login'
  | 'home'
  | 'verifyEmail'
  | 'forgotPassword'
  | 'verifyResetOtp'
  | 'newPassword';

// The provider lets the tab bar read the bottom inset (Android navigation bar).
export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
      <AppAlertHost />
    </SafeAreaProvider>
  );
}

function AppContent() {
  // Archivo + Inter from assets/fonts. If loading fails (fontError) the app
  // carries on with the system font instead of a blank screen.
  const [fontsLoaded, fontError] = useFonts({
    [fonts.display]: require('./assets/fonts/Archivo-BlackItalic.ttf'),
    [fonts.wordmark]: require('./assets/fonts/Archivo-Black.ttf'),
    [fonts.number]: require('./assets/fonts/Archivo-ExtraBold.ttf'),
    [fonts.body]: require('./assets/fonts/Inter-400Regular.ttf'),
    [fonts.bodyMedium]: require('./assets/fonts/Inter-500Medium.ttf'),
    [fonts.bodySemi]: require('./assets/fonts/Inter-600SemiBold.ttf'),
    [fonts.bodyBold]: require('./assets/fonts/Inter-700Bold.ttf'),
  });
  const fontsReady = fontsLoaded || !!fontError;

  const [screen, setScreen] = useState<Screen>('welcome');
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [runner, setRunner] = useState<Runner | null>(null);
  // True while the app runs on the saved session because the server could
  // not be reached when it opened.
  const [offlineSession, setOfflineSession] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');

  useEffect(() => {
    const restore = async () => {
      try {
        const { runner: restoredRunner, offline } = await restoreSession();
        // Nobody signed in: stay on the Welcome screen.
        if (!restoredRunner) return;

        setDisplayRunner(restoredRunner.id);
        setRunner(restoredRunner);
        setOfflineSession(offline);
        setScreen('home');
      } catch {
        // A temporary network error should not delete saved tokens.
        console.log('Unable to restore session.');
      } finally {
        setCheckingSession(false);
      }
    };

    restore();
  }, []);

  // Keep the runner's id, name and photo link on the phone, so the app can
  // open without network.
  useEffect(() => {
    if (runner) saveRunner(runner).catch(() => {});
  }, [runner]);

  // Opened without network: the runner and the run in progress come from the
  // phone. Ask the server every 15 s until it answers. The request goes
  // through the shared path (authRequest.ts): an expired token is renewed
  // quietly, and if the server refuses the refresh (400/401, for example the
  // account logged in on another phone) the runner is signed out with the
  // usual message. A replaced session never keeps working.
  const verifying = useRef(false);
  useEffect(() => {
    if (!offlineSession) return;

    const verify = async () => {
      if (verifying.current) return;
      verifying.current = true;
      let answered = false;
      try {
        const response = await authFetch('/api/runner/me');
        answered = response.ok;
      } catch {
        // Still offline (or signed out: this effect stops then).
      } finally {
        verifying.current = false;
      }
      if (afterVerify(answered) === 'done') setOfflineSession(false);
    };

    void verify();
    const timer = setInterval(verify, 15000);
    return () => clearInterval(timer);
  }, [offlineSession]);

  // The session ended without the runner asking (the server refused the
  // refresh: another phone logged in, or the session expired). The tokens are
  // already cleared; GPS points waiting in SQLite are kept for the next login.
  useEffect(() => {
    setSignedOutListener((code) => {
      setOfflineSession(false);
      setRunner(null);
      setActiveTab('home');
      setScreen('welcome');
      // One message. The "another phone" text only when the server said so.
      const notice = sessionEndedNotice(code);
      appAlert(
        'warning',
        notice.title,
        notice.message,
        notice.replaced
          ? [
              // RESET PASSWORD sits in the cancel slot: the Android back key
              // only closes the popup and never opens this.
              {
                text: 'Reset password',
                style: 'cancel',
                onPress: () => setScreen('forgotPassword'),
              },
              { text: 'Log in', onPress: () => setScreen('login') },
            ]
          : undefined
      );
    });
    return () => setSignedOutListener(null);
  }, []);

  const handleLoginSuccess = (loggedInRunner: Runner) => {
    setUserSigningOut(false);
    setDisplayRunner(loggedInRunner.id);
    setRunner(loggedInRunner);
    setScreen('home');
    setActiveTab('home');
  };

  const handleLogout = async () => {
    // Signing out on purpose: no "you were signed out" message.
    setUserSigningOut(true);
    try {
      await logoutOnServer();

      // Remove both tokens from the phone.
      await clearTokens();

      setOfflineSession(false);
      setRunner(null);
      setScreen('welcome');
      setActiveTab('home');
    } catch (error) {
      console.log('Logout failed:', error);
      setUserSigningOut(false);

      appAlert(
        'error',
        'Logout failed',
        failureText(error, "Couldn't sign you out. Try again.") ?? "Couldn't sign you out. Try again."
      );
    }
  };

  const handleAccountDeleted = async () => {
    // The backend has already deleted the account.
    // No need to call the logout API.
    setUserSigningOut(true);
    try {
      await clearTokens();
    } finally {
      // Clear the logged-in user and return to Welcome.
      setOfflineSession(false);
      setRunner(null);
      setActiveTab('home');
      setScreen('welcome');
    }
  };

  const clearPasswordReset = () => {
    setResetEmail('');
    setResetToken('');
  };

  if (checkingSession || !fontsReady) {
    return <LoadingScreen />;
  }

  if (screen === 'home' && runner) {
    return (
      <View style={styles.mainContainer}>
        <View style={styles.screenContainer}>
          <FadeIn key={activeTab}>
          {activeTab === 'home' ? (
            <HomeScreen
              runnerId={runner.id}
              displayName={runner.displayName}
            />
          ) : activeTab === 'ranks' ? (
            <RanksScreen runnerId={runner.id} />
          ) : activeTab === 'profile' ? (
            <ProfileScreen
              runnerId={runner.id}
              onDisplayNameUpdated={(newName) => {
                setRunner((current) =>
                  current ? { ...current, displayName: newName } : current
                );
              }}
              onAccountDeleted={handleAccountDeleted}
              onLogout={handleLogout}
            />
          ) : (
            <View style={styles.comingSoonContainer}>
              <Text style={styles.comingSoonTitle}>
                {activeTab.toUpperCase()}
              </Text>
              <Text style={styles.comingSoonText}>
                This feature is coming soon.
              </Text>
            </View>
          )}
          </FadeIn>
        </View>

        <BottomTabBar activeTab={activeTab} onTabChange={setActiveTab} />
      </View>
    );
  }

  if (screen === 'verifyEmail') {
    return (
      <VerifyEmailScreen
        email={verificationEmail}
        onVerified={() => {
          setVerificationEmail('');
          setScreen('login');
        }}
        onBackToLogin={() => setScreen('login')}
        onRegisterAgain={() => {
          setVerificationEmail('');
          setScreen('register');
        }}
      />
    );
  }

  if (screen === 'forgotPassword') {
    return (
      <ForgotPasswordScreen
        onOtpRequested={(email) => {
          setResetEmail(email);
          setResetToken('');
          setScreen('verifyResetOtp');
        }}
        onBackToLogin={() => {
          clearPasswordReset();
          setScreen('login');
        }}
      />
    );
  }

  if (screen === 'verifyResetOtp') {
    return (
      <VerifyResetOtpScreen
        email={resetEmail}
        onVerified={(token) => {
          setResetToken(token);
          setScreen('newPassword');
        }}
        onBack={() => {
          setResetToken('');
          setScreen('forgotPassword');
        }}
      />
    );
  }

  if (screen === 'newPassword') {
    return (
      <NewPasswordScreen
        email={resetEmail}
        resetToken={resetToken}
        onResetSuccess={() => {
          clearPasswordReset();
          setScreen('login');
        }}
        onResetCancelled={() => {
          clearPasswordReset();
          setScreen('login');
        }}
      />
    );
  }

  // Welcome: whenever nobody is signed in (first launch, sign-out, deleted
  // account). It leads to Sign up or Log in; both have a back arrow to it.
  if (screen === 'welcome') {
    return (
      <WelcomeScreen
        onCreateAccount={() => setScreen('register')}
        onLogIn={() => setScreen('login')}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        onBack={() => setScreen('welcome')}
        onGoToRegister={() => setScreen('register')}
        onLoginSuccess={handleLoginSuccess}
        onForgotPassword={() => {
          clearPasswordReset();
          setScreen('forgotPassword');
        }}
        onVerifyEmail={(email) => {
          setVerificationEmail(email);
          setScreen('verifyEmail');
        }}
      />
    );
  }

  return (
    <RegisterScreen
      onBack={() => setScreen('welcome')}
      onGoToLogin={() => setScreen('login')}
      onRegistrationSuccess={(email) => {
        setVerificationEmail(email);
        setScreen('verifyEmail');
      }}
    />
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  screenContainer: {
    flex: 1,
  },
  comingSoonContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0C0D0C',
  },
  comingSoonTitle: {
    color: '#C6FF35',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 2,
  },
  comingSoonText: {
    color: '#999E99',
    fontSize: 14,
    marginTop: 12,
  },
});
