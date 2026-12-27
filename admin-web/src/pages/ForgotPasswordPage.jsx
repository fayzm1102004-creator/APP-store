import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  KeyRound,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { forgotPassword as forgotPasswordApi } from '../api/authApi';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../utils/egyptianPhone';
import Auth3DStage from '../components/auth/Auth3DStage';

export default function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const navigate = useNavigate();
  const location = useLocation();

  const initialIdentifier = location.state?.initialIdentifier || '';
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const raw = identifier.trim();
    if (!raw) {
      setError(t('common.fillAllFields'));
      return;
    }

    let normalized = raw;
    if (isValidEgyptianPhone(raw)) {
      normalized = normalizeEgyptianPhone(raw);
    }

    setLoading(true);
    setError(null);

    try {
      const response = await forgotPasswordApi({ identifier: normalized });
      const maskedTarget = response.data?.target || normalized;

      navigate('/reset-password', {
        state: {
          identifier: normalized,
          maskedTarget,
        },
      });
    } catch (err) {
      console.error('Forgot password error', err);
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        t('common.error');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Auth3DStage maxWidthClass="max-w-5xl">
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-6 sm:p-8 shadow-sm max-w-md w-full mx-auto space-y-6">
        {/* Soft-Sage Key Emblem with Terracotta Accent */}
        <div className="text-center space-y-2.5">
          <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center">
              <KeyRound className="w-7 h-7" />
            </div>
            <span className="w-2.5 h-2.5 bg-[#D95D39] dark:bg-[#E56B47] rotate-45 rounded-[2px] absolute top-1 end-0.5" />
          </div>

          <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? 'نسيت كلمة المرور؟' : t('auth.forgotPasswordTitle')}
          </h1>
          <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] max-w-xs mx-auto leading-relaxed font-medium">
            {isRTL
              ? 'أدخل بريدك الإلكتروني أو رقم موبايلك وسنرسل لك رمز استعادة آمن'
              : t('auth.forgotPasswordSubtitle')}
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
              {t('auth.emailOrPhone')}
            </label>
            <input
              type="text"
              required
              autoFocus
              dir="ltr"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t('auth.emailOrPhonePlaceholder')}
              className="w-full h-11 px-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs sm:text-sm font-semibold text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996] transition-colors text-left"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !identifier.trim()}
            className="w-full h-11 px-5 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('common.loading')}</span>
              </>
            ) : (
              <span>{isRTL ? 'إرسال رمز الاستعادة' : t('auth.sendResetCode')}</span>
            )}
          </button>
        </form>

        {/* Back to Login */}
        <div className="text-center text-xs text-[#6E7874] dark:text-[#A6B0AC]">
          <span>{isRTL ? 'تذكّرت كلمة المرور؟ ' : 'Remembered your password? '}</span>
          <Link
            to="/login"
            className="font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
          >
            {isRTL ? 'تسجيل الدخول' : t('auth.login')}
          </Link>
        </div>

        {/* Expiry Trust Footer */}
        <div className="pt-4 border-t border-[#113932]/10 dark:border-[#2A332F] flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#6E7874] dark:text-[#A6B0AC]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996]" />
          <span>
            {isRTL
              ? 'الرمز صالح لمدة 10 دقائق فقط'
              : 'Verification code is valid for 10 minutes only'}
          </span>
        </div>
      </div>
    </Auth3DStage>
  );
}
