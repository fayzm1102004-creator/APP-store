import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Truck, RefreshCw, PhoneCall, ShoppingBag, MapPin, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isShoppingAllowedForRole } from '../utils/roleRouting';

export default function Footer() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { isAuthenticated, userRole } = useAuth();
  const isShoppingMode = isShoppingAllowedForRole(isAuthenticated, userRole);

  if (!isShoppingMode) {
    return (
      <footer className="bg-white dark:bg-[#1A1F1D] text-[#525855] dark:text-[#A6B0AC] border-t border-[#E4E1D8] dark:border-[#2A332F] mt-16">
        <div className="max-w-[1440px] w-[calc(100%-48px)] mx-auto py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#113932] dark:bg-[#236B5C] flex items-center justify-center text-white shadow-sm">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <span className="font-bold text-[#181A18] dark:text-[#F6F4EF]">
              {userRole === 'Seller' ? t('seller.portalSubtitle') : t('nav.adminPortal')}
            </span>
            <span className="text-[#858C88] dark:text-[#6E7874] hidden md:inline">•</span>
            <span className="text-[#858C88] dark:text-[#6E7874] hidden md:inline">
              {t('profile.dataPrivacySubtitle')}
            </span>
          </div>

          {userRole === 'Seller' && (
            <div className="flex flex-wrap items-center justify-center gap-4 text-[#525855] dark:text-[#A6B0AC]">
              <Link to="/seller/dashboard" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
                {t('seller.dashboard')}
              </Link>
              <Link to="/seller/products" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
                {t('seller.myProducts')}
              </Link>
              <Link to="/seller/shipments" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
                {t('seller.shipments')}
              </Link>
              <Link to="/seller/profile" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
                {t('seller.storeProfile')}
              </Link>
            </div>
          )}

          <span className="text-[#858C88] dark:text-[#6E7874]">
            {isRTL
              ? `© ${new Date().getFullYear()} ايجي شوب (EgyShop) - جميع الحقوق محفوظة`
              : `© ${new Date().getFullYear()} EgyShop - All Rights Reserved`}
          </span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="bg-white dark:bg-[#1A1F1D] text-[#525855] dark:text-[#A6B0AC] border-t border-[#E4E1D8] dark:border-[#2A332F] mt-20">
      {/* 4 Feature Value Props */}
      <div className="border-b border-[#E4E1D8] dark:border-[#2A332F] py-8 bg-[#F6F4EF] dark:bg-[#141918]">
        <div className="max-w-[1440px] w-[calc(100%-48px)] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] border border-[#113932]/15 dark:border-[#2A332F] flex items-center justify-center text-[#113932] dark:text-[#48A996] flex-shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm">
                {isRTL ? 'توصيل لجميع المحافظات' : 'Nationwide Delivery'}
              </h4>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                {isRTL ? 'شحن سريع ومضمون عبر بوسطة' : 'Fast shipping via Bosta'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/25 dark:border-[#4A2B23] flex items-center justify-center text-[#D95D39] dark:text-[#E56B47] flex-shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm">
                {isRTL ? 'الدفع عند الاستلام' : 'Cash on Delivery'}
              </h4>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                {isRTL ? 'عاين مشترياتك وادفع عند الباب' : 'Inspect before you pay'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] border border-[#113932]/15 dark:border-[#2A332F] flex items-center justify-center text-[#113932] dark:text-[#48A996] flex-shrink-0">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm">
                {isRTL ? 'حماية المستهلك المصري' : 'Consumer Protection'}
              </h4>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                {isRTL ? 'استرجاع سهل خلال 14 يوماً' : 'Easy 14-day returns'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] border border-[#113932]/15 dark:border-[#2A332F] flex items-center justify-center text-[#113932] dark:text-[#48A996] flex-shrink-0">
              <PhoneCall className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm">
                {isRTL ? 'دعم محلي على مدار الساعة' : 'Local 24/7 Support'}
              </h4>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                {isRTL ? 'فريق مصري لمساعدتك دائماً' : 'Egyptian customer service team'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-[1440px] w-[calc(100%-48px)] mx-auto py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-9 h-9 rounded-xl bg-[#113932] dark:bg-[#236B5C] flex items-center justify-center text-white shadow-sm border border-white/10 dark:border-[#2E7D6C]">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-lg leading-none text-[#181A18] dark:text-[#F6F4EF]">
                EgyShop
              </span>
              <span className="text-[11px] font-bold text-[#113932] dark:text-[#48A996]">
                {isRTL ? 'ايجي شوب' : 'Curated Market'}
              </span>
            </div>
          </div>
          <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] leading-relaxed mb-4">
            {isRTL
              ? 'المنصة المصرية المختارة للتجارة الإلكترونية متعددة التجار. نربط أفضل التجار والمشترين في كافة محافظات مصر مع شحن سريع عبر بوسطة.'
              : 'The curated Egyptian multi-vendor marketplace connecting top merchants and shoppers across Egypt with fast Bosta delivery.'}
          </p>
          <div className="text-[11px] text-[#525855] dark:text-[#A6B0AC] border border-[#E4E1D8] dark:border-[#2A332F] rounded-xl p-3 bg-[#F6F4EF] dark:bg-[#141918]">
            {isRTL
              ? 'نلتزم بأحكام قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، وجميع بياناتك محمية بالكامل.'
              : 'Compliant with Egyptian Personal Data Protection Law (PDPL 151/2020). All user personal data is securely protected.'}
          </div>
        </div>

        <div>
          <h5 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm mb-3">
            {isRTL ? 'تسوق معنا' : 'Shop With Us'}
          </h5>
          <ul className="space-y-2 text-xs">
            <li><Link to="/categories" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('nav.categories')}</Link></li>
            <li><Link to="/" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{isRTL ? 'أحدث العروض والخصومات' : 'Latest Deals'}</Link></li>
            <li><Link to="/cart" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('nav.cart')}</Link></li>
            <li><Link to="/orders" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('nav.orders')}</Link></li>
            <li><Link to="/help" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{isRTL ? 'مركز المساعدة والتواصل' : 'Help & Contact Center'}</Link></li>
          </ul>
        </div>

        <div>
          <h5 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm mb-3">
            {isRTL ? 'البيع على ايجي شوب' : 'Sell on EgyShop'}
          </h5>
          <ul className="space-y-2 text-xs">
            {!isAuthenticated && (
              <li><Link to="/register?role=Seller" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{isRTL ? 'سجل كتاجر جديد' : 'Register as Seller'}</Link></li>
            )}
            <li><Link to="/seller/products" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('seller.myProducts')}</Link></li>
            <li><Link to="/seller/shipments" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('seller.shipments')}</Link></li>
            <li><Link to="/profile" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('seller.storeProfile')}</Link></li>
          </ul>
        </div>

        <div>
          <h5 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm mb-3">
            {isRTL ? 'تواصل معنا والخصوصية' : 'Contact & Privacy'}
          </h5>
          <ul className="space-y-2.5 text-xs">
            <li className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 mt-0.5 text-[#113932] dark:text-[#48A996] flex-shrink-0" />
              <span>
                {isRTL
                  ? 'محافظة قنا، مركز أبو تشت، مصر'
                  : 'Abu Tesht, Qena Governorate, Egypt'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <PhoneCall className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996] flex-shrink-0" />
              <a href="tel:+201029698766" dir="ltr" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors font-semibold">
                +201029698766
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996] flex-shrink-0" />
              <a href="mailto:fayzm1102004@gmail.com" dir="ltr" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors break-all">
                fayzm1102004@gmail.com
              </a>
            </li>
            <li>
              <a href="/contact" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors font-semibold">
                {isRTL ? 'صفحة التواصل وبيانات النشاط' : 'Contact & Business Info'}
              </a>
            </li>
            <li>
              <a href="https://app-store-production-9fa6c1b1.up.railway.app/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
                {isRTL ? 'سياسة الخصوصية' : 'Privacy Policy'}
              </a>
            </li>
            <li><Link to="/profile" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">{t('profile.deleteAccount')}</Link></li>
          </ul>
        </div>
      </div>

      {/* Copyright Bar */}
      <div className="border-t border-[#E4E1D8] dark:border-[#2A332F] py-4 bg-[#F6F4EF] dark:bg-[#141918] text-center text-xs text-[#6E7874] dark:text-[#A6B0AC] flex items-center justify-center gap-1">
        <span>
          {isRTL
            ? `© ${new Date().getFullYear()} ايجي شوب (EgyShop) - جميع الحقوق محفوظة جمهورية مصر العربية`
            : `© ${new Date().getFullYear()} EgyShop - All Rights Reserved. Arab Republic of Egypt`}
        </span>
      </div>
    </footer>
  );
}
