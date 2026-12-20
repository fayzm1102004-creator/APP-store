import React, { forwardRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Animated,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AUTH_PALETTE } from './authTheme';
import { useTheme } from '../../context/ThemeContext';
import { colors, createThemedStyles } from '../../theme/colors';
const getPasswordStrength = (pwd, t) => {
  if (!pwd) {
    return { score: 0, label: t('auth.strengthIdle'), color: AUTH_PALETTE.softNeutral };
  }
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { score: 1, label: t('auth.strengthWeak'), color: AUTH_PALETTE.crimson };
  if (score === 2) return { score: 2, label: t('auth.strengthFair'), color: '#D97706' };
  if (score === 3) return { score: 3, label: t('auth.strengthGood'), color: AUTH_PALETTE.gold };
  return { score: 4, label: t('auth.strengthStrong'), color: AUTH_PALETTE.success };
};

/**
 * Reusable registration input with animated focus border/background,
 * RTL-aware label with icon, inline validation error, password toggle,
 * and optional Egyptian +20 prefix badge.
 */
const RegisterFormInput = forwardRef(function RegisterFormInput(
  {
    label,
    labelIcon,
    icon,
    value,
    onChangeText,
    placeholder,
    isFocused,
    onFocus,
    onBlur,
    error,
    isRTL,
    reduceMotion = false,
    isPhone = false,
    isPassword = false,
    showPassword = false,
    onTogglePassword,
    showStrengthMeter = false,
    forceLtrText = false,
    onLayoutContainer,
    t,
    ...textInputProps
  },
  ref
) {
  useTheme();
  const [focusAnim] = useState(() => new Animated.Value(isFocused ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      focusAnim.setValue(isFocused ? 1 : 0);
      return;
    }

    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [isFocused, reduceMotion, focusAnim]);

  const borderColor = error
    ? AUTH_PALETTE.crimson
    : focusAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [AUTH_PALETTE.softNeutral, AUTH_PALETTE.crimson],
      });

  const backgroundColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [AUTH_PALETTE.inputBg, AUTH_PALETTE.inputBgFocused],
  });

  const strength = showStrengthMeter ? getPasswordStrength(value, t) : null;
  const resolvedTextAlign = isPhone || forceLtrText ? 'left' : isRTL ? 'right' : 'left';
  const resolvedWritingDirection = isPhone || forceLtrText ? 'ltr' : isRTL ? 'rtl' : 'ltr';

  return (
    <View
      style={styles.inputGroup}
      onLayout={onLayoutContainer ? (e) => onLayoutContainer(e.nativeEvent.layout.y) : undefined}
    >
      <View style={[styles.labelRow, { direction: isRTL ? 'rtl' : 'ltr' }]}>
        {labelIcon ? (
          <Ionicons
            name={labelIcon}
            size={14}
            color={error || isFocused ? AUTH_PALETTE.crimson : AUTH_PALETTE.deepCrimson}
            style={styles.labelIcon}
          />
        ) : null}
        <Text
          style={[
            styles.inputLabel,
            {
              textAlign: isRTL ? 'right' : 'left',
              writingDirection: isRTL ? 'rtl' : 'ltr',
            },
          ]}
        >
          {label}
        </Text>
      </View>

      <Animated.View
        style={[
          styles.inputContainer,
          isPhone && styles.phoneInputContainer,
          !isPhone && { direction: isRTL ? 'rtl' : 'ltr' },
          {
            borderColor,
            backgroundColor,
          },
          isFocused && !error && styles.inputFocusedShadow,
          error && styles.inputErrorShadow,
        ]}
      >
        {isPhone ? (
          <View style={styles.countryPrefixBadge}>
            <Text style={styles.countryPrefixText}>+20</Text>
          </View>
        ) : icon ? (
          <Ionicons
            name={icon}
            size={19}
            color={error || isFocused ? AUTH_PALETTE.crimson : AUTH_PALETTE.textMuted}
            style={styles.inputIcon}
          />
        ) : null}

        <TextInput
          ref={ref}
          style={[
            styles.input,
            isPhone && styles.phoneInputLtr,
            {
              textAlign: resolvedTextAlign,
              writingDirection: resolvedWritingDirection,
            },
          ]}
          placeholder={placeholder}
          placeholderTextColor={AUTH_PALETTE.textMuted}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          secureTextEntry={isPassword ? !showPassword : false}
          accessibilityLabel={label}
          {...textInputProps}
        />

        {isPhone && icon ? (
          <Ionicons
            name={icon}
            size={18}
            color={error || isFocused ? AUTH_PALETTE.crimson : AUTH_PALETTE.textMuted}
            style={styles.phoneTrailingIcon}
          />
        ) : null}

        {isPassword ? (
          <TouchableOpacity
            onPress={onTogglePassword}
            style={styles.eyeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
          >
            <Ionicons
              name={showPassword ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={isFocused ? AUTH_PALETTE.crimson : AUTH_PALETTE.textMuted}
            />
          </TouchableOpacity>
        ) : null}
      </Animated.View>

      {showStrengthMeter && strength ? (
        <View style={[styles.strengthRow, { direction: isRTL ? 'rtl' : 'ltr' }]}>
          <View style={styles.strengthTrack}>
            {[1, 2, 3, 4].map((step) => (
              <View
                key={step}
                style={[
                  styles.strengthSegment,
                  {
                    backgroundColor:
                      strength.score >= step ? strength.color : AUTH_PALETTE.softNeutral,
                  },
                ]}
              />
            ))}
          </View>
          <Text
            style={[
              styles.strengthLabel,
              {
                color: strength.score > 0 ? strength.color : AUTH_PALETTE.textMuted,
              },
            ]}
          >
            {strength.label}
          </Text>
        </View>
      ) : null}

      {error ? (
        <View
          style={[styles.errorRow, { direction: isRTL ? 'rtl' : 'ltr' }]}
          accessibilityLiveRegion="polite"
        >
          <Ionicons name="alert-circle" size={14} color={AUTH_PALETTE.crimson} style={styles.errorIcon} />
          <Text
            style={[
              styles.errorText,
              {
                textAlign: isRTL ? 'right' : 'left',
                writingDirection: isRTL ? 'rtl' : 'ltr',
              },
            ]}
          >
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = createThemedStyles(() => ({
  inputGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  labelIcon: {
    marginEnd: 6,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: AUTH_PALETTE.textPrimary,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    borderWidth: 1.5,
    paddingHorizontal: 13,
    minHeight: 50,
  },
  inputFocusedShadow: {
    shadowColor: AUTH_PALETTE.crimson,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
  },
  inputErrorShadow: {
    backgroundColor: AUTH_PALETTE.crimsonSoft,
  },
  inputIcon: {
    marginEnd: 9,
  },
  phoneInputContainer: {
    direction: 'ltr',
    paddingHorizontal: 0,
    overflow: 'hidden',
  },
  countryPrefixBadge: {
    height: 50,
    paddingHorizontal: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderEndWidth: 1,
    borderEndColor: AUTH_PALETTE.softNeutral,
    backgroundColor: AUTH_PALETTE.cardBg,
  },
  countryPrefixText: {
    fontSize: 13,
    fontWeight: '800',
    color: AUTH_PALETTE.textPrimary,
  },
  phoneInputLtr: {
    paddingHorizontal: 12,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  phoneTrailingIcon: {
    marginEnd: 13,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '600',
    color: AUTH_PALETTE.textPrimary,
    paddingVertical: 12,
  },
  eyeButton: {
    minWidth: 38,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: 4,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
    gap: 8,
  },
  strengthTrack: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  strengthSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  errorIcon: {
    marginEnd: 5,
    flexShrink: 0,
  },
  errorText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: AUTH_PALETTE.deepCrimson,
    lineHeight: 16,
  },
}));

export default RegisterFormInput;
