import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { AUTH_PALETTE } from './authTheme';
import { useTheme } from '../../context/ThemeContext';
import { colors, createThemedStyles } from '../../theme/colors';
/**
 * Segmented control for Email vs Egyptian Mobile Number registration.
 * Features a smooth RTL-aware sliding crimson gradient indicator.
 */
export default function RegisterMethodSwitch({
  signupMethod,
  onSelectMethod,
  isRTL,
  reduceMotion = false,
  t,
}) {
  useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const [slideAnim] = useState(() => new Animated.Value(signupMethod === 'phone' ? 1 : 0));

  useEffect(() => {
    const target = signupMethod === 'phone' ? 1 : 0;
    if (reduceMotion) {
      slideAnim.setValue(target);
      return;
    }

    Animated.spring(slideAnim, {
      toValue: target,
      friction: 8,
      tension: 95,
      useNativeDriver: true,
    }).start();
  }, [signupMethod, reduceMotion, slideAnim]);

  const innerPadding = 4;
  const segmentWidth = trackWidth > innerPadding * 2 ? (trackWidth - innerPadding * 2) / 2 : 0;
  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, isRTL ? -segmentWidth : segmentWidth],
  });

  const isEmailActive = signupMethod === 'email';
  const isPhoneActive = signupMethod === 'phone';

  return (
    <View style={styles.container}>
      <View style={[styles.labelRow, { direction: isRTL ? 'rtl' : 'ltr' }]}>
        <Ionicons name="shield-checkmark" size={14} color={AUTH_PALETTE.crimson} style={styles.labelIcon} />
        <Text style={[styles.label, { textAlign: isRTL ? 'right' : 'left' }]}>
          {t('auth.signupMethod')}
        </Text>
      </View>

      <View
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        style={[styles.track, { direction: isRTL ? 'rtl' : 'ltr' }]}
        accessibilityRole="tablist"
        accessibilityLabel={t('auth.signupMethod')}
      >
        {segmentWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingPillWrap,
              {
                width: segmentWidth,
                transform: [{ translateX }],
              },
            ]}
          >
            <LinearGradient
              colors={[AUTH_PALETTE.crimson, AUTH_PALETTE.deepCrimson]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.slidingPillGradient}
            />
          </Animated.View>
        )}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onSelectMethod('email')}
          style={[styles.segmentBtn, !segmentWidth && isEmailActive && styles.fallbackActiveBtn]}
          accessibilityRole="tab"
          accessibilityState={{ selected: isEmailActive }}
          accessibilityLabel={t('auth.email')}
        >
          <Ionicons
            name={isEmailActive ? 'checkmark-circle' : 'mail-outline'}
            size={15}
            color={isEmailActive ? AUTH_PALETTE.white : AUTH_PALETTE.textMuted}
            style={styles.segmentIcon}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[styles.segmentText, isEmailActive && styles.segmentTextActive]}
          >
            {t('auth.email')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onSelectMethod('phone')}
          style={[styles.segmentBtn, !segmentWidth && isPhoneActive && styles.fallbackActiveBtn]}
          accessibilityRole="tab"
          accessibilityState={{ selected: isPhoneActive }}
          accessibilityLabel={t('auth.phone')}
        >
          <Ionicons
            name={isPhoneActive ? 'checkmark-circle' : 'call-outline'}
            size={15}
            color={isPhoneActive ? AUTH_PALETTE.white : AUTH_PALETTE.textMuted}
            style={styles.segmentIcon}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[styles.segmentText, isPhoneActive && styles.segmentTextActive]}
          >
            {t('auth.phone')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = createThemedStyles(() => ({
  container: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  labelIcon: {
    marginEnd: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '800',
    color: AUTH_PALETTE.textPrimary,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AUTH_PALETTE.inputBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softNeutral,
    padding: 4,
    position: 'relative',
    minHeight: 48,
  },
  slidingPillWrap: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    start: 4,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: AUTH_PALETTE.crimson,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
    elevation: 3,
  },
  slidingPillGradient: {
    flex: 1,
    borderRadius: 12,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 12,
    zIndex: 1,
  },
  fallbackActiveBtn: {
    backgroundColor: AUTH_PALETTE.crimson,
  },
  segmentIcon: {
    marginEnd: 6,
    flexShrink: 0,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: AUTH_PALETTE.textMuted,
    flexShrink: 1,
  },
  segmentTextActive: {
    color: AUTH_PALETTE.white,
    fontWeight: '800',
  },
}));
