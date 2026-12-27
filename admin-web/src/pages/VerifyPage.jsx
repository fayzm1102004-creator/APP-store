import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
  Mail,
} from 'lucide-react';
import OtpInput from '../components/OtpInput';
import { useAuth } from '../context/AuthContext';
import { resendCode as resendCodeApi } from '../api/authApi';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../utils/egyptianPhone';
import { getPostAuthRedirect } from '../utils/roleRouting';
import Auth3DStage from '../components/auth/Auth3DStage';

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const navigate = useNavigate();
  const location = useLocation();
  const { verify, userRole } = useAuth();

  const searchParams = new URLSearchParams(location.search);
  const targetParam = searchParams.get('target') || '';

  const rawStateTarget = location.state?.target || targetParam || '';
  const isTargetMaskedOrMissing = !rawStateTarget || rawStateTarget.includes('*');

  const [manualTarget, setManualTarget] = useState(
    isTargetMaskedOrMissing ? '' : rawStateTarget
  );
  const target = isTargetMaskedOrMissing ? manualTarget : rawStateTarget;
  const maskedTarget = location.state?.maskedTarget || rawStateTarget || manualTarget || '';
  const purpose = location.state?.purpose || 'Verify';
  const initialCountdown =
    typeof location.state?.initialCountdown === 'number'
      ? location.state.initialCountdown
      : RESEND_COOLDOWN_SECONDS;

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(initialCountdown);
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

  const handleVerify = async (codeToVerify) => {
    const cleanTarget = (target || '').trim();
    if (!cleanTarget || cleanTarget.includes('*')) {
      setError(t('common.fillAllFields'));
      return;
    }

    const finalCode = (codeToVerify || code).trim();
    if (finalCode.length !== 6) {
      setError(t('auth.invalidCodeLength'));
      return;
    }

    if (isSubmittingRef.current || loading) return;
    isSubmittingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const normalizedTarget = isValidEgyptianPhone(cleanTarget)
        ? normalizeEgyptianPhone(cleanTarget)
        : cleanTarget.toLowerCase();
      const res = await verify(normalizedTarget, finalCode);

      setSuccess(t('common.success'));

      setTimeout(() => {
        const role = res?.role || res?.user?.role || userRole;
        navigate(getPostAuthRedirect(role, location.state?.from), { replace: true });
      }, 1000);
    } catch (err) {
      console.error('Verification failed', err);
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

  const handleResend = async () => {
    const cleanTarget = (target || '').trim();
    if (countdown > 0 || resending || !cleanTarget || cleanTarget.includes('*')) return;

    setResending(true);
    setError(null);
    try {
      const normalizedTarget = isValidEgyptianPhone(cleanTarget)
        ? normalizeEgyptianPhone(cleanTarget)
        : cleanTarget.toLowerCase();
      await resendCodeApi({
        target: normalizedTarget,
        purpose: (purpose || 'Verify').trim(),
      });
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

  const formattedTimer = `00:${String(countdown).padStart(2, '0')}`;

  return (
    <Auth3DStage maxWidthClass="max-w-5xl">
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-6 sm:p-8 shadow-sm max-w-md w-full mx-auto space-y-6">
        {/* Soft-Sage Shield Emblem */}
        <div className="text-center space-y-2.5">
          <div className="w-16 h-16 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>

          <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? 'التحقق من الهوية' : t('auth.verifyTitle')}
          </h1>

          <div className="text-xs text-[#6E7874] dark:text-[#A6B0AC] max-w-xs mx-auto leading-relaxed">
            <p>
              {isRTL
                ? 'أدخل الرمز المكوّن من 6 أرقام المرسل إلى'
                : 'Enter the 6-digit verification code sent to'}
            </p>
            {maskedTarget && (
              <p dir="ltr" className="font-extrabold text-[#111413] dark:text-[#F6F4EF] mt-1">
                {maskedTarget}
              </p>
            )}
          </div>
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleVerify();
          }}
          className="space-y-4"
        >
          {isTargetMaskedOrMissing && (
            <div>
              <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                {t('auth.emailOrPhone')}
              </label>
              <div className="relative">
                <div className="absolute top-1/2 -translate-y-1/2 start-3.5 text-[#6E7874] pointer-events-none">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={manualTarget}
                  onChange={(e) => setManualTarget(e.target.value)}
                  placeholder={t('auth.emailOrPhonePlaceholder')}
                  className="w-full h-11 ps-10 pe-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs sm:text-sm font-semibold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#113932] dark:focus:border-[#48A996] text-left"
                />
              </div>
            </div>
          )}

          <OtpInput
            length={6}
            value={code}
            onChange={setCode}
            onComplete={(val) => handleVerify(val)}
            disabled={loading}
            autoFocus={!isTargetMaskedOrMissing}
          />

          {/* Countdown Timer */}
          <div className="text-center text-xs text-[#6E7874] dark:text-[#A6B0AC]">
            {countdown > 0 ? (
              <span>
                {isRTL ? 'إعادة إرسال الرمز خلال ' : 'Resend code in '}
                <span className="font-mono font-extrabold text-[#D95D39] dark:text-[#E56B47]">
                  {formattedTimer}
                </span>
              </span>
            ) : (
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="inline-flex items-center gap-1.5 font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                <span>{isRTL ? 'إعادة إرسال الرمز الآن' : t('auth.resendCode')}</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || code.trim().length !== 6}
            className="w-full h-11 px-5 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('common.loading')}</span>
              </>
            ) : (
              <span>{isRTL ? 'تأكيد ومتابعة' : t('auth.verifyButton')}</span>
            )}
          </button>
        </form>

        {/* Bottom Helper Link */}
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
