import React, { useState, useContext, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  StyleSheet,
  StatusBar,
  AccessibilityInfo,
  useWindowDimensions,
  Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthContext } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { useGoogleAuth } from '../../utils/googleAuth';
import GoogleSignInButton from '../../components/GoogleSignInButton';
import BrandLogo from '../../components/common/BrandLogo';
import { getAppConfig } from '../../api/configApi';
import { fetchCsrfToken } from '../../api/client';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../../utils/egyptianPhone';
import { AUTH_PALETTE } from '../../components/auth/authTheme';
import RegisterRoleSelector from '../../components/auth/RegisterRoleSelector';
import RegisterMethodSwitch from '../../components/auth/RegisterMethodSwitch';
import RegisterFormInput from '../../components/auth/RegisterFormInput';

import { colors, createThemedStyles } from '../../theme/colors';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RegisterScreen = ({ navigation }) => {
  useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isCompact = windowWidth <= 375;
  const isRTL = i18n.language?.startsWith('ar');
  const { register } = useContext(AuthContext);

  const [signupMethod, setSignupMethod] = useState('email'); // 'email' | 'phone'
  const [phoneSignupEnabled, setPhoneSignupEnabled] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Buyer');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const scrollViewRef = useRef(null);
  const fieldPositionsRef = useRef({});
  const nameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const mountedRef = useRef(true);
  const redirectTimerRef = useRef(null);

  const { signIn: signInWithGoogle, isLoading: googleLoading } = useGoogleAuth({
    role,
    acceptedTermsAndPrivacy: acceptedTerms,
    marketingConsent,
  });

  // Entrance & Stagger Animations
  const [heroFadeAnim] = useState(() => new Animated.Value(0));
  const [heroSlideAnim] = useState(() => new Animated.Value(-14));
  const [cardFadeAnim] = useState(() => new Animated.Value(0));
  const [cardSlideAnim] = useState(() => new Animated.Value(32));
  const [badgeScaleAnim] = useState(() => new Animated.Value(0.85));
  const [staggerAnims] = useState(() => [
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]);
  const [successAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Reset success transition if user navigates back from Verify screen
  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', () => {
      setRegistrationSuccess(false);
      successAnim.setValue(0);
    });
    return unsubscribe;
  }, [navigation, successAnim]);

  // Track keyboard state for safe bottom spacing
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Bootstrap CSRF, feature flags, and reduced-motion-aware animations
  useEffect(() => {
    fetchCsrfToken().catch(() => {});
    getAppConfig()
      .then((res) => {
        if (!mountedRef.current) return;
        if (res?.data?.phoneSignupEnabled != null) {
          setPhoneSignupEnabled(Boolean(res.data.phoneSignupEnabled));
        }
        if (res?.data?.googleEnabled != null) {
          setGoogleEnabled(Boolean(res.data.googleEnabled));
        }
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setPhoneSignupEnabled(false);
        setGoogleEnabled(false);
      });

    let motionSub;
    const startEntranceAnimations = (isReduced) => {
      if (isReduced) {
        heroFadeAnim.setValue(1);
        heroSlideAnim.setValue(0);
        cardFadeAnim.setValue(1);
        cardSlideAnim.setValue(0);
        badgeScaleAnim.setValue(1);
        staggerAnims.forEach((anim) => anim.setValue(1));
        return;
      }

      Animated.parallel([
        Animated.timing(heroFadeAnim, {
          toValue: 1,
          duration: 360,
          useNativeDriver: true,
        }),
        Animated.timing(heroSlideAnim, {
          toValue: 0,
          duration: 360,
          useNativeDriver: true,
        }),
        Animated.timing(cardFadeAnim, {
          toValue: 1,
          duration: 340,
          useNativeDriver: true,
        }),
        Animated.spring(cardSlideAnim, {
          toValue: 0,
          friction: 8,
          tension: 62,
          useNativeDriver: true,
        }),
        Animated.spring(badgeScaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.stagger(
          50,
          staggerAnims.map((anim) =>
            Animated.timing(anim, {
              toValue: 1,
              duration: 280,
              useNativeDriver: true,
            })
          )
        ),
      ]).start();
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mountedRef.current) return;
        const reduced = Boolean(enabled);
        setReduceMotion(reduced);
        startEntranceAnimations(reduced);
      })
      .catch(() => {
        startEntranceAnimations(false);
      });

    motionSub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    return () => {
      motionSub?.remove?.();
    };
  }, [heroFadeAnim, heroSlideAnim, cardFadeAnim, cardSlideAnim, badgeScaleAnim, staggerAnims]);

  const scrollToField = useCallback(
    (fieldKey) => {
      const y = fieldPositionsRef.current[fieldKey];
      if (typeof y === 'number' && scrollViewRef.current) {
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({
            y: Math.max(0, y - 16),
            animated: !reduceMotion,
          });
        }, 90);
      }
    },
    [reduceMotion]
  );

  const handleFieldFocus = useCallback(
    (fieldKey) => {
      setFocusedField(fieldKey);
      scrollToField(fieldKey);
    },
    [scrollToField]
  );

  const clearFieldError = useCallback((fieldKey) => {
    setFormError(null);
    setFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  }, []);

  const handleMethodChange = useCallback((nextMethod) => {
    setSignupMethod(nextMethod);
    setFormError(null);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.email;
      delete next.phone;
      return next;
    });
  }, []);

  const handleGoogleRegister = async () => {
    if (loading || googleLoading || registrationSuccess) return;
    if (!acceptedTerms) {
      setFieldErrors((prev) => ({ ...prev, terms: t('auth.mustAgreeTerms') }));
      setFormError(t('auth.mustAgreeTerms'));
      return;
    }
    setFormError(null);
    await signInWithGoogle();
  };

  const validateForm = () => {
    const errors = {};
    const rawName = name.trim();
    const rawEmail = email.trim();
    const rawPhone = phone.trim();

    if (!rawName) {
      errors.name = t('auth.fullNameRequired');
    }

    if (signupMethod === 'email') {
      if (!rawEmail) {
        errors.email = t('auth.emailRequired');
      } else if (!EMAIL_PATTERN.test(rawEmail)) {
        errors.email = t('auth.invalidEmail');
      }
      if (rawPhone && !isValidEgyptianPhone(rawPhone)) {
        errors.phone = t('auth.invalidEgyptianPhone');
      }
    } else {
      if (!rawPhone) {
        errors.phone = t('auth.phoneRequired');
      } else if (!isValidEgyptianPhone(rawPhone)) {
        errors.phone = t('auth.invalidEgyptianPhone');
      }
    }

    if (!password) {
      errors.password = t('auth.passwordRequired');
    } else if (password.length < 6) {
      errors.password = t('auth.passwordMinLength');
    }

    if (!acceptedTerms) {
      errors.terms = t('auth.mustAgreeTerms');
    }

    return { errors, rawName, rawEmail, rawPhone };
  };

  const handleRegister = async () => {
    if (isSubmittingRef.current || loading || registrationSuccess) return;

    const { errors, rawName, rawEmail, rawPhone } = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstKey = Object.keys(errors)[0];
      setFormError(errors[firstKey]);
      if (firstKey !== 'terms') {
        scrollToField(firstKey);
      }
      return;
    }

    setFieldErrors({});
    setFormError(null);
    isSubmittingRef.current = true;
    setLoading(true);

    try {
      const payload = {
        name: rawName,
        password,
        role,
        acceptedTermsAndPrivacy: true,
        marketingConsent,
      };

      if (signupMethod === 'phone') {
        payload.phoneNumber = normalizeEgyptianPhone(rawPhone);
      } else {
        payload.email = rawEmail;
        if (rawPhone && isValidEgyptianPhone(rawPhone)) {
          payload.phoneNumber = normalizeEgyptianPhone(rawPhone);
        }
      }

      const res = await register(payload);

      const targetIdentifier =
        signupMethod === 'phone'
          ? normalizeEgyptianPhone(rawPhone)
          : rawEmail.toLowerCase();

      const verifyParams = {
        target: targetIdentifier,
        maskedTarget: res?.target || targetIdentifier,
        purpose: 'Verify',
        initialCountdown: 60,
      };

      // Success transition ONLY after actual backend confirmation
      setRegistrationSuccess(true);
      if (reduceMotion) {
        successAnim.setValue(1);
        navigation.navigate('Verify', verifyParams);
      } else {
        Animated.spring(successAnim, {
          toValue: 1,
          friction: 7,
          tension: 95,
          useNativeDriver: true,
        }).start();
        redirectTimerRef.current = setTimeout(() => {
          if (mountedRef.current) {
            navigation.navigate('Verify', verifyParams);
          }
        }, 420);
      }
    } catch (err) {
      // Surface the first concrete validation message (ASP.NET ProblemDetails) instead of generic title
      const data = err.response?.data;
      const firstValidationMsg = data?.errors
        ? Object.values(data.errors).flat().find(Boolean)
        : null;
      const errorMessage = data?.error || firstValidationMsg || data?.title || err.message || t('common.error');
      setFormError(errorMessage);
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
      isSubmittingRef.current = false;
    }
  };

  const getStaggerStyle = (index) => {
    const anim = staggerAnims[index];
    if (!anim) return undefined;
    return {
      opacity: anim,
      transform: [
        {
          translateY: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [12, 0],
          }),
        },
      ],
    };
  };

  const showPhoneInput = signupMethod === 'phone' || phoneSignupEnabled;
  const headerTopPadding = Math.max(insets.top, Platform.OS === 'android' ? 12 : 16) + 6;
  const scrollBottomPadding = Math.max(insets.bottom, 16) + (keyboardVisible ? 28 : 24);
  const horizontalCardMargin = isCompact ? 12 : 16;

  return (
    <View style={[styles.container, { direction: isRTL ? 'rtl' : 'ltr' }]}>
      <StatusBar barStyle="light-content" backgroundColor={AUTH_PALETTE.darkSlate} />

      {/* Compact Dark Branded Hero Header */}
      <LinearGradient
        colors={[AUTH_PALETTE.darkSlate, '#12221E', '#113932']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.headerArea, { paddingTop: headerTopPadding }]}
      >
        {/* Subtle Crimson & Gold Ambient Orbs */}
        <View pointerEvents="none" style={styles.decorGlowCrimson} />
        <View pointerEvents="none" style={styles.decorGlowGold} />

        {/* Subtle Shopping Decorative Accents (compact, non-intrusive) */}
        <View pointerEvents="none" style={[styles.decorChip, styles.decorChipStart]}>
          <Ionicons name="bag-handle-outline" size={20} color="rgba(214, 163, 58, 0.45)" />
        </View>
        <View pointerEvents="none" style={[styles.decorChip, styles.decorChipEnd]}>
          <Ionicons name="cart-outline" size={20} color="rgba(255, 255, 255, 0.35)" />
        </View>

        {/* Top Bar: Back Button + Egypt Shop Logo */}
        <View style={[styles.topNavRow, { direction: isRTL ? 'rtl' : 'ltr' }]}>
          <AnimatedPressable
            onPress={() => navigation.goBack()}
            scaleTo={reduceMotion ? 1 : 0.92}
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Ionicons
              name={isRTL ? 'arrow-forward' : 'arrow-back'}
              size={20}
              color={AUTH_PALETTE.heroText}
            />
          </AnimatedPressable>

          <View style={styles.brandCenterWrap}>
            <BrandLogo variant="dark" size="sm" showSubtitle={false} alignCenter={true} />
          </View>

          <View style={styles.topNavSpacer} />
        </View>

        {/* Hero Headline & Subtitle */}
        <Animated.View
          style={[
            styles.heroCopyWrap,
            {
              opacity: heroFadeAnim,
              transform: [{ translateY: heroSlideAnim }],
            },
          ]}
        >
          <Text
            style={[
              styles.heroTitle,
              isCompact && styles.heroTitleCompact,
              { writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {t('auth.registerTitle')}
          </Text>
          <View style={styles.heroGoldAccentBar} />
          <Text
            style={[
              styles.heroSubtitle,
              isCompact && styles.heroSubtitleCompact,
              { writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {t('auth.registerSubtitle')}
          </Text>
        </Animated.View>

        <View pointerEvents="none" style={styles.heroBottomBorder} />
      </LinearGradient>

      {/* Overlapping Form Container */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
        style={styles.formWrapper}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: horizontalCardMargin,
              paddingBottom: scrollBottomPadding,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.cardOuterWrap,
              {
                opacity: cardFadeAnim,
                transform: [{ translateY: cardSlideAnim }],
              },
            ]}
          >
            {/* Overlapping Crimson Emblem Badge */}
            <Animated.View
              style={[
                styles.floatingEmblemRing,
                { transform: [{ scale: badgeScaleAnim }] },
              ]}
            >
              <LinearGradient
                colors={
                  registrationSuccess
                    ? [AUTH_PALETTE.success, '#15803D']
                    : [AUTH_PALETTE.crimson, AUTH_PALETTE.deepCrimson]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.floatingEmblem}
              >
                <Ionicons
                  name={registrationSuccess ? 'checkmark' : 'person-add'}
                  size={23}
                  color={AUTH_PALETTE.white}
                />
              </LinearGradient>
            </Animated.View>

            {/* Premium White Registration Card */}
            <View style={[styles.formCard, isCompact && styles.formCardCompact]}>
              {/* Stagger Group 0: Buyer / Seller Selector */}
              <Animated.View style={getStaggerStyle(0)}>
                <RegisterRoleSelector
                  selectedRole={role}
                  onSelectRole={setRole}
                  isRTL={isRTL}
                  isCompact={isCompact}
                  reduceMotion={reduceMotion}
                  t={t}
                />
              </Animated.View>

              {/* Stagger Group 1: Email / Phone Segmented Control (Feature Flag Gated) */}
              {phoneSignupEnabled && (
                <Animated.View style={getStaggerStyle(1)}>
                  <RegisterMethodSwitch
                    signupMethod={signupMethod}
                    onSelectMethod={handleMethodChange}
                    isRTL={isRTL}
                    reduceMotion={reduceMotion}
                    t={t}
                  />
                </Animated.View>
              )}

              {/* Stagger Group 2: Identity Inputs (Name, Email, Egyptian Phone) */}
              <Animated.View style={getStaggerStyle(2)}>
                <RegisterFormInput
                  ref={nameInputRef}
                  label={t('auth.fullName')}
                  labelIcon="person-outline"
                  icon="person-outline"
                  placeholder={t('auth.fullNamePlaceholder')}
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    clearFieldError('name');
                  }}
                  isFocused={focusedField === 'name'}
                  onFocus={() => handleFieldFocus('name')}
                  onBlur={() => setFocusedField(null)}
                  error={fieldErrors.name}
                  isRTL={isRTL}
                  reduceMotion={reduceMotion}
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  onSubmitEditing={() => {
                    if (signupMethod === 'email') {
                      emailInputRef.current?.focus();
                    } else if (showPhoneInput) {
                      phoneInputRef.current?.focus();
                    } else {
                      passwordInputRef.current?.focus();
                    }
                  }}
                  onLayoutContainer={(y) => {
                    fieldPositionsRef.current.name = y;
                  }}
                  t={t}
                />

                {signupMethod === 'email' && (
                  <RegisterFormInput
                    ref={emailInputRef}
                    label={t('auth.email')}
                    labelIcon="mail-outline"
                    icon="mail-outline"
                    placeholder={t('auth.emailPlaceholder')}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      clearFieldError('email');
                    }}
                    isFocused={focusedField === 'email'}
                    onFocus={() => handleFieldFocus('email')}
                    onBlur={() => setFocusedField(null)}
                    error={fieldErrors.email}
                    isRTL={isRTL}
                    reduceMotion={reduceMotion}
                    forceLtrText={Boolean(email)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    onSubmitEditing={() => {
                      if (showPhoneInput) {
                        phoneInputRef.current?.focus();
                      } else {
                        passwordInputRef.current?.focus();
                      }
                    }}
                    onLayoutContainer={(y) => {
                      fieldPositionsRef.current.email = y;
                    }}
                    t={t}
                  />
                )}

                {showPhoneInput && (
                  <RegisterFormInput
                    ref={phoneInputRef}
                    label={signupMethod === 'phone' ? t('auth.phone') : t('auth.phoneOptional')}
                    labelIcon="call-outline"
                    icon="call-outline"
                    placeholder={t('auth.egyptianPhonePlaceholder')}
                    value={phone}
                    onChangeText={(text) => {
                      setPhone(text);
                      clearFieldError('phone');
                    }}
                    isFocused={focusedField === 'phone'}
                    onFocus={() => handleFieldFocus('phone')}
                    onBlur={() => setFocusedField(null)}
                    error={fieldErrors.phone}
                    isRTL={isRTL}
                    reduceMotion={reduceMotion}
                    isPhone={true}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                    onLayoutContainer={(y) => {
                      fieldPositionsRef.current.phone = y;
                    }}
                    t={t}
                  />
                )}
              </Animated.View>

              {/* Stagger Group 3: Password + PDPL Consent Card */}
              <Animated.View style={getStaggerStyle(3)}>
                <RegisterFormInput
                  ref={passwordInputRef}
                  label={t('auth.password')}
                  labelIcon="lock-closed-outline"
                  icon="lock-closed-outline"
                  placeholder={t('auth.passwordPlaceholder')}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    clearFieldError('password');
                  }}
                  isFocused={focusedField === 'password'}
                  onFocus={() => handleFieldFocus('password')}
                  onBlur={() => setFocusedField(null)}
                  error={fieldErrors.password}
                  isRTL={isRTL}
                  reduceMotion={reduceMotion}
                  isPassword={true}
                  showPassword={showPassword}
                  onTogglePassword={() => setShowPassword((prev) => !prev)}
                  showStrengthMeter={true}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                  onLayoutContainer={(y) => {
                    fieldPositionsRef.current.password = y;
                  }}
                  t={t}
                />

                {/* Consent Card (Terms & Privacy + Optional Marketing) */}
                <View
                  style={[
                    styles.consentCard,
                    fieldErrors.terms && styles.consentCardError,
                  ]}
                >
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[styles.checkboxRow, { direction: isRTL ? 'rtl' : 'ltr' }]}
                    onPress={() => {
                      setAcceptedTerms((prev) => !prev);
                      clearFieldError('terms');
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: acceptedTerms }}
                    accessibilityLabel={t('auth.termsCheckbox')}
                  >
                    <View style={[styles.checkboxBox, acceptedTerms && styles.checkboxBoxChecked]}>
                      {acceptedTerms ? (
                        <Ionicons name="checkmark" size={14} color={AUTH_PALETTE.white} />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.checkboxLabel,
                        {
                          textAlign: isRTL ? 'right' : 'left',
                          writingDirection: isRTL ? 'rtl' : 'ltr',
                        },
                      ]}
                    >
                      {t('auth.termsCheckbox')}{' '}
                      <Text style={styles.requiredAsterisk}>*</Text>
                    </Text>
                  </TouchableOpacity>

                  {fieldErrors.terms ? (
                    <View
                      style={[styles.termsErrorRow, { direction: isRTL ? 'rtl' : 'ltr' }]}
                      accessibilityLiveRegion="polite"
                    >
                      <Ionicons
                        name="alert-circle"
                        size={14}
                        color={AUTH_PALETTE.crimson}
                        style={styles.termsErrorIcon}
                      />
                      <Text
                        style={[
                          styles.termsErrorText,
                          { textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {fieldErrors.terms}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.consentDivider} />

                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[styles.checkboxRow, { direction: isRTL ? 'rtl' : 'ltr' }]}
                    onPress={() => setMarketingConsent((prev) => !prev)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: marketingConsent }}
                    accessibilityLabel={t('auth.marketingCheckbox')}
                  >
                    <View style={[styles.checkboxBox, marketingConsent && styles.checkboxBoxChecked]}>
                      {marketingConsent ? (
                        <Ionicons name="checkmark" size={14} color={AUTH_PALETTE.white} />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.checkboxLabelMuted,
                        {
                          textAlign: isRTL ? 'right' : 'left',
                          writingDirection: isRTL ? 'rtl' : 'ltr',
                        },
                      ]}
                    >
                      {t('auth.marketingCheckbox')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>

              {/* Stagger Group 4: Inline Feedback, Gradient CTA, Social & Links */}
              <Animated.View style={getStaggerStyle(4)}>
                {formError && !registrationSuccess ? (
                  <View
                    style={[styles.errorBanner, { direction: isRTL ? 'rtl' : 'ltr' }]}
                    accessibilityLiveRegion="polite"
                    accessibilityRole="alert"
                  >
                    <Ionicons
                      name="alert-circle"
                      size={18}
                      color={AUTH_PALETTE.crimson}
                      style={styles.bannerIcon}
                    />
                    <Text
                      style={[
                        styles.errorBannerText,
                        {
                          textAlign: isRTL ? 'right' : 'left',
                          writingDirection: isRTL ? 'rtl' : 'ltr',
                        },
                      ]}
                    >
                      {formError}
                    </Text>
                  </View>
                ) : null}

                {registrationSuccess ? (
                  <Animated.View
                    style={[
                      styles.successBanner,
                      { direction: isRTL ? 'rtl' : 'ltr' },
                      {
                        opacity: successAnim,
                        transform: [
                          {
                            scale: successAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.95, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                    accessibilityLiveRegion="polite"
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={AUTH_PALETTE.success}
                      style={styles.bannerIcon}
                    />
                    <Text
                      style={[
                        styles.successBannerText,
                        {
                          textAlign: isRTL ? 'right' : 'left',
                          writingDirection: isRTL ? 'rtl' : 'ltr',
                        },
                      ]}
                    >
                      {t('auth.registrationSuccessRedirect')}
                    </Text>
                  </Animated.View>
                ) : null}

                {/* Primary Full-Width Crimson Gradient CTA */}
                <AnimatedPressable
                  onPress={handleRegister}
                  disabled={loading || registrationSuccess}
                  scaleTo={reduceMotion ? 1 : 0.97}
                  style={[
                    styles.primaryButtonOuter,
                    (loading || registrationSuccess) && styles.primaryButtonDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: loading || registrationSuccess, busy: loading }}
                  accessibilityLabel={t('auth.register')}
                >
                  <LinearGradient
                    colors={
                      registrationSuccess
                        ? [AUTH_PALETTE.success, '#15803D']
                        : [AUTH_PALETTE.crimson, AUTH_PALETTE.deepCrimson]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.primaryButtonGradient}
                  >
                    <View pointerEvents="none" style={styles.ctaTopSheen} />
                    {loading ? (
                      <View style={styles.ctaContentRow}>
                        <ActivityIndicator color={AUTH_PALETTE.white} size="small" />
                        <Text style={[styles.primaryButtonText, styles.ctaTextWithSpinner]}>
                          {t('auth.creatingAccount')}
                        </Text>
                      </View>
                    ) : registrationSuccess ? (
                      <View style={styles.ctaContentRow}>
                        <Ionicons name="checkmark-circle" size={20} color={AUTH_PALETTE.white} />
                        <Text style={[styles.primaryButtonText, styles.ctaTextWithSpinner]}>
                          {t('common.success')}
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.ctaContentRow, { direction: isRTL ? 'rtl' : 'ltr' }]}>
                        <Text style={styles.primaryButtonText}>{t('auth.register')}</Text>
                        <View style={styles.ctaArrowCircle}>
                          <Ionicons
                            name={isRTL ? 'arrow-back' : 'arrow-forward'}
                            size={16}
                            color={AUTH_PALETTE.crimson}
                          />
                        </View>
                      </View>
                    )}
                  </LinearGradient>
                </AnimatedPressable>

                {/* Google Sign-Up Option (Feature Flag Gated) */}
                {googleEnabled && (
                  <>
                    <View style={styles.divider}>
                      <View style={styles.dividerLine} />
                      <Text style={styles.dividerText}>{t('auth.orContinueWith')}</Text>
                      <View style={styles.dividerLine} />
                    </View>

                    <GoogleSignInButton
                      onPress={handleGoogleRegister}
                      loading={googleLoading}
                      disabled={loading || registrationSuccess}
                      style={styles.googleButton}
                    />
                  </>
                )}

                {/* Security / Data Protection Notice */}
                <View style={[styles.trustFooterRow, { direction: isRTL ? 'rtl' : 'ltr' }]}>
                  <View style={styles.trustLine} />
                  <View style={styles.trustBadge}>
                    <Ionicons
                      name="lock-closed"
                      size={12}
                      color={AUTH_PALETTE.textPrimary}
                      style={styles.trustLockIcon}
                    />
                    <Text style={styles.trustText}>{t('auth.dataSafeNotice')}</Text>
                  </View>
                  <View style={styles.trustLine} />
                </View>

                {/* Terms & Privacy Browser Link */}
                <TouchableOpacity
                  style={styles.termsLinkBtn}
                  accessibilityRole="link"
                  accessibilityLabel={t('auth.agreeTerms')}
                  onPress={() => {
                    const url =
                      Constants.expoConfig?.extra?.privacyPolicyUrl ||
                      'https://egyptianmarketplace.eg/privacy';
                    WebBrowser.openBrowserAsync(url).catch((err) => console.warn(err));
                  }}
                >
                  <Text style={styles.termsText}>{t('auth.agreeTerms')}</Text>
                </TouchableOpacity>

                {/* Sign In Switch */}
                <View style={[styles.bottomLink, { direction: isRTL ? 'rtl' : 'ltr' }]}>
                  <Text style={styles.bottomLinkText}>{t('auth.alreadyHaveAccount')} </Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('Login')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t('auth.login')}
                  >
                    <Text style={styles.bottomLinkAction}>{t('auth.login')}</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = createThemedStyles(() => ({
  container: {
    flex: 1,
    backgroundColor: AUTH_PALETTE.warmOffWhite,
  },
  headerArea: {
    paddingBottom: 38,
    paddingHorizontal: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  decorGlowCrimson: {
    position: 'absolute',
    top: -45,
    end: -35,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(200, 16, 46, 0.26)',
  },
  decorGlowGold: {
    position: 'absolute',
    bottom: -35,
    start: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(214, 163, 58, 0.14)',
  },
  decorChip: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(214, 163, 58, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  decorChipStart: {
    bottom: 24,
    start: 18,
    transform: [{ rotate: '-10deg' }],
  },
  decorChipEnd: {
    bottom: 30,
    end: 18,
    transform: [{ rotate: '12deg' }],
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    zIndex: 4,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(214, 163, 58, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCenterWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  topNavSpacer: {
    width: 42,
    height: 42,
  },
  heroCopyWrap: {
    alignItems: 'center',
    paddingHorizontal: 12,
    zIndex: 3,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: AUTH_PALETTE.heroText,
    textAlign: 'center',
  },
  heroTitleCompact: {
    fontSize: 19,
  },
  heroGoldAccentBar: {
    width: 44,
    height: 3,
    borderRadius: 2,
    backgroundColor: AUTH_PALETTE.gold,
    marginVertical: 7,
  },
  heroSubtitle: {
    fontSize: 12.5,
    color: AUTH_PALETTE.softNeutral,
    textAlign: 'center',
    lineHeight: 18,
    fontWeight: '500',
  },
  heroSubtitleCompact: {
    fontSize: 12,
    lineHeight: 17,
  },
  heroBottomBorder: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    height: 1,
    backgroundColor: 'rgba(214, 163, 58, 0.25)',
  },
  formWrapper: {
    flex: 1,
    marginTop: -22,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 2,
  },
  cardOuterWrap: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  floatingEmblemRing: {
    alignSelf: 'center',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: AUTH_PALETTE.cardBg,
    padding: 3.5,
    marginBottom: -27,
    zIndex: 10,
    shadowColor: AUTH_PALETTE.deepCrimson,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingEmblem: {
    flex: 1,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCard: {
    backgroundColor: AUTH_PALETTE.cardBg,
    borderRadius: 26,
    paddingTop: 36,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softNeutral,
    shadowColor: AUTH_PALETTE.darkSlate,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 5,
  },
  formCardCompact: {
    paddingHorizontal: 15,
    borderRadius: 22,
  },
  consentCard: {
    backgroundColor: AUTH_PALETTE.inputBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softNeutral,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 2,
    marginBottom: 14,
  },
  consentCardError: {
    borderColor: AUTH_PALETTE.crimson,
    backgroundColor: AUTH_PALETTE.crimsonSoft,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 32,
    paddingVertical: 3,
  },
  checkboxBox: {
    width: 21,
    height: 21,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: AUTH_PALETTE.border,
    backgroundColor: AUTH_PALETTE.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: 9,
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxBoxChecked: {
    backgroundColor: AUTH_PALETTE.crimson,
    borderColor: AUTH_PALETTE.crimson,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: AUTH_PALETTE.textPrimary,
  },
  checkboxLabelMuted: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16.5,
    color: AUTH_PALETTE.textMuted,
  },
  requiredAsterisk: {
    color: AUTH_PALETTE.crimson,
    fontWeight: '800',
  },
  consentDivider: {
    height: 1,
    backgroundColor: AUTH_PALETTE.softNeutral,
    marginVertical: 8,
  },
  termsErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 2,
  },
  termsErrorIcon: {
    marginEnd: 5,
    flexShrink: 0,
  },
  termsErrorText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: AUTH_PALETTE.deepCrimson,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AUTH_PALETTE.crimsonSoft,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.crimsonBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AUTH_PALETTE.successSoft,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.successBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  bannerIcon: {
    marginEnd: 8,
    flexShrink: 0,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: AUTH_PALETTE.deepCrimson,
    lineHeight: 17,
  },
  successBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#15803D',
    lineHeight: 17,
  },
  primaryButtonOuter: {
    borderRadius: 16,
    overflow: 'hidden',
    borderBottomWidth: 3,
    borderBottomColor: AUTH_PALETTE.crimsonDarkLip,
    shadowColor: AUTH_PALETTE.crimson,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 5,
  },
  primaryButtonDisabled: {
    opacity: 0.72,
    elevation: 1,
    shadowOpacity: 0.1,
  },
  primaryButtonGradient: {
    minHeight: 52,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  ctaTopSheen: {
    position: 'absolute',
    top: 0,
    start: 16,
    end: 16,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
  },
  ctaContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: AUTH_PALETTE.white,
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  ctaTextWithSpinner: {
    marginStart: 8,
  },
  ctaArrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: AUTH_PALETTE.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: 10,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: AUTH_PALETTE.softNeutral,
  },
  dividerText: {
    marginHorizontal: 10,
    fontSize: 11.5,
    color: AUTH_PALETTE.textMuted,
    fontWeight: '700',
  },
  googleButton: {
    borderColor: AUTH_PALETTE.softNeutral,
    backgroundColor: AUTH_PALETTE.warmOffWhite,
    marginBottom: 4,
  },
  trustFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 8,
  },
  trustLine: {
    flex: 1,
    height: 1,
    backgroundColor: AUTH_PALETTE.softNeutral,
  },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustLockIcon: {
    marginEnd: 5,
  },
  trustText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: AUTH_PALETTE.textMuted,
  },
  termsLinkBtn: {
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  termsText: {
    fontSize: 11,
    color: AUTH_PALETTE.textMuted,
    textAlign: 'center',
    lineHeight: 16,
    textDecorationLine: 'underline',
  },
  bottomLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    minHeight: 36,
  },
  bottomLinkText: {
    fontSize: 13,
    color: AUTH_PALETTE.textMuted,
    fontWeight: '600',
  },
  bottomLinkAction: {
    fontSize: 13.5,
    fontWeight: '900',
    color: AUTH_PALETTE.crimson,
  },
}));

export default RegisterScreen;
