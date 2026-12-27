// App root: restores the login session and switches between the auth
// screens and the signed-in tabs (Home map, Ranks, Profile).

import './services/backgroundLocationTask';
import { useEffect, useState } from 'react';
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
import { hasSeen, markSeen } from './services/firstRun';
import {
  Runner,
  clearTokens,
  logoutOnServer,
  restoreSession,
} from './services/session';

type Screen =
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

  const [screen, setScreen] = useState<Screen>('login');
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [runner, setRunner] = useState<Runner | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  // Welcome slides: first launch only, before Login.
  const [showWelcome, setShowWelcome] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');

  useEffect(() => {
    const restore = async () => {
      try {
        const restoredRunner = await restoreSession();
        if (!restoredRunner) {
          setShowWelcome(!(await hasSeen('welcomeSeen')));
          return;
        }

        // Someone already signed in has no need for the welcome slides.
        void markSeen('welcomeSeen');
        setRunner(restoredRunner);
        setScreen('home');
      } catch {
        // A temporary network error should not delete saved tokens.
        console.log('Unable to restore session.');
        setShowWelcome(!(await hasSeen('welcomeSeen')));
      } finally {
        setCheckingSession(false);
      }
    };

    restore();
  }, []);

  const handleLoginSuccess = (loggedInRunner: Runner) => {
    setRunner(loggedInRunner);
    setScreen('home');
    setActiveTab('home');
  };

  const handleLogout = async () => {
    try {
      await logoutOnServer();

      // Remove both tokens from the phone.
      await clearTokens();

      setRunner(null);
      setScreen('login');
      setActiveTab('home');
    } catch (error) {
      console.log('Logout failed:', error);

      appAlert(
        'error',
        'Logout failed',
        'Could not complete logout. Check your connection and try again.'
      );
    }
  };

  const handleAccountDeleted = async () => {
    // The backend has already deleted the account.
    // No need to call the logout API.
    try {
      await clearTokens();
    } finally {
      // Clear the logged-in user and return to Login.
      setRunner(null);
      setActiveTab('home');
      setScreen('login');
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

  if (screen === 'login' && showWelcome) {
    return (
      <WelcomeScreen
        onFinish={() => {
          void markSeen('welcomeSeen');
          setShowWelcome(false);
        }}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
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
