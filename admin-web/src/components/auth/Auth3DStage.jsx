import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import heroFallbackImg from '../../assets/hero.png';

const SHOWCASE_ITEMS = [
  {
    src: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&auto=format&fit=crop&q=80',
    alt: 'Sneakers',
  },
  {
    src: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&auto=format&fit=crop&q=80',
    alt: 'Headphones',
  },
  {
    src: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&auto=format&fit=crop&q=80',
    alt: 'Smartwatch',
  },
];

/**
 * Curated Split Editorial Auth Stage (Light Warm Ivory + Forest-Charcoal Dark Mode).
 * Displays the Deep Forest Green brand showcase panel alongside the form card on desktop.
 */
export default function Auth3DStage({
  children,
  maxWidthClass = 'max-w-[500px]',
}) {
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  return (
    <div className="w-full max-w-6xl mx-auto py-4 sm:py-8 px-2 sm:px-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch min-h-[640px]">
        {/* Form Column (Start in RTL: 6 cols) */}
        <div className="lg:col-span-6 flex flex-col justify-between">
          {/* Top Brand + Return to Shopping Header */}
          <div className="flex items-center justify-between gap-4 pb-6 mb-4 border-b border-[#EAE6DF] dark:border-[#2A332F]">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="relative w-10 h-10 rounded-xl bg-[#113932] text-white flex items-center justify-center shadow-xs border border-white/10">
                <ShoppingBag className="w-5 h-5" />
                <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-[#D95D39] dark:bg-[#E56B47] ring-2 ring-[#F6F4EF] dark:ring-[#111413]" />
              </div>
              <div className="flex flex-col">
                <span className="font-black text-lg text-[#181A18] dark:text-[#F6F4EF] leading-none">
                  EgyShop
                </span>
                <span className="text-[11px] font-bold text-[#525855] dark:text-[#A6B0AC] mt-0.5">
                  {isRTL ? 'ايجي شوب' : 'Curated Market'}
                </span>
              </div>
            </Link>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525855] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996] transition-colors"
            >
              <span>{isRTL ? 'العودة للتسوق' : 'Back to Shopping'}</span>
              {isRTL ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </Link>
          </div>

          {/* Auth Form Content */}
          <div className={`w-full ${maxWidthClass} mx-auto my-auto`}>
            {children}
          </div>
        </div>

        {/* Curated Deep Forest Green Brand Showcase Panel (Desktop only: 6 cols) */}
        <div className="hidden lg:flex lg:col-span-6 rounded-[32px] bg-[#113932] border border-[#1F544A] p-10 text-[#F6F4EF] flex-col items-center justify-between relative overflow-hidden shadow-xl">
          {/* Subtle Concentric Decorative Rings */}
          <div className="absolute -top-24 -end-24 w-72 h-72 rounded-full border border-white/10 pointer-events-none" />
          <div className="absolute -bottom-28 -start-20 w-80 h-80 rounded-full border border-[#48A996]/15 pointer-events-none" />

          {/* Top Verified Platform Pill */}
          <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#DCE7E3]">
            <Check className="w-3.5 h-3.5 text-[#48A996]" />
            <span>{isRTL ? 'منصة تسوق مصرية مختارة' : 'Curated Egyptian Marketplace'}</span>
          </div>

          {/* Floating Curated Product Collage */}
          <div className="relative z-10 w-full max-w-sm my-8">
            <span className="w-3 h-3 rounded-full bg-[#E56B47] absolute top-6 left-1/2 -translate-x-1/2 z-20 shadow-md" />
            <div className="grid grid-cols-2 gap-4 items-center">
              <div className="space-y-4">
                <div className="aspect-square rounded-2xl bg-[#E7F0EC] dark:bg-[#232C29] p-4 flex items-center justify-center shadow-lg">
                  <img
                    src={SHOWCASE_ITEMS[0].src}
                    alt={SHOWCASE_ITEMS[0].alt}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = heroFallbackImg;
                    }}
                    className="w-full h-full object-contain dark:brightness-95"
                  />
                </div>
                <div className="w-4/5 ms-auto aspect-square rounded-2xl bg-[#E7F0EC] dark:bg-[#232C29] p-4 flex items-center justify-center shadow-lg">
                  <img
                    src={SHOWCASE_ITEMS[2].src}
                    alt={SHOWCASE_ITEMS[2].alt}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = heroFallbackImg;
                    }}
                    className="w-full h-full object-contain dark:brightness-95"
                  />
                </div>
              </div>

              <div className="aspect-[4/5] rounded-2xl bg-[#E7F0EC] dark:bg-[#232C29] p-5 flex items-center justify-center shadow-lg">
                <img
                  src={SHOWCASE_ITEMS[1].src}
                  alt={SHOWCASE_ITEMS[1].alt}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = heroFallbackImg;
                  }}
                  className="w-full h-full object-contain dark:brightness-95"
                />
              </div>
            </div>
          </div>

          {/* Editorial Headline + 3 Trust Pills */}
          <div className="relative z-10 text-center space-y-4 max-w-md">
            <h2 className="text-3xl font-black text-[#F6F4EF] tracking-tight">
              {isRTL ? 'تسوق بذوق مختلف' : 'Shop with Refined Taste'}
            </h2>
            <p className="text-sm text-[#DCE7E3]/80 leading-relaxed">
              {isRTL
                ? 'منتجات منتقاة بعناية من أفضل التجار في مصر مع توصيل سريع ودفع آمن'
                : 'Carefully curated products from Egypt’s finest merchants with fast shipping & safe checkout'}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {[
                isRTL ? 'متاجر معتمدة' : 'Verified Stores',
                isRTL ? 'شحن عبر بوسطة' : 'Bosta Shipping',
                isRTL ? 'استرجاع 14 يوم' : '14-Day Returns',
              ].map((tag) => (
                <span
                  key={tag}
                  className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#DCE7E3]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
