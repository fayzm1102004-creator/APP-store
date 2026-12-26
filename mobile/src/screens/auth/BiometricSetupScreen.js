import React, { useState } from 'react';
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
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { shadows } from '../../theme/shadows';
import { promptBiometricAuth } from '../../utils/biometrics';
import AnimatedPressable from '../../components/common/AnimatedPressable';

export default function BiometricSetupScreen({ onEnable, onSkip }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';

  const [enabling, setEnabling] = useState(false);

  const handleEnablePress = async () => {
    if (enabling) return;
    setEnabling(true);
    try {
      const authRes = await promptBiometricAuth({
        promptMessage: t('biometrics.authenticateToEnable', 'تأكيد البصمة لتفعيل الميزة'),
        fallbackLabel: t('biometrics.usePasscode', 'استخدم رمز الهاتف'),
      });
      if (authRes.success) {
        if (onEnable) {
          await onEnable();
        }
        Alert.alert(
          t('common.success', 'تم بنجاح'),
          t('biometrics.enabledSuccess', 'تم تفعيل الدخول بالبصمة بنجاح')
        );
      } else if (!authRes.isCancelled) {
        Alert.alert(
          t('common.error'),
          t('biometrics.unlockFailed', 'فشل التحقق من البصمة. يمكنك المحاولة مجدداً.')
        );
      }
    } catch {
      Alert.alert(
        t('common.error'),
        t('biometrics.unlockFailed', 'فشل التحقق من البصمة. يمكنك المحاولة مجدداً.')
      );
    } finally {
      setEnabling(false);
    }
  };

  // Design tokens (Warm Ivory Light + Forest-Charcoal Dark)
  const canvasBg = colors.screenBg;
  const cardBg = colors.cardBg;
  const primaryCtaBg = isDark ? colors.primaryCta : '#113932';
  const primaryInk = isDark ? '#48A996' : '#113932';
  const softPrimaryBg = isDark ? colors.primarySoft : '#E2ECE8';
  const accentColor = isDark ? '#E56B47' : '#C85A38';
  const outerRingBorder = isDark ? '#2A332F' : '#EAE6DF';
  const midRingBorder = isDark ? '#2E3A36' : '#DCE4E0';

  const benefits = [
    {
      key: 'fast',
      icon: 'lightning-bolt-outline',
      title: t('unlock.benefitFastTitle'),
      sub: t('unlock.benefitFastSub'),
    },
    {
      key: 'secure',
      icon: 'shield-lock-outline',
      title: t('unlock.benefitSecureTitle'),
      sub: t('unlock.benefitSecureSub'),
    },
    {
      key: 'control',
      icon: 'tune-variant',
      title: t('unlock.benefitControlTitle'),
      sub: t('unlock.benefitControlSub'),
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: canvasBg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={canvasBg}
      />

      {/* Top Bar: Back Button + Skip */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 16 : 12) + 8,
            flexDirection: rowDirection,
          },
        ]}
      >
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={onSkip}
          disabled={enabling}
          style={[
            styles.backBtn,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          <MaterialCommunityIcons
            name={isRTL ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.textPrimary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={onSkip}
          disabled={enabling}
          style={styles.skipBtn}
        >
          <Text style={[styles.skipText, { color: colors.textSecondary }]}>
            {t('onboarding.skip')}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Concentric Fingerprint Hero Medallion + Terracotta Shield Badge */}
        <View style={styles.medallionWrap}>
          <View style={[styles.outerRing, { borderColor: outerRingBorder }]}>
            <View style={[styles.middleRing, { borderColor: midRingBorder }]}>
              <View style={[styles.innerCircle, { backgroundColor: primaryCtaBg }]}>
                <MaterialCommunityIcons name="fingerprint" size={44} color="#F6F4EF" />
              </View>

              <View
                style={[
                  styles.shieldBadge,
                  {
                    backgroundColor: accentColor,
                    borderColor: canvasBg,
                    [isRTL ? 'left' : 'right']: 4,
                  },
                ]}
              >
                <MaterialCommunityIcons name="shield-check-outline" size={17} color="#FFFFFF" />
              </View>
            </View>
          </View>
        </View>

        {/* Headline & Subtitle */}
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {t('unlock.setupTitle')}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t('unlock.setupSubtitle')}
        </Text>

        {/* 3-Benefit Card */}
        <View
          style={[
            styles.benefitsCard,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          {benefits.map((b, idx) => (
            <View
              key={b.key}
              style={[
                styles.benefitRow,
                {
                  flexDirection: rowDirection,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderTopColor: colors.border,
                },
              ]}
            >
              <View style={[styles.benefitIconBox, { backgroundColor: softPrimaryBg }]}>
                <MaterialCommunityIcons name={b.icon} size={22} color={primaryInk} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.benefitTitle, { color: colors.textPrimary, textAlign }]}>
                  {b.title}
                </Text>
                <Text style={[styles.benefitSub, { color: colors.textSecondary, textAlign }]}>
                  {b.sub}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Primary CTA: Enable Biometrics Now */}
        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          onPress={handleEnablePress}
          disabled={enabling}
          scaleTo={0.97}
          containerStyle={{ width: '100%', marginTop: 18 }}
          style={[
            styles.primaryBtn,
            { flexDirection: rowDirection, backgroundColor: primaryCtaBg },
          ]}
        >
          {enabling ? (
            <ActivityIndicator size="small" color="#F6F4EF" />
          ) : (
            <>
              <MaterialCommunityIcons name="fingerprint" size={20} color="#F6F4EF" />
              <Text style={styles.primaryBtnText}>{t('unlock.enableNowBtn')}</Text>
            </>
          )}
        </AnimatedPressable>

        {/* Secondary CTA: Not Now */}
        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          onPress={onSkip}
          disabled={enabling}
          scaleTo={0.98}
          containerStyle={{ width: '100%', marginTop: 10 }}
          style={[
            styles.secondaryBtn,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
            {t('unlock.notNowBtn')}
          </Text>
        </AnimatedPressable>

        {/* Footer Support Note */}
        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          {t('unlock.setupFooterNote')}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 22,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  medallionWrap: {
    marginTop: 12,
    marginBottom: 22,
  },
  outerRing: {
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middleRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  innerCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldBadge: {
    position: 'absolute',
    bottom: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: 12,
    marginBottom: 22,
  },
  benefitsCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  benefitRow: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    alignItems: 'center',
    gap: 14,
  },
  benefitIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  benefitSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 18,
  },
  primaryBtn: {
    width: '100%',
    height: 52,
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
  secondaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  footerNote: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 16,
  },
});
