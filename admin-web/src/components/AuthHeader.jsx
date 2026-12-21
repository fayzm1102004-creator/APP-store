import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, ArrowLeft, ArrowRight, Sun, Moon } from 'lucide-react';
import { changeAppLanguage } from '../locales/i18n';
import { useTheme } from '../context/ThemeContext';

export default function AuthHeader() {
  const { t, i18n } = useTranslation();
  const { isDark, toggleTheme } = useTheme();
  const isRTL = i18n.language === 'ar';
  const location = useLocation();

  const rawFrom = location.state?.from;
  const returnUrl = typeof rawFrom === 'string'
    ? rawFrom
    : (rawFrom?.pathname ? `${rawFrom.pathname}${rawFrom.search || ''}` : '/');

  const handleLanguageToggle = () => {
    const newLang = isRTL ? 'en' : 'ar';
    changeAppLanguage(newLang);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 text-[#181A18] border-b border-[#E4E1D8] dark:bg-[#181A18] dark:text-white dark:border-[#2E3532] shadow-xs backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2 group flex-shrink-0" title={t('nav.home')}>
          <div className="w-10 h-10 rounded-xl bg-[#113932] flex items-center justify-center font-black text-xl text-white shadow-md shadow-[#113932]/25 group-hover:scale-105 transition-transform">
            {isRTL ? 'س' : 'M'}
          </div>
          <div className="flex flex-col">
            <span className="font-black text-xl tracking-tight leading-none text-[#181A18] dark:text-white flex items-center gap-1">
              {isRTL ? (
                <>سوق <span className="text-[#D95D39]">مصر</span></>
              ) : (
                <>Egypt <span className="text-[#D95D39]">Market</span></>
              )}
            </span>
            <span className="text-[10px] text-[#525855] dark:text-[#DCE7E3]/70 font-medium tracking-wider uppercase">
              {isRTL ? 'سوق إلكتروني مصري' : 'Egyptian Marketplace'}
            </span>
          </div>
        </Link>

        {/* Simplified Auth Navigation: Return-to-Store & Language Selection */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to={returnUrl}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#525855] hover:text-[#113932] dark:text-[#DCE7E3] dark:hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-[#F6F4EF] dark:hover:bg-[#2A302D] transition-colors"
          >
            {isRTL ? (
              <ArrowRight className="w-4 h-4 text-[#D95D39]" />
            ) : (
              <ArrowLeft className="w-4 h-4 text-[#D95D39]" />
            )}
            <span>{t('auth.backToStore')}</span>
          </Link>

          <span className="text-[#2A302D] hidden xs:inline" aria-hidden="true">|</span>

          <button
            type="button"
            onClick={handleLanguageToggle}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#DCE7E3] hover:text-[#113932] px-2.5 py-1.5 rounded-lg hover:bg-[#2A302D] transition-colors cursor-pointer"
            title={isRTL ? 'Switch to English' : 'التحويل للعربية'}
          >
            <Globe className="w-4 h-4 text-[#D95D39]" />
            <span>{isRTL ? 'English' : 'العربية'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#DCE7E3] hover:text-[#D95D39] px-2.5 py-1.5 rounded-lg hover:bg-[#2A302D] transition-colors cursor-pointer"
            title={isDark ? t('common.lightMode') : t('common.darkMode')}
            aria-label={isDark ? t('common.lightMode') : t('common.darkMode')}
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#D99B26]" />
            ) : (
              <Moon className="w-4 h-4 text-[#DCE7E3]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
