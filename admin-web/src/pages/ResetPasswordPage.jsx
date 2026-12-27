import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Lock,
  Eye,
  EyeOff,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Check,
} from 'lucide-react';
import OtpInput from '../components/OtpInput';
import {
  resetPassword as resetPasswordApi,
  forgotPassword as forgotPasswordApi,
} from '../api/authApi';
import Auth3DStage from '../components/auth/Auth3DStage';

const RESEND_COOLDOWN_SECONDS = 60;

export default function ResetPasswordPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const navigate = useNavigate();
  const location = useLocation();

  const identifier = location.state?.identifier || '';
  const maskedTarget = location.state?.maskedTarget || identifier || '';

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_COOLDOWN_SECONDS);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const strength = useMemo(() => {
    const hasLength = newPassword.length >= 8;
    const hasNumAndUpper = /[0-9]/.test(newPassword) && /[A-Z]/.test(newPassword);
    const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
    const score =
      (newPassword.length >= 6 ? 1 : 0) +
      (hasLength ? 1 : 0) +
      (hasNumAndUpper ? 1 : 0) +
      (hasSpecial ? 1 : 0);
    return { hasLength, hasNumAndUpper, hasSpecial, score };
  }, [newPassword]);

  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  const handleResend = async () => {
    if (countdown > 0 || resending || !identifier) return;

    setResending(true);
    setError(null);
    try {
      await forgotPasswordApi({ identifier });
      setCountdown(RESEND_COOLDOWN_SECONDS);
      setSuccess(t('auth.codeResent'));
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        t('common.error');
      setError(msg);
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);

    const trimmedCode = code.trim();
    if (trimmedCode.length !== 6) {
      setError(t('auth.invalidCodeLength'));
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setError(t('auth.passwordMinLength'));
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t('auth.passwordsDoNotMatch'));
      return;
    }

    if (isSubmittingRef.current || loading) return;
    isSubmittingRef.current = true;
    setLoading(true);

    try {
      await resetPasswordApi({
        identifier: (identifier || '').trim().toLowerCase(),
        code: trimmedCode,
        newPassword,
      });

      setSuccess(t('auth.passwordResetSuccess'));
      setTimeout(() => {
        navigate('/login', {
          state: { resetSuccess: true, email: identifier },
          replace: true,
        });
      }, 2000);
    } catch (err) {
      console.error('Password reset failed', err);
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        t('common.error');
      setError(msg);
    } finally {
      setLoading(false);
      setTimeout(() => {
        isSubmittingRef.current = false;
      }, 1000);
    }
  };

  return (
    <Auth3DStage maxWidthClass="max-w-5xl">
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-6 sm:p-8 shadow-sm max-w-md w-full mx-auto space-y-5">
        {/* Soft-Sage Lock Emblem */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? 'تعيين كلمة مرور جديدة' : t('auth.resetPasswordTitle')}
          </h1>
          <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] max-w-xs mx-auto leading-relaxed">
            {isRTL
              ? 'اختر كلمة مرور قوية لحماية حسابك على ايجي شوب'
              : t('auth.resetSubtitle', {
                  target: maskedTarget ? `\u2066${maskedTarget}\u2069` : '',
                })}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] rounded-2xl p-3 text-xs flex items-center gap-2 font-bold"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-[#DCE7E3] dark:bg-[#1B2D29] border border-[#113932]/20 dark:border-[#2A332F] text-[#113932] dark:text-[#48A996] rounded-2xl p-3 text-xs flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleResetPassword} className="space-y-4">
          {/* OTP Verification Code */}
          <div>
            <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] text-center mb-1">
              {t('auth.enterVerificationCode')}
            </label>
            <OtpInput
              length={6}
              value={code}
              onChange={setCode}
              disabled={loading}
              autoFocus
            />
            <div className="text-center text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
              {countdown > 0 ? (
                <span>
                  {isRTL ? 'إعادة الإرسال خلال ' : 'Resend in '}
                  <span className="font-mono font-extrabold text-[#D95D39] dark:text-[#E56B47]">
                    00:{String(countdown).padStart(2, '0')}
                  </span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResend}
                  className="inline-flex items-center gap-1 font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                >
                  <RotateCcw className={`w-3 h-3 ${resending ? 'animate-spin' : ''}`} />
                  <span>{t('auth.resendCode')}</span>
                </button>
              )}
            </div>
          </div>

          {/* New Password + 4-Bar Strength Meter */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF]">
              {isRTL ? 'كلمة المرور الجديدة' : t('auth.newPassword')}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('auth.newPasswordPlaceholder')}
                className="w-full h-11 px-4 pe-10 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs sm:text-sm font-semibold text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute top-1/2 -translate-y-1/2 end-3 text-[#6E7874] dark:text-[#A6B0AC] hover:text-[#111413] dark:hover:text-[#F6F4EF]"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* 4-Bar Strength Meter */}
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-colors ${
                    strength.score >= step
                      ? strength.score >= 3
                        ? 'bg-[#113932] dark:bg-[#48A996]'
                        : 'bg-[#D95D39] dark:bg-[#E56B47]'
                      : 'bg-[#DCE7E3] dark:bg-[#2A332F]'
                  }`}
                />
              ))}
            </div>

            {/* Strength Checklist */}
            <div className="space-y-1 text-[11px] pt-1">
              <div className="flex items-center gap-2">
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center ${
                    strength.hasLength
                      ? 'bg-[#113932] dark:bg-[#34B387] text-white dark:text-[#111413]'
                      : 'bg-[#DCE7E3] dark:bg-[#2A332F] text-[#6E7874]'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span
                  className={
                    strength.hasLength
                      ? 'text-[#111413] dark:text-[#34B387] font-bold'
                      : 'text-[#6E7874]'
                  }
                >
                  {isRTL ? '8 أحرف على الأقل' : 'At least 8 characters'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center ${
                    strength.hasNumAndUpper
                      ? 'bg-[#113932] dark:bg-[#34B387] text-white dark:text-[#111413]'
                      : 'bg-[#DCE7E3] dark:bg-[#2A332F] text-[#6E7874]'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span
                  className={
                    strength.hasNumAndUpper
                      ? 'text-[#111413] dark:text-[#34B387] font-bold'
                      : 'text-[#6E7874]'
                  }
                >
                  {isRTL
                    ? 'تحتوي على أرقام وحروف كبيرة'
                    : 'Contains numbers and uppercase letters'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center ${
                    strength.hasSpecial
                      ? 'bg-[#113932] dark:bg-[#34B387] text-white dark:text-[#111413]'
                      : 'bg-[#DCE7E3] dark:bg-[#2A332F] text-[#6E7874]'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span
                  className={
                    strength.hasSpecial
                      ? 'text-[#111413] dark:text-[#34B387] font-bold'
                      : 'text-[#6E7874]'
                  }
                >
                  {isRTL
                    ? 'رمز خاص مثل @ أو # (مُستحسن)'
                    : 'Special character like @ or # (recommended)'}
                </span>
              </div>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
              {isRTL ? 'تأكيد كلمة المرور الجديدة' : t('auth.confirmPassword')}
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('auth.confirmPasswordPlaceholder')}
                className="w-full h-11 px-4 pe-16 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs sm:text-sm font-semibold text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
              />
              <div className="absolute top-1/2 -translate-y-1/2 end-3 flex items-center gap-2">
                {passwordsMatch && (
                  <span className="w-4 h-4 rounded-full bg-[#113932] dark:bg-[#34B387] text-white dark:text-[#111413] flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-[#6E7874] dark:text-[#A6B0AC] hover:text-[#111413] dark:hover:text-[#F6F4EF]"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || code.trim().length !== 6 || !newPassword || !confirmPassword}
            className="w-full h-11 px-5 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('common.loading')}</span>
              </>
            ) : (
              <span>{isRTL ? 'حفظ كلمة المرور الجديدة' : t('auth.saveNewPassword')}</span>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-[#6E7874] dark:text-[#A6B0AC] pt-2 border-t border-[#113932]/10 dark:border-[#2A332F]">
          <Link
            to="/login"
            className="font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
          >
            {isRTL ? 'العودة لتسجيل الدخول' : t('auth.backToLogin')}
          </Link>
        </div>
      </div>
    </Auth3DStage>
  );
}
