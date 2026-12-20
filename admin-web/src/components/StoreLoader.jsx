import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Branded animated shopping-bag loader for page transitions and async waiting states.
 * Reinforces the store identity ("سوق مصر" / "Egypt Market") across every touchpoint.
 */
export default function StoreLoader({
  label,
  size = 'md',
  fullHeight = true,
  className = '',
}) {
  const { t } = useTranslation();
  const isSmall = size === 'sm';
  const displayLabel = label || t('common.loading');
  const brandName = t('splash.brandName');

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center select-none ${
        fullHeight ? 'min-h-[50vh] p-6' : 'py-8 px-4'
      } ${className}`}
    >
      {/* Animated Branded Shopping Bag Icon */}
      <div
        className={`relative flex items-center justify-center ${
          isSmall ? 'w-16 h-16' : 'w-24 h-24'
        }`}
      >
        {/* Soft Pulsing Halo Ring */}
        <div
          aria-hidden="true"
          className="store-ring-pulse absolute inset-0 rounded-full bg-gradient-to-tr from-[#113932]/15 via-[#2E8B78]/10 to-[#D95D39]/20 dark:from-[#2E8B78]/25 dark:to-[#E36F4B]/20"
        />

        {/* Floating Shopping Bag SVG */}
        <svg
          viewBox="0 0 110 118"
          className={`relative z-10 overflow-visible ${
            isSmall ? 'w-12 h-12' : 'w-20 h-20'
          }`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="storeBagBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1B564B" />
              <stop offset="100%" stopColor="#113932" />
            </linearGradient>
            <linearGradient id="storeBagFold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E36F4B" />
              <stop offset="100%" stopColor="#D95D39" />
            </linearGradient>
          </defs>

          {/* Ground Shadow */}
          <ellipse
            cx="55"
            cy="108"
            rx="28"
            ry="4.5"
            fill="#181A18"
            className="store-bag-shadow"
          />

          {/* Floating Bag Group */}
          <g className="store-bag-float">
            {/* Back Handle */}
            <path
              d="M42 36 C42 18, 68 18, 68 36"
              fill="none"
              stroke="#D95D39"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Main Bag Silhouette */}
            <path
              d="M24 38 L86 38 L92 94 C92.5 98.5, 89 102, 84.5 102 L25.5 102 C21 102, 17.5 98.5, 18 94 Z"
              fill="url(#storeBagBody)"
              stroke="#113932"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Top Terracotta Accent Collar */}
            <path
              d="M24 38 L86 38 L87.2 48 L22.8 48 Z"
              fill="url(#storeBagFold)"
            />

            {/* Front Handle */}
            <path
              d="M38 42 C38 22, 72 22, 72 42"
              fill="none"
              stroke="#F6F4EF"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="38" cy="43" r="2.6" fill="#F6F4EF" />
            <circle cx="72" cy="43" r="2.6" fill="#F6F4EF" />

            {/* Brand Name Plate on Bag */}
            <rect
              x="29"
              y="62"
              width="52"
              height="21"
              rx="6"
              fill="#F6F4EF"
              stroke="#D95D39"
              strokeWidth="1.5"
            />
            <text
              x="55"
              y="76"
              textAnchor="middle"
              fill="#113932"
              fontWeight="900"
              fontSize="9.5"
              fontFamily="Alexandria, Plus Jakarta Sans, sans-serif"
            >
              {brandName}
            </text>
          </g>
        </svg>
      </div>

      {/* Animated Brand Dots */}
      <div className="flex items-center justify-center gap-1.5 mt-2" aria-hidden="true">
        <span
          className="store-dot-bounce w-1.5 h-1.5 rounded-full bg-[#113932] dark:bg-[#2E8B78]"
          style={{ animationDelay: '0s' }}
        />
        <span
          className="store-dot-bounce w-1.5 h-1.5 rounded-full bg-[#D95D39]"
          style={{ animationDelay: '0.18s' }}
        />
        <span
          className="store-dot-bounce w-1.5 h-1.5 rounded-full bg-[#E5B14B]"
          style={{ animationDelay: '0.36s' }}
        />
      </div>

      {/* Store Name & Loading Label */}
      <div className="mt-2 space-y-0.5">
        {!isSmall && (
          <p className="text-sm font-black tracking-tight text-[#113932] dark:text-[#F6F4EF]">
            {brandName}
          </p>
        )}
        <p className="text-xs font-bold text-[#525855] dark:text-[#A3ABA7] tracking-wide">
          {displayLabel}
        </p>
      </div>
    </div>
  );
}
