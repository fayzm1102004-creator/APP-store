import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Full-screen website entrance splash screen with an animated rolling shopping cart.
 * Displays immediately when the website opens, before revealing the target route,
 * then smoothly fades out and unmounts.
 */
export default function SplashScreen({ onComplete }) {
  const { t } = useTranslation();
  const [isExiting, setIsExiting] = useState(false);
  const completedRef = useRef(false);

  const triggerExit = React.useCallback(() => {
    if (completedRef.current) return;
    setIsExiting(true);
  }, []);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const holdMs = reducedMotion ? 250 : 1550;
    const holdTimer = setTimeout(() => {
      triggerExit();
    }, holdMs);

    return () => clearTimeout(holdTimer);
  }, [triggerExit]);

  useEffect(() => {
    if (!isExiting) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const exitDurationMs = reducedMotion ? 120 : 450;

    const exitTimer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete?.();
      }
    }, exitDurationMs);

    return () => clearTimeout(exitTimer);
  }, [isExiting, onComplete]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        triggerExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerExit]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t('splash.loadingLabel')}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none bg-[#F6F4EF] text-[#181A18] dark:bg-[#181A18] dark:text-[#F6F4EF] transition-all duration-500 ease-out ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Ambient Brand Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 inset-x-0 mx-auto w-[30rem] h-[30rem] rounded-full bg-[#113932]/15 dark:bg-[#2E8B78]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 inset-x-0 mx-auto w-[26rem] h-[26rem] rounded-full bg-[#D95D39]/15 dark:bg-[#E36F4B]/18 blur-3xl"
      />

      {/* Main Centered Showcase */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center max-w-md w-full">
        {/* Animated Rolling Shopping Cart SVG */}
        <div className="splash-cart-enter relative w-64 h-44 sm:w-72 sm:h-48 flex items-center justify-center">
          <svg
            viewBox="0 0 300 200"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="splashCartTerracotta" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F3C9BA" />
                <stop offset="50%" stopColor="#D95D39" />
                <stop offset="100%" stopColor="#BF4B29" />
              </linearGradient>
              <linearGradient id="splashCartForest" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1B564B" />
                <stop offset="100%" stopColor="#113932" />
              </linearGradient>
              <linearGradient id="splashCartTrack" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(217, 93, 57, 0)" />
                <stop offset="22%" stopColor="#D95D39" />
                <stop offset="78%" stopColor="#113932" />
                <stop offset="100%" stopColor="rgba(17, 57, 50, 0)" />
              </linearGradient>
            </defs>

            {/* Glowing Track & Ground Shadow */}
            <rect x="24" y="168" width="252" height="4" rx="2" fill="url(#splashCartTrack)" />
            <ellipse cx="152" cy="174" rx="82" ry="5.5" fill="rgba(24, 26, 24, 0.14)" />

            {/* Speed Motion Streaks */}
            <g>
              <rect x="26" y="96" width="28" height="3.2" rx="1.6" fill="#D95D39" className="cart-speed-line" />
              <rect
                x="14"
                y="114"
                width="38"
                height="3.2"
                rx="1.6"
                fill="#113932"
                className="cart-speed-line"
                style={{ animationDelay: '0.24s' }}
              />
              <rect
                x="32"
                y="132"
                width="24"
                height="3"
                rx="1.5"
                fill="#D95D39"
                opacity="0.55"
                className="cart-speed-line"
                style={{ animationDelay: '0.48s' }}
              />
            </g>

            {/* Ambient Sparkles */}
            <g className="splash-sparkle" style={{ animationDelay: '0.1s' }}>
              <path
                d="M236 46 L239 54 L247 57 L239 60 L236 68 L233 60 L225 57 L233 54 Z"
                fill="#D95D39"
              />
            </g>
            <g className="splash-sparkle" style={{ animationDelay: '0.65s' }}>
              <path
                d="M78 34 L80 40 L86 42 L80 44 L78 50 L76 44 L70 42 L76 40 Z"
                fill="#2E8B78"
              />
            </g>

            {/* Animated Cart Chassis */}
            <g className="cart-chassis-anim">
              {/* Dropping Shopping Parcels Inside Basket */}
              <g className="splash-item-drop" style={{ animationDelay: '0.32s' }}>
                <rect
                  x="108"
                  y="46"
                  width="30"
                  height="28"
                  rx="5"
                  fill="url(#splashCartForest)"
                  stroke="#F6F4EF"
                  strokeWidth="1.5"
                />
                <line x1="123" y1="46" x2="123" y2="74" stroke="#D95D39" strokeWidth="2.5" />
                <line x1="108" y1="59" x2="138" y2="59" stroke="#D95D39" strokeWidth="2.5" />
              </g>

              <g className="splash-item-drop" style={{ animationDelay: '0.48s' }}>
                <rect
                  x="144"
                  y="38"
                  width="28"
                  height="36"
                  rx="5"
                  fill="url(#splashCartTerracotta)"
                  stroke="#F6F4EF"
                  strokeWidth="1.5"
                />
                <path
                  d="M152 38 C152 30, 164 30, 164 38"
                  fill="none"
                  stroke="#113932"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>

              <g className="splash-item-drop" style={{ animationDelay: '0.64s' }}>
                <rect
                  x="176"
                  y="50"
                  width="24"
                  height="24"
                  rx="5"
                  fill="#E5B14B"
                  stroke="#F6F4EF"
                  strokeWidth="1.5"
                />
                <circle cx="188" cy="62" r="4" fill="#113932" />
              </g>

              {/* Basket Interior Fill & Grid */}
              <polygon points="90,74 220,74 204,132 104,132" fill="rgba(17, 57, 50, 0.09)" />
              <line x1="120" y1="74" x2="127" y2="132" stroke="rgba(17, 57, 50, 0.25)" strokeWidth="2" />
              <line x1="155" y1="74" x2="155" y2="132" stroke="rgba(17, 57, 50, 0.25)" strokeWidth="2" />
              <line x1="190" y1="74" x2="183" y2="132" stroke="rgba(17, 57, 50, 0.25)" strokeWidth="2" />
              <line x1="97" y1="103" x2="212" y2="103" stroke="rgba(17, 57, 50, 0.25)" strokeWidth="2" />

              {/* Outer & Inner Cart Frame */}
              <polygon
                points="90,74 220,74 204,132 104,132"
                fill="none"
                stroke="#113932"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <polygon
                points="92,76 218,76 202,130 106,130"
                fill="none"
                stroke="url(#splashCartTerracotta)"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Brand Plate on Cart */}
              <rect
                x="120"
                y="91"
                width="70"
                height="24"
                rx="7"
                fill="url(#splashCartForest)"
                stroke="#D95D39"
                strokeWidth="1.6"
              />
              <text
                x="155"
                y="106.5"
                textAnchor="middle"
                fill="#F6F4EF"
                fontWeight="900"
                fontSize="10.5"
                fontFamily="Alexandria, Plus Jakarta Sans, sans-serif"
              >
                {t('splash.brandName')}
              </text>

              {/* Handle & Lower Frame */}
              <path
                d="M66,54 L84,54 L104,132 L95,148 L206,148"
                fill="none"
                stroke="#113932"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="56"
                y="50"
                width="20"
                height="9"
                rx="4.5"
                fill="url(#splashCartTerracotta)"
                stroke="#113932"
                strokeWidth="1.5"
              />

              {/* Rear Spinning Wheel */}
              <g className="cart-wheel-spin">
                <circle cx="112" cy="158" r="12" fill="#181A18" stroke="#D95D39" strokeWidth="2.8" />
                <circle cx="112" cy="158" r="4.2" fill="#113932" />
                <line x1="112" y1="147" x2="112" y2="169" stroke="#F6F4EF" strokeWidth="1.5" />
                <line x1="101" y1="158" x2="123" y2="158" stroke="#F6F4EF" strokeWidth="1.5" />
              </g>

              {/* Front Spinning Wheel */}
              <g className="cart-wheel-spin">
                <circle cx="194" cy="158" r="12" fill="#181A18" stroke="#D95D39" strokeWidth="2.8" />
                <circle cx="194" cy="158" r="4.2" fill="#113932" />
                <line x1="194" y1="147" x2="194" y2="169" stroke="#F6F4EF" strokeWidth="1.5" />
                <line x1="183" y1="158" x2="205" y2="158" stroke="#F6F4EF" strokeWidth="1.5" />
              </g>
            </g>
          </svg>
        </div>

        {/* Brand Identity Text */}
        <div
          className="splash-fade-up mt-3 space-y-1.5"
          style={{ animationDelay: '0.25s' }}
        >
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#113932] dark:text-[#F6F4EF]">
            {t('splash.brandName')}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#525855] dark:text-[#A3ABA7]">
            {t('splash.tagline')}
          </p>
        </div>

        {/* Sleek Animated Entrance Bar */}
        <div
          className="splash-fade-up mt-6 w-48 h-1.5 rounded-full bg-[#DCE7E3] dark:bg-[#2A302D] overflow-hidden"
          style={{ animationDelay: '0.35s' }}
          aria-hidden="true"
        >
          <div className="splash-bar-fill w-full h-full rounded-full bg-gradient-to-r from-[#113932] via-[#2E8B78] to-[#D95D39]" />
        </div>
      </div>

      {/* Subtle Skip Button */}
      <button
        type="button"
        onClick={triggerExit}
        className="absolute bottom-6 text-xs font-bold text-[#525855] hover:text-[#113932] dark:text-[#A3ABA7] dark:hover:text-[#F6F4EF] px-3 py-1.5 rounded-full transition-colors cursor-pointer"
      >
        {t('splash.skip')}
      </button>
    </div>
  );
}
