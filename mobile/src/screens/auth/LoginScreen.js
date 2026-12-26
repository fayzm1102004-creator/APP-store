import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  StatusBar,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthContext } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { colors, createThemedStyles } from '../../theme/colors';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { useGoogleAuth } from '../../utils/googleAuth';
import OtpInput from '../../components/OtpInput';
import { getAppConfig } from '../../api/configApi';
import { fetchCsrfToken } from '../../api/client';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../../utils/egyptianPhone';

const LoginScreen = ({ navigation }) => {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const { login, completeTwoFactorLogin } = useContext(AuthContext);
  const { signIn: signInWithGoogle, isLoading: googleLoading } = useGoogleAuth({
    role: 'Buyer',
    acceptedTermsAndPrivacy: true,
  });

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  // Two-Factor Authentication state
  const [twoFactorToken, setTwoFactorToken] = useState(null);
  const [twoFactorSecret, setTwoFactorSecret] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');

  // Subtle entrance animation
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(18));

  useEffect(() => {
    fetchCsrfToken().catch(() => {});
    getAppConfig()
      .then((res) => {
        if (res?.data?.googleEnabled != null) {
          setGoogleEnabled(Boolean(res.data.googleEnabled));
        }
      })
      .catch(() => {
        setGoogleEnabled(false);
      });

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 420,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const isSubmittingRef = useRef(false);

  const handleLogin = async () => {
    if (isSubmittingRef.current || loading) {
      return;
    }

    const rawIdentifier = identifier.trim();
    if (!rawIdentifier || !password) {
      Alert.alert(t('common.error'), t('common.fillAllFields'));
      return;
    }

    let cleanIdentifier = rawIdentifier;
    if (isValidEgyptianPhone(rawIdentifier)) {
      cleanIdentifier = normalizeEgyptianPhone(rawIdentifier);
    }

    isSubmittingRef.current = true;
    setLoading(true);
    try {
      const res = await login(cleanIdentifier, password);
      if (res?.requiresTwoFactor) {
        setTwoFactorToken(res.twoFactorToken);
        setTwoFactorSecret(res.manualEntryKey || null);
        setTwoFactorCode('');
        return;
      }
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.code === 'NOT_VERIFIED') {
        const unmaskedTarget = cleanIdentifier.includes('@')
          ? cleanIdentifier.toLowerCase()
          : cleanIdentifier;
        navigation.navigate('Verify', {
          target: unmaskedTarget,
          maskedTarget: err.response.data.target || unmaskedTarget,
          purpose: 'Verify',
          initialCountdown: 0,
        });
        return;
      }
      Alert.alert(t('common.error'), err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
      setTimeout(() => {
        isSubmittingRef.current = false;
      }, 500);
    }
  };

  const handleVerifyTwoFactor = async (codeOverride) => {
    let code;
    if (useRecoveryCode) {
      code = recoveryCode.trim();
      if (!code || code.length < 6) {
        Alert.alert(t('common.error'), t('auth.twoFactorInvalidRecovery'));
        return;
      }
    } else {
      code = (codeOverride || twoFactorCode).trim();
      if (!code || code.length < 6) {
        Alert.alert(t('common.error'), t('auth.twoFactorInvalidCode'));
        return;
      }
    }

    setTwoFactorLoading(true);
    try {
      await completeTwoFactorLogin(twoFactorToken, code, twoFactorSecret);
    } catch (err) {
      const isExpired =
        err.response?.status === 401 ||
        err.response?.data?.error?.includes('expired') ||
        err.response?.data?.message?.includes('expired');
      if (isExpired) {
        setTwoFactorToken(null);
        setTwoFactorSecret(null);
        setTwoFactorCode('');
        setRecoveryCode('');
        setUseRecoveryCode(false);
        Alert.alert(t('common.error'), t('auth.twoFactorExpired'));
        return;
      }
      Alert.alert(
        t('common.error'),
        err.response?.data?.error || err.response?.data?.message || t('auth.twoFactorFailed')
      );
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const handleBrowseAsGuest = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('BuyerRoot');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Bar (Back + Browse as Guest) ─── */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('common.back', 'رجوع')}
          onPress={handleBrowseAsGuest}
          style={styles.backCircleBtn}
          activeOpacity={0.8}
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
          onPress={handleBrowseAsGuest}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.7}
        >
          <Text style={styles.guestLinkText}>{t('auth.browseAsGuest', 'تصفح كزائر')}</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardWrap}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 12 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            {/* ─── 1. Centered App Icon Mark & Welcome Title ─── */}
            <View style={styles.brandHero}>
              <View style={styles.brandIconTile}>
                <MaterialCommunityIcons name="shopping" size={34} color="#FFFFFF" />
                <View style={styles.brandAccentDot} />
              </View>

              <Text style={styles.heroTitle}>{t('auth.loginTitle', 'أهلاً بعودتك')}</Text>
              <Text style={styles.heroSubtitle}>
                {t('auth.loginSubtitle', 'سجّل دخولك لمتابعة طلباتك ومفضلتك')}
              </Text>
            </View>

            {/* ─── 2. Segmented Switcher (Login | Register) ─── */}
            {!twoFactorToken && (
              <View
                style={[styles.segmentTrack, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              >
                <View style={[styles.segmentBtn, styles.segmentBtnActive]}>
                  <Text style={styles.segmentTextActive}>{t('auth.login', 'تسجيل الدخول')}</Text>
                </View>

                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('Register')}
                  style={styles.segmentBtn}
                >
                  <Text style={styles.segmentTextInactive}>
                    {t('nav.register', 'إنشاء حساب')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* ─── 3. Main White Form Card ─── */}
            <View style={styles.formCard}>
              {twoFactorToken ? (
                /* Two-Factor Authentication Step */
                <View>
                  <View style={{ alignItems: 'center', marginBottom: 14 }}>
                    <View style={styles.twoFactorIconBox}>
                      <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
                    </View>
                    <Text style={styles.twoFactorTitle}>{t('auth.twoFactorTitle')}</Text>
                    <Text style={styles.twoFactorSub}>
                      {useRecoveryCode
                        ? t('auth.twoFactorRecoveryPrompt')
                        : t('auth.twoFactorPrompt')}
                    </Text>
                  </View>

                  {twoFactorSecret ? (
                    <View style={styles.twoFactorSetupBox}>
                      <Text style={styles.twoFactorSetupLabel}>
                        {t('auth.twoFactorSetupPrompt')}
                      </Text>
                      <Text style={styles.twoFactorSetupKey} selectable={true}>
                        {twoFactorSecret}
                      </Text>
                    </View>
                  ) : null}

                  {useRecoveryCode ? (
                    <View style={{ marginVertical: 12 }}>
                      <TextInput
                        style={[styles.inputBox, styles.recoveryInput]}
                        value={recoveryCode}
                        onChangeText={(text) => setRecoveryCode(text.toUpperCase())}
                        placeholder={t('auth.twoFactorRecoveryPlaceholder')}
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        editable={!twoFactorLoading}
                        maxLength={19}
                      />
                    </View>
                  ) : (
                    <View style={{ marginVertical: 12, alignItems: 'center' }}>
                      <OtpInput
                        length={6}
                        value={twoFactorCode}
                        onChange={setTwoFactorCode}
                        onComplete={(code) => handleVerifyTwoFactor(code)}
                        disabled={twoFactorLoading}
                      />
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => {
                      setUseRecoveryCode((prev) => !prev);
                      setTwoFactorCode('');
                      setRecoveryCode('');
                    }}
                    style={{ marginBottom: 16, alignItems: 'center' }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.forgotLinkText}>
                      {useRecoveryCode ? t('auth.twoFactorUseOtp') : t('auth.twoFactorUseRecovery')}
                    </Text>
                  </TouchableOpacity>

                  <AnimatedPressable
                    onPress={() => handleVerifyTwoFactor()}
                    disabled={
                      twoFactorLoading ||
                      (useRecoveryCode
                        ? recoveryCode.trim().length < 6
                        : twoFactorCode.trim().length < 6)
                    }
                    scaleTo={0.97}
                    style={[
                      styles.primaryPillBtn,
                      (twoFactorLoading ||
                        (useRecoveryCode
                          ? recoveryCode.trim().length < 6
                          : twoFactorCode.trim().length < 6)) &&
                        styles.disabledBtn,
                    ]}
                    accessibilityRole="button"
                  >
                    {twoFactorLoading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.primaryPillText}>{t('auth.confirm2FA')}</Text>
                    )}
                  </AnimatedPressable>

                  <TouchableOpacity
                    onPress={() => {
                      setTwoFactorToken(null);
                      setTwoFactorSecret(null);
                      setTwoFactorCode('');
                      setRecoveryCode('');
                      setUseRecoveryCode(false);
                    }}
                    style={styles.backToLoginBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.backToLoginText}>{t('auth.backToLogin')}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                /* Standard Login Form */
                <>
                  {/* Email or Phone */}
                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {t('auth.emailOrPhone')}
                    </Text>
                    <View
                      style={[
                        styles.inputContainer,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        focusedField === 'identifier' && styles.inputFocused,
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="email-outline"
                        size={19}
                        color={focusedField === 'identifier' ? colors.primary : colors.textSecondary}
                      />
                      <TextInput
                        style={[styles.textInput, { textAlign: isRTL ? 'right' : 'left' }]}
                        placeholder={t('auth.emailPlaceholder', 'name@example.com')}
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        value={identifier}
                        onChangeText={setIdentifier}
                        onFocus={() => setFocusedField('identifier')}
                        onBlur={() => setFocusedField(null)}
                        accessibilityLabel={t('auth.emailOrPhone')}
                      />
                    </View>
                  </View>

                  {/* Password */}
                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {t('auth.password')}
                    </Text>
                    <View
                      style={[
                        styles.inputContainer,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        focusedField === 'password' && styles.inputFocused,
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="lock-outline"
                        size={19}
                        color={focusedField === 'password' ? colors.primary : colors.textSecondary}
                      />
                      <TextInput
                        style={[styles.textInput, { textAlign: isRTL ? 'right' : 'left' }]}
                        placeholder="••••••••••••"
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry={!showPassword}
                        value={password}
                        onChangeText={setPassword}
                        onFocus={() => setFocusedField('password')}
                        onBlur={() => setFocusedField(null)}
                        accessibilityLabel={t('auth.password')}
                      />
                      <TouchableOpacity
                        onPress={() => setShowPassword((prev) => !prev)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        accessibilityRole="button"
                      >
                        <MaterialCommunityIcons
                          name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                          size={19}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>

                    {/* Forgot Password Link */}
                    <TouchableOpacity
                      onPress={() =>
                        navigation.navigate('ForgotPassword', {
                          initialIdentifier: identifier.trim(),
                        })
                      }
                      style={[
                        styles.forgotWrap,
                        { alignSelf: isRTL ? 'flex-start' : 'flex-end' },
                      ]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.forgotLinkText}>{t('auth.forgotPassword')}</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Primary Dark Green Login Pill */}
                  <AnimatedPressable
                    onPress={handleLogin}
                    disabled={loading}
                    scaleTo={0.97}
                    style={[styles.primaryPillBtn, loading && styles.disabledBtn]}
                    accessibilityRole="button"
                    accessibilityLabel={t('auth.login')}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.primaryPillText}>{t('auth.login', 'تسجيل الدخول')}</Text>
                    )}
                  </AnimatedPressable>
                </>
              )}
            </View>

            {/* ─── 4. Social Auth Divider & Google Button (when enabled) ─── */}
            {!twoFactorToken && googleEnabled && (
              <View style={styles.socialSection}>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>{t('auth.orContinueWith')}</Text>
                  <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  disabled={googleLoading}
                  onPress={signInWithGoogle}
                  activeOpacity={0.85}
                  style={styles.socialPillBtn}
                >
                  {googleLoading ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      <MaterialCommunityIcons name="google" size={20} color="#EA4335" />
                      <Text style={styles.socialPillText}>Google</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* ─── 5. Bottom Register Prompt ─── */}
            {!twoFactorToken && (
              <View
                style={[styles.bottomPromptRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              >
                <Text style={styles.bottomPromptText}>
                  {t('auth.newToEgyShop', 'جديد في إيجي شوب؟')}
                </Text>
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Register')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.bottomPromptLink}>{t('nav.register', 'إنشاء حساب')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = createThemedStyles((c, isDark) => ({
  container: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  backCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.05,
        shadowRadius: 5,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  guestLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  keyboardWrap: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 22,
  },
  brandIconTile: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#113932',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#113932',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  brandAccentDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: c.accent,
    top: 22,
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: c.textSecondary,
    textAlign: 'center',
  },
  segmentTrack: {
    backgroundColor: isDark ? c.cardBg : c.primarySoft,
    borderWidth: isDark ? 1 : 0,
    borderColor: c.border,
    borderRadius: 999,
    padding: 4,
    marginBottom: 18,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: isDark ? c.softSurface : c.cardBg,
    borderWidth: isDark ? 1 : 0,
    borderColor: c.subtleBorder,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.25 : 0.06,
        shadowRadius: 5,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  segmentTextActive: {
    fontSize: 13.5,
    fontWeight: '800',
    color: isDark ? c.primary : c.textPrimary,
  },
  segmentTextInactive: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  formCard: {
    backgroundColor: c.cardBg,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: c.border,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isDark ? 0.25 : 0.06,
        shadowRadius: 12,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: c.textPrimary,
    marginBottom: 7,
  },
  inputContainer: {
    alignItems: 'center',
    backgroundColor: isDark ? c.inputBg : c.screenBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.border,
    height: 48,
    paddingHorizontal: 14,
    gap: 10,
  },
  inputFocused: {
    borderColor: c.primary,
    borderWidth: 1.5,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: c.textPrimary,
  },
  forgotWrap: {
    marginTop: 8,
  },
  forgotLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
  primaryPillBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  primaryPillText: {
    color: '#F6F4EF',
    fontSize: 15,
    fontWeight: '800',
  },
  socialSection: {
    marginTop: 22,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: c.border,
  },
  dividerText: {
    fontSize: 12.5,
    color: c.textMuted,
    fontWeight: '600',
  },
  socialPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 48,
    borderRadius: 999,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  socialPillText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  bottomPromptRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 22,
  },
  bottomPromptText: {
    fontSize: 13.5,
    color: c.textSecondary,
    fontWeight: '600',
  },
  bottomPromptLink: {
    fontSize: 13.5,
    fontWeight: '800',
    color: c.accentText,
  },
  // 2FA Styles
  twoFactorIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  twoFactorTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 4,
  },
  twoFactorSub: {
    fontSize: 13,
    color: c.textSecondary,
    textAlign: 'center',
  },
  twoFactorSetupBox: {
    backgroundColor: c.screenBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: c.border,
  },
  twoFactorSetupLabel: {
    fontSize: 12,
    color: c.textSecondary,
    marginBottom: 4,
  },
  twoFactorSetupKey: {
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  inputBox: {
    backgroundColor: c.screenBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.border,
    height: 48,
    paddingHorizontal: 14,
    color: c.textPrimary,
  },
  recoveryInput: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  backToLoginBtn: {
    marginTop: 16,
    alignItems: 'center',
  },
  backToLoginText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.primary,
  },
}));

export default LoginScreen;
