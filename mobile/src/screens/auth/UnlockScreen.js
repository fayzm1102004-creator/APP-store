import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  I18nManager,
  Platform,
  Alert,
  StyleSheet,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { shadows } from '../../theme/shadows';
import { promptBiometricAuth } from '../../utils/biometrics';
import AnimatedPressable from '../../components/common/AnimatedPressable';

const getInitials = (name, email) => {
  const source = (name || '').trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  const mail = (email || '').trim();
  if (mail) return mail.slice(0, 2).toUpperCase();
  return 'ES';
};

export default function UnlockScreen({
  userName,
  userEmail,
  onUnlockSuccess,
  onUsePassword,
}) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const startAlign = isRTL !== I18nManager.isRTL ? 'flex-end' : 'flex-start';

  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const initials = useMemo(() => getInitials(userName, userEmail), [userName, userEmail]);
  const firstName = useMemo(() => {
    const clean = (userName || '').trim();
    return clean ? clean.split(/\s+/)[0] : '';
  }, [userName]);

  const triggerBiometricPrompt = useCallback(async () => {
    if (isAuthenticating) return;
    setIsAuthenticating(true);
    setErrorMessage(null);

    try {
      const result = await promptBiometricAuth({
        promptMessage: t('biometrics.promptMessage', 'فتح تطبيق السوق'),
        fallbackLabel: t('biometrics.usePasscode', 'استخدم رمز الهاتف'),
      });

      if (result.success) {
        if (onUnlockSuccess) {
          await onUnlockSuccess();
        }
      } else if (result.isLockout) {
        setErrorMessage(
          t(
            'biometrics.lockout',
            'تم قفل الدخول بالبصمة مؤقتاً بسبب تكرار المحاولات الخاطئة. يرجى استخدام كلمة المرور.'
          )
        );
      } else if (result.isCancelled) {
        setErrorMessage(t('biometrics.userCancelled', 'تم إلغاء التحقق من البصمة.'));
      } else {
        setErrorMessage(
          t(
            'biometrics.unlockFailed',
            'فشل التحقق من البصمة. يمكنك المحاولة مجدداً أو استخدام كلمة المرور.'
          )
        );
      }
    } catch {
      setErrorMessage(
        t(
          'biometrics.unlockFailed',
          'فشل التحقق من البصمة. يمكنك المحاولة مجدداً أو استخدام كلمة المرور.'
        )
      );
    } finally {
      setIsAuthenticating(false);
    }
  }, [isAuthenticating, onUnlockSuccess, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      triggerBiometricPrompt();
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTroublePress = () => {
    Alert.alert(
      t('unlock.troubleSigningIn'),
      t('unlock.troubleModalMsg'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('unlock.usePasswordBtn'), onPress: onUsePassword },
      ]
    );
  };

  // Design tokens (Warm Ivory Light + Forest-Charcoal Dark)
  const canvasBg = colors.screenBg;
  const cardBg = colors.cardBg;
  const primaryCtaBg = isDark ? colors.primaryCta : '#113932';
  const primaryInk = isDark ? '#48A996' : '#113932';
  const accentColor = isDark ? '#E56B47' : '#C85A38';
  const accentSoftBg = isDark ? colors.accentSoft : '#FBECE7';
  const accentSoftInk = isDark ? '#F28C6E' : '#C85A38';
  const outerRingBorder = isDark ? '#2A332F' : '#EAE6DF';
  const midRingBorder = isDark ? '#2E3A36' : '#DCE4E0';

  return (
    <View style={[styles.root, { backgroundColor: canvasBg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={canvasBg}
      />

      {/* Top Bar: Brand Identity + Switch Account */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 16 : 12) + 8,
            flexDirection: rowDirection,
          },
        ]}
      >
        <View style={[styles.brandGroup, { flexDirection: rowDirection }]}>
          <View style={[styles.brandLogoTile, { backgroundColor: '#113932', borderColor: colors.border }]}>
            <MaterialCommunityIcons name="shopping-outline" size={20} color="#F6F4EF" />
          </View>
          <View style={{ alignItems: startAlign }}>
            <Text style={[styles.brandName, { color: colors.textPrimary }]}>
              {t('unlock.appName')}
            </Text>
            <Text style={[styles.brandSub, { color: colors.textSecondary }]}>
              {t('unlock.subtitle')}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={onUsePassword}
          disabled={isAuthenticating}
          style={styles.switchAccountBtn}
        >
          <Text style={[styles.switchAccountText, { color: colors.textSecondary }]}>
            {t('unlock.switchAccount')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Center Content */}
      <View style={styles.centerContent}>
        {/* User Avatar + Greeting */}
        <View style={[styles.avatarRing, { borderColor: outerRingBorder, backgroundColor: cardBg }]}>
          <View style={[styles.avatarCircle, { backgroundColor: primaryCtaBg }]}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
        </View>

        <Text style={[styles.greetingTitle, { color: colors.textPrimary }]}>
          {firstName
            ? t('unlock.welcomeBackNamed', { name: firstName })
            : t('unlock.welcomeBack')}
        </Text>
        {userEmail ? (
          <Text style={[styles.emailText, { color: colors.textSecondary }]} numberOfLines={1}>
            {userEmail}
          </Text>
        ) : null}

        {/* Central Biometric Card */}
        <View
          style={[
            styles.bioCard,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          {/* Concentric Fingerprint Medallion */}
          <AnimatedPressable
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('unlock.continueBiometric')}
            onPress={triggerBiometricPrompt}
            disabled={isAuthenticating}
            scaleTo={0.94}
            style={styles.medallionWrap}
          >
            <View style={[styles.outerRing, { borderColor: outerRingBorder }]}>
              <View style={[styles.middleRing, { borderColor: midRingBorder }]}>
                {/* Terracotta Progress Arc */}
                <View
                  style={[
                    styles.accentArc,
                    {
                      borderTopColor: accentColor,
                      borderLeftColor: accentColor,
                    },
                  ]}
                />
                <View style={[styles.innerCircle, { backgroundColor: primaryCtaBg }]}>
                  {isAuthenticating ? (
                    <ActivityIndicator size="large" color="#F6F4EF" />
                  ) : (
                    <MaterialCommunityIcons name="fingerprint" size={40} color="#F6F4EF" />
                  )}
                </View>
              </View>
            </View>
          </AnimatedPressable>

          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            {t('unlock.quickBiometricTitle')}
          </Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            {t('unlock.quickBiometricSub')}
          </Text>

          {/* Inline Error Banner */}
          {errorMessage ? (
            <View
              style={[
                styles.errorBanner,
                { flexDirection: rowDirection, backgroundColor: accentSoftBg },
              ]}
            >
              <MaterialCommunityIcons name="alert-circle-outline" size={17} color={accentSoftInk} />
              <Text
                style={[
                  styles.errorText,
                  { color: accentSoftInk, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {errorMessage}
              </Text>
            </View>
          ) : null}

          {/* Primary CTA Pill Button */}
          <AnimatedPressable
            accessible={true}
            accessibilityRole="button"
            onPress={triggerBiometricPrompt}
            disabled={isAuthenticating}
            scaleTo={0.97}
            containerStyle={{ width: '100%' }}
            style={[
              styles.primaryBtn,
              { flexDirection: rowDirection, backgroundColor: primaryCtaBg },
            ]}
          >
            <MaterialCommunityIcons name="fingerprint" size={20} color="#F6F4EF" />
            <Text style={styles.primaryBtnText}>{t('unlock.continueBiometric')}</Text>
          </AnimatedPressable>
        </View>

        {/* Secondary Password Button */}
        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          onPress={onUsePassword}
          disabled={isAuthenticating}
          scaleTo={0.98}
          containerStyle={{ width: '100%', marginTop: 14 }}
          style={[
            styles.passwordBtn,
            {
              flexDirection: rowDirection,
              backgroundColor: cardBg,
              borderColor: colors.border,
            },
            !isDark && shadows.soft,
          ]}
        >
          <MaterialCommunityIcons name="lock-outline" size={18} color={colors.textPrimary} />
          <Text style={[styles.passwordBtnText, { color: colors.textPrimary }]}>
            {t('unlock.usePasswordBtn')}
          </Text>
        </AnimatedPressable>

        {/* Trouble Signing In Link */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={handleTroublePress}
          style={styles.troubleLinkBtn}
        >
          <Text style={[styles.troubleLinkText, { color: accentColor }]}>
            {t('unlock.troubleSigningIn')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Privacy Footer */}
      <View
        style={[
          styles.footerRow,
          {
            flexDirection: rowDirection,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
      >
        <MaterialCommunityIcons name="shield-check" size={16} color={primaryInk} />
        <Text style={[styles.footerText, { color: colors.textMuted }]}>
          {t('unlock.deviceProtectedNote')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandGroup: {
    alignItems: 'center',
    gap: 10,
  },
  brandLogoTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 20,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  switchAccountBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  switchAccountText: {
    fontSize: 13,
    fontWeight: '700',
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  avatarRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#F6F4EF',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  greetingTitle: {
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 4,
  },
  emailText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 22,
  },
  bioCard: {
    width: '100%',
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
  },
  medallionWrap: {
    marginBottom: 18,
  },
  outerRing: {
    width: 122,
    height: 122,
    borderRadius: 61,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middleRing: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  accentArc: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2.5,
    borderColor: 'transparent',
    transform: [{ rotate: '-18deg' }],
  },
  innerCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 6,
  },
  cardSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  errorBanner: {
    width: '100%',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  primaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#F6F4EF',
    fontSize: 15,
    fontWeight: '800',
  },
  passwordBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  passwordBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  troubleLinkBtn: {
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  troubleLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  footerRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 20,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
