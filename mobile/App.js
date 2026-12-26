import React, { useContext, useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import './src/locales/i18n'; // Initialize i18next
import { AuthProvider, AuthContext } from './src/context/AuthContext';
import { CartProvider } from './src/context/CartContext';
import { WishlistProvider } from './src/context/WishlistContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';
import UnlockScreen from './src/screens/auth/UnlockScreen';
import BiometricSetupScreen from './src/screens/auth/BiometricSetupScreen';
import ErrorBoundary from './src/components/ErrorBoundary';
import OfflineBanner from './src/components/OfflineBanner';
import SplashScreen from './src/components/SplashScreen';
import OnboardingScreen from './src/screens/common/OnboardingScreen';
import StoreLoader from './src/components/common/StoreLoader';
import { colors } from './src/theme/colors';
import { parseAndValidateDeepLink } from './src/utils/deepLinkValidator';

function AppContent() {
  const { isDark, colors: themeColors } = useTheme();
  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const {
    isLocked,
    isLoading,
    showBiometricPrompt,
    enableBiometricsFromPrompt,
    dismissBiometricPrompt,
    userRole,
    userName,
    userEmail,
    unlockWithBiometrics,
    unlockWithPassword,
    pendingNavigation,
    queuePendingNavigation,
    consumePendingNavigation,
  } = useContext(AuthContext);

  // Root-level deep link listener: captures & validates links while locked or loading
  useEffect(() => {
    // Check initial launch URL
    Linking.getInitialURL()
      .then((url) => {
        if (url) {
          const validated = parseAndValidateDeepLink(url);
          if (validated) {
            queuePendingNavigation(validated);
          }
        }
      })
      .catch(() => {});

    // Foreground / resume link listener
    const subscription = Linking.addEventListener('url', (event) => {
      if (event?.url) {
        const validated = parseAndValidateDeepLink(event.url);
        if (validated) {
          queuePendingNavigation(validated);
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [queuePendingNavigation]);

  // Check first-launch onboarding flag once
  useEffect(() => {
    AsyncStorage.getItem('@egyshop_onboarding_seen')
      .then((val) => {
        if (!val) {
          setShowOnboarding(true);
        }
      })
      .catch(() => {})
      .finally(() => setOnboardingChecked(true));
  }, []);

  // Silent OTA update check (EAS Update) on standalone builds
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    let active = true;
    (async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (active && update.isAvailable) {
          await Updates.fetchUpdateAsync();
          if (active) {
            await Updates.reloadAsync();
          }
        }
      } catch {
        // Offline or update server unreachable — continue with cached bundle
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleFinishOnboarding = (openLogin = false) => {
    AsyncStorage.setItem('@egyshop_onboarding_seen', '1').catch(() => {});
    setShowOnboarding(false);
    if (openLogin) {
      queuePendingNavigation({ screen: 'Login' });
    }
  };

  // Website-matching animated cart entrance shown on launch before any screen
  if (showSplash) {
    return (
      <SplashScreen
        isAppReady={!isLoading}
        onComplete={() => setShowSplash(false)}
      />
    );
  }

  // Requirement 4: Prevent brief rendering of protected screens during startup
  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: themeColors.screenBg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <StoreLoader />
      </View>
    );
  }

  // Requirement 4: Strict navigation gate — Navigation tree is unmounted while locked
  if (isLocked) {
    return (
      <UnlockScreen
        userName={userName}
        userEmail={userEmail}
        onUnlockSuccess={unlockWithBiometrics}
        onUsePassword={unlockWithPassword}
      />
    );
  }

  // Post-login Biometric Opt-In Prompt Screen
  if (showBiometricPrompt && userRole) {
    return (
      <BiometricSetupScreen
        onEnable={enableBiometricsFromPrompt}
        onSkip={dismissBiometricPrompt}
      />
    );
  }

  // First-launch curated Onboarding screen for guests
  if (onboardingChecked && showOnboarding && !userRole) {
    return (
      <OnboardingScreen
        onStartShopping={() => handleFinishOnboarding(false)}
        onSignIn={() => handleFinishOnboarding(true)}
      />
    );
  }

  // Mount authenticated NavigationContainer tree only after unlock succeeds
  return (
    <View style={[styles.contentContainer, { backgroundColor: themeColors.screenBg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <OfflineBanner />
      <AppNavigator
        userRole={userRole}
        pendingNavigation={pendingNavigation}
        onPendingNavigationConsumed={consumePendingNavigation}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={styles.root}>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <AppContent />
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.screenBg,
  },
});
