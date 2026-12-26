import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Grid,
  Smartphone,
  Shirt,
  Footprints,
  Home,
  Sparkles,
  Baby,
  Dumbbell,
  Watch,
  Package,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { getCategories } from '../api/categoriesApi';
import heroFallbackImg from '../assets/hero.png';

const CATEGORY_VISUALS = {
  clothing: {
    icon: Shirt,
    img: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500&auto=format&fit=crop&q=80',
  },
  electronics: {
    icon: Smartphone,
    img: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=80',
  },
  home: {
    icon: Home,
    img: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=500&auto=format&fit=crop&q=80',
  },
  shoes: {
    icon: Footprints,
    img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop&q=80',
  },
  accessories: {
    icon: Watch,
    img: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=80',
  },
  beauty: {
    icon: Sparkles,
    img: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=500&auto=format&fit=crop&q=80',
  },
  kids: {
    icon: Baby,
    img: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=500&auto=format&fit=crop&q=80',
  },
  sports: {
    icon: Dumbbell,
    img: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=500&auto=format&fit=crop&q=80',
  },
};

export default function CategoriesPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    getCategories()
      .then((res) => {
        if (isMounted && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch((err) => console.warn('Failed to load categories', err))
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-7 pb-16">
      {/* Breadcrumb + Header Row */}
      <div className="space-y-2">
        <nav className="flex items-center gap-1.5 text-xs text-[#525855] dark:text-[#A6B0AC]">
          <Link to="/" className="hover:text-[#113932] dark:hover:text-[#48A996]">
            {t('nav.home')}
          </Link>
          <span>›</span>
          <span className="font-bold text-[#181A18] dark:text-[#F6F4EF]">
            {t('nav.categories')}
          </span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#181A18] dark:text-[#F6F4EF] tracking-tight">
              {isRTL ? 'جميع الأقسام' : 'All Categories'}
            </h1>
            <p className="text-xs sm:text-sm text-[#525855] dark:text-[#A6B0AC] mt-1">
              {isRTL
                ? 'تصفح التشكيلات المنتقاة بعناية من أفضل التجار في مصر'
                : 'Browse curated collections from Egypt’s finest merchants'}
            </p>
          </div>

          <span className="px-4 py-1.5 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold">
            {isRTL ? `${categories.length} أقسام رئيسية` : `${categories.length} Categories`}
          </span>
        </div>
      </div>

      {/* End-of-Season Promo Banner (#113932) */}
      <div className="relative rounded-3xl bg-[#113932] border border-[#1F544A] px-6 py-6 sm:px-8 sm:py-7 text-[#F6F4EF] flex flex-wrap items-center justify-between gap-4 overflow-hidden shadow-lg">
        <div className="absolute -top-20 -end-16 w-64 h-64 rounded-full border-[32px] border-white/[0.04] pointer-events-none" />
        <div className="absolute -bottom-24 start-1/4 w-56 h-56 rounded-full border-[26px] border-[#48A996]/[0.08] pointer-events-none" />

        <div className="relative z-10 space-y-1">
          <h2 className="text-xl sm:text-2xl font-black text-white">
            {isRTL ? 'عروض نهاية الموسم' : 'End of Season Deals'}
          </h2>
          <p className="text-xs sm:text-sm text-[#DCE7E3]/85">
            {isRTL
              ? 'خصومات تصل إلى 40% على مختاراتنا في جميع الأقسام'
              : 'Save up to 40% on curated picks across all departments'}
          </p>
        </div>

        <Link
          to="/?hasDiscount=true"
          className="relative z-10 h-11 px-6 rounded-full bg-[#D95D39] hover:bg-[#BF4B29] dark:bg-[#E56B47] dark:hover:bg-[#ED7E5D] text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-md transition-all active:scale-[0.98]"
        >
          <span>{isRTL ? 'استكشف العروض' : 'Explore Deals'}</span>
          {isRTL ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
        </Link>
      </div>

      {/* 4-Column Curated Categories Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="h-56 rounded-3xl bg-white dark:bg-[#1A1F1D] border border-[#EAE6DF] dark:border-[#2A332F] animate-pulse"
            />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] space-y-3">
          <Package className="w-12 h-12 text-[#858C88] mx-auto" />
          <h3 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-base">
            {isRTL ? 'لا توجد أقسام متاحة حالياً' : 'No categories available'}
          </h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => {
            const key = (cat.key || '').toLowerCase().trim();
            const visual = CATEGORY_VISUALS[key] || { icon: Grid, img: null };
            const IconComp = visual.icon || Package;
            const title = isRTL
              ? cat.nameAr || t(`categories.${cat.key}`, { defaultValue: cat.name })
              : cat.nameEn || t(`categories.${cat.key}`, { defaultValue: cat.name });
            const count = Number(cat.productCount ?? cat.productsCount ?? 0);

            return (
              <Link
                key={cat.id}
                to={`/?category=${cat.id}`}
                className="group bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] hover:border-[#113932]/40 dark:hover:border-[#48A996]/40 p-3.5 shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
              >
                {/* Inset Soft-Sage Visual Stage */}
                <div className="aspect-[16/10] rounded-2xl bg-[#E7EFEA] dark:bg-[#232C29] overflow-hidden flex items-center justify-center p-4 mb-3.5">
                  {visual.img ? (
                    <img
                      src={visual.img}
                      alt={title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = heroFallbackImg;
                      }}
                      className="w-full h-full object-contain dark:brightness-95 group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <IconComp className="w-12 h-12 text-[#113932] dark:text-[#48A996] opacity-80" />
                  )}
                </div>

                {/* Title, Count & Arrow */}
                <div className="px-1.5 pb-1 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm sm:text-base text-[#181A18] dark:text-[#F6F4EF] group-hover:text-[#113932] dark:group-hover:text-[#48A996] transition-colors truncate">
                      {title}
                    </h3>
                    <span className="text-xs text-[#525855] dark:text-[#A6B0AC] block mt-0.5">
                      {count > 0
                        ? isRTL ? `${count} منتج` : `${count} items`
                        : isRTL ? 'تصفح القسم' : 'Browse category'}
                    </span>
                  </div>

                  <span className="w-8 h-8 rounded-full bg-[#F6F4EF] dark:bg-[#232C29] text-[#525855] dark:text-[#A6B0AC] group-hover:bg-[#113932] dark:group-hover:bg-[#236B5C] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-colors">
                    {isRTL ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
