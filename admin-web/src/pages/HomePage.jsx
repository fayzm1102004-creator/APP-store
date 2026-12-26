import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  SlidersHorizontal,
  ArrowUpDown,
  Tag,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Truck,
  ShieldCheck,
  RefreshCw,
  Flame,
  Store,
  Grid,
  Smartphone,
  Shirt,
  Footprints,
  Home,
  Baby,
  Dumbbell,
  Watch,
  Package,
  Award,
  Check,
  Percent,
  X,
} from 'lucide-react';
import { getAllProducts } from '../api/productsApi';
import { getCategories } from '../api/categoriesApi';
import ProductCard from '../components/ProductCard';
import heroFallbackImg from '../assets/hero.png';

// Icon and color themes for category visual cards
const CATEGORY_THEMES = {
  all: {
    icon: Grid,
    bg: 'bg-rose-50 hover:bg-rose-100/80',
    border: 'border-rose-200',
    iconBg: 'bg-[#113932] text-white',
    badge: 'bg-[#DCE7E3] text-[#113932]',
  },
  electronics: {
    icon: Smartphone,
    bg: 'bg-blue-50/80 hover:bg-blue-100/80',
    border: 'border-blue-200',
    iconBg: 'bg-blue-600 text-white',
    badge: 'bg-blue-100 text-blue-700',
  },
  clothing: {
    icon: Shirt,
    bg: 'bg-pink-50/80 hover:bg-pink-100/80',
    border: 'border-pink-200',
    iconBg: 'bg-pink-600 text-white',
    badge: 'bg-pink-100 text-pink-700',
  },
  shoes: {
    icon: Footprints,
    bg: 'bg-amber-50/80 hover:bg-amber-100/80',
    border: 'border-amber-200',
    iconBg: 'bg-[#D95D39] text-white',
    badge: 'bg-amber-100 text-amber-800',
  },
  home: {
    icon: Home,
    bg: 'bg-emerald-50/80 hover:bg-emerald-100/80',
    border: 'border-emerald-200',
    iconBg: 'bg-emerald-600 text-white',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  beauty: {
    icon: Sparkles,
    bg: 'bg-rose-50/80 hover:bg-rose-100/80',
    border: 'border-rose-200',
    iconBg: 'bg-rose-500 text-white',
    badge: 'bg-rose-100 text-rose-700',
  },
  kids: {
    icon: Baby,
    bg: 'bg-orange-50/80 hover:bg-orange-100/80',
    border: 'border-orange-200',
    iconBg: 'bg-orange-500 text-white',
    badge: 'bg-orange-100 text-orange-700',
  },
  sports: {
    icon: Dumbbell,
    bg: 'bg-teal-50/80 hover:bg-teal-100/80',
    border: 'border-teal-200',
    iconBg: 'bg-teal-600 text-white',
    badge: 'bg-teal-100 text-teal-800',
  },
  accessories: {
    icon: Watch,
    bg: 'bg-indigo-50/80 hover:bg-indigo-100/80',
    border: 'border-indigo-200',
    iconBg: 'bg-indigo-600 text-white',
    badge: 'bg-indigo-100 text-indigo-700',
  },
  other: {
    icon: Package,
    bg: 'bg-slate-50 hover:bg-slate-100',
    border: 'border-slate-200',
    iconBg: 'bg-[#181A18] text-white',
    badge: 'bg-slate-100 text-slate-700',
  },
};

const getCategoryTheme = (key) => {
  const normalized = (key || '').toLowerCase().trim();
  return CATEGORY_THEMES[normalized] || CATEGORY_THEMES.other;
};

// Premium Campaign Slides for the Hero Banner
const CAMPAIGN_SLIDES = [
  {
    id: 'master',
    categoryKey: null,
    eyebrowAr: 'سوق مصر | المنصة المتكاملة للتسوق',
    eyebrowEn: 'Egypt Shop | The Complete Marketplace',
    headlineArPrefix: 'كل اللي بتحبه.. ',
    headlineArHighlight: 'في مكان واحد',
    headlineEnPrefix: 'Everything You Love.. ',
    headlineEnHighlight: 'In One Place',
    subheadlineAr: 'تسوق أذكى مع مصر شوب',
    subheadlineEn: 'Shop Smarter with Egypt Shop',
    descAr: 'اكتشف منتجات متنوعة من تجار مصر، وقارن الأسعار، واختار اللي يناسبك من مكان واحد.',
    descEn: 'Discover diverse products from vetted Egyptian merchants, compare prices, and choose what suits you best.',
    ctaPrimaryAr: 'اكتشف المنتجات',
    ctaPrimaryEn: 'Explore Products',
    ctaSecondaryAr: 'تصفح الأقسام',
    ctaSecondaryEn: 'Browse Categories',
    tagAr: 'منصة تسوق مصرية متكاملة',
    tagEn: 'All-in-One Egyptian Marketplace',
    heroProduct: {
      image: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=700&auto=format&fit=crop&q=80',
      titleAr: 'أحدث الهواتف والأجهزة الذكية',
      titleEn: 'Flagship Smartphones',
      category: 'electronics',
      badgeAr: 'الأكثر طلباً',
      badgeEn: 'Best Seller',
    },
    sideProductTop: {
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
      titleAr: 'سماعات وصوتيات عالية النقاء',
      titleEn: 'Hi-Fi Audio Gear',
      category: 'electronics',
      badgeAr: 'صوت محيطي',
      badgeEn: 'Surround Sound',
    },
    sideProductBottom: {
      image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80',
      titleAr: 'أحذية رياضية وعصرية أنيقة',
      titleEn: 'Trendy Sneakers',
      category: 'clothing',
      badgeAr: 'تشكيلة حصرية',
      badgeEn: 'New Release',
    },
    floatBadge: {
      textAr: 'تجار موثقون • أسعار رسمية بالجنيه',
      textEn: 'Verified Sellers • Official EGP',
    },
  },
  {
    id: 'electronics',
    categoryKey: 'electronics',
    eyebrowAr: 'عالم التكنولوجيا | أحدث الأجهزة الذكية',
    eyebrowEn: 'Tech World | Latest Smart Devices',
    headlineArPrefix: 'عالم التكنولوجيا.. ',
    headlineArHighlight: 'بأفضل الأسعار',
    headlineEnPrefix: 'Smart Technology.. ',
    headlineEnHighlight: 'Best Value',
    subheadlineAr: 'هواتف، أجهزة لوحية، وإلكترونيات معتمدة',
    subheadlineEn: 'Smartphones, Tablets & Audio Gear',
    descAr: 'تسوق أحدث الأجهزة الذكية ومستلزمات التقنية بأسعار الجنيه الرسمية ومن كبار الموردين المحليين.',
    descEn: 'Shop modern tech, smartphones, and accessories directly from verified local suppliers with official pricing.',
    ctaPrimaryAr: 'تصفح الإلكترونيات',
    ctaPrimaryEn: 'Shop Electronics',
    ctaSecondaryAr: 'عروض الأجهزة',
    ctaSecondaryEn: 'Tech Deals',
    tagAr: 'أجهزة ذكية بضمان معتمد',
    tagEn: 'Certified Electronics',
    heroProduct: {
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700&auto=format&fit=crop&q=80',
      titleAr: 'سماعات لاسلكية احترافية عازلة للضوضاء',
      titleEn: 'Noise Cancelling Headphones',
      category: 'electronics',
      badgeAr: 'عزل ذكي',
      badgeEn: 'Smart ANC',
    },
    sideProductTop: {
      image: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=600&auto=format&fit=crop&q=80',
      titleAr: 'هواتف وشاشات فائقة الوضوح',
      titleEn: 'AMOLED Smartphones',
      category: 'electronics',
      badgeAr: 'أداء قوي',
      badgeEn: 'Top Speed',
    },
    sideProductBottom: {
      image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
      titleAr: 'ساعات ذكية للياقة والأنشطة',
      titleEn: 'Smart Fitness Watches',
      category: 'accessories',
      badgeAr: 'تتبع النشاط',
      badgeEn: 'Fitness Track',
    },
    floatBadge: {
      textAr: 'أجهزة أصلية معتمدة مع ضمان الوكيل',
      textEn: 'Certified Products with Warranty',
    },
  },
  {
    id: 'fashion',
    categoryKey: 'clothing',
    eyebrowAr: 'أناقة متجددة | أزياء وموضة حصرية',
    eyebrowEn: 'Daily Elegance | Exclusive Fashion',
    headlineArPrefix: 'أحدث صيحات الموضة.. ',
    headlineArHighlight: 'لكل العائلة',
    headlineEnPrefix: 'Trending Styles.. ',
    headlineEnHighlight: 'For Everyone',
    subheadlineAr: 'ملابس وأحذية وإكسسوارات راقية',
    subheadlineEn: 'Apparel, Footwear & Accessories',
    descAr: 'تألق بأحدث التصاميم العصرية وخامات عالية الجودة تناسب جميع الأذواق والمناسبات بأسعار منافسة.',
    descEn: 'Elevate your daily look with versatile styles, quality materials, and competitive prices.',
    ctaPrimaryAr: 'تسوق الأزياء',
    ctaPrimaryEn: 'Shop Fashion',
    ctaSecondaryAr: 'تصفح الأحذية',
    ctaSecondaryEn: 'Browse Footwear',
    tagAr: 'خامات مريحة وتصاميم عصرية',
    tagEn: 'Modern Cut & Comfort',
    heroProduct: {
      image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700&auto=format&fit=crop&q=80',
      titleAr: 'أحذية رياضية خفيفة وأنيقة',
      titleEn: 'Lightweight Sneakers',
      category: 'clothing',
      badgeAr: 'الأكثر مبيعاً',
      badgeEn: 'Top Seller',
    },
    sideProductTop: {
      image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
      titleAr: 'ساعات يد كلاسيكية أنيقة',
      titleEn: 'Classic Wristwatches',
      category: 'accessories',
      badgeAr: 'جلد طبيعي',
      badgeEn: 'Genuine Leather',
    },
    sideProductBottom: {
      image: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=600&auto=format&fit=crop&q=80',
      titleAr: 'عطور ومستحضرات فاخرة',
      titleEn: 'Luxury Perfumes',
      category: 'beauty',
      badgeAr: 'ثبات يدوم',
      badgeEn: 'Long Lasting',
    },
    floatBadge: {
      textAr: 'تشكيلة مختارة بعناية لموسم اليوم',
      textEn: 'Carefully Curated Collection',
    },
  },
  {
    id: 'home',
    categoryKey: 'home',
    eyebrowAr: 'البيت العصري | أجهزة ومستلزمات المطبخ',
    eyebrowEn: 'Modern Home | Kitchen & Living Essentials',
    headlineArPrefix: 'كل ما يحتاجه بيتك.. ',
    headlineArHighlight: 'بلمسة عصرية',
    headlineEnPrefix: 'Everything for Home.. ',
    headlineEnHighlight: 'With Modern Touch',
    subheadlineAr: 'أجهزة وأدوات منزلية ومطبخية متكاملة',
    subheadlineEn: 'Home Appliances & Kitchen Essentials',
    descAr: 'جهز منزلك بأحدث الأجهزة الكهربائية والمستلزمات الذكية مع خدمة توصيل مباشرة لباب منزلك.',
    descEn: 'Equip your home with durable appliances and kitchen tools delivered directly to your doorstep.',
    ctaPrimaryAr: 'تصفح مستلزمات البيت',
    ctaPrimaryEn: 'Shop Home & Living',
    ctaSecondaryAr: 'أجهزة المطبخ',
    ctaSecondaryEn: 'Kitchen Tools',
    tagAr: 'راحة وأناقة تدوم في كل ركن',
    tagEn: 'Comfort & Durability',
    heroProduct: {
      image: 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=700&auto=format&fit=crop&q=80',
      titleAr: 'ماكينات تحضير القهوة والإسبريسو',
      titleEn: 'Espresso & Coffee Machines',
      category: 'home',
      badgeAr: 'جودة استخلاص',
      badgeEn: 'Pro Extraction',
    },
    sideProductTop: {
      image: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=600&auto=format&fit=crop&q=80',
      titleAr: 'خلاطات وأجهزة طهي ذكية',
      titleEn: 'Kitchen Prep & Blenders',
      category: 'home',
      badgeAr: 'متعدد الاستخدام',
      badgeEn: 'Multi-Function',
    },
    sideProductBottom: {
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
      titleAr: 'أجهزة صوتية وأجواء منزلية',
      titleEn: 'Home Ambient Audio',
      category: 'electronics',
      badgeAr: 'صوت محيطي',
      badgeEn: 'Pure Sound',
    },
    floatBadge: {
      textAr: 'أجهزة ومستلزمات منزلية بضمان حقيقي',
      textEn: 'Certified Home Essentials',
    },
  },
];

export default function HomePage() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isRTL = i18n.language === 'ar';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters state from URL query
  const selectedCategoryParam = searchParams.get('category') || '';
  const searchQuery = searchParams.get('search') || '';

  const [selectedCategoryId, setSelectedCategoryId] = useState(selectedCategoryParam);
  const [sortBy, setSortBy] = useState('newest'); // newest, price_asc, price_desc
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  // Sync state with URL params
  useEffect(() => {
    setSelectedCategoryId(selectedCategoryParam);
  }, [selectedCategoryParam]);

  // Load Categories & Products
  useEffect(() => {
    let isMounted = true;
    getCategories()
      .then((res) => {
        if (isMounted && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch((err) => console.warn('Failed to load categories', err));
    return () => {
      isMounted = false;
    };
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedCategoryId) params.categoryId = selectedCategoryId;
      if (searchQuery) params.search = searchQuery;
      if (onlyDiscounted) params.hasDiscount = true;
      if (sortBy) params.sort = sortBy;

      const res = await getAllProducts(params);
      const list = Array.isArray(res.data) ? res.data : [];
      setProducts(list);
    } catch (err) {
      console.error('Failed to load products', err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [selectedCategoryId, searchQuery, sortBy, onlyDiscounted]);

  // Client-side filtering for min/max price & stock
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const price = Number(p.price) || 0;
      const stock = Number(p.stock) || 0;

      if (onlyInStock && stock <= 0) return false;
      if (minPrice && price < Number(minPrice)) return false;
      if (maxPrice && price > Number(maxPrice)) return false;
      return true;
    });
  }, [products, onlyInStock, minPrice, maxPrice]);

  const handleCategorySelect = (catId, shouldScroll = false) => {
    const newCat = selectedCategoryId === String(catId) ? '' : String(catId);
    setSelectedCategoryId(newCat);
    const params = new URLSearchParams(searchParams);
    if (newCat) {
      params.set('category', newCat);
    } else {
      params.delete('category');
    }
    setSearchParams(params);

    if (shouldScroll) {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleResetFilters = () => {
    setSelectedCategoryId('');
    setSortBy('newest');
    setOnlyInStock(false);
    setOnlyDiscounted(false);
    setMinPrice('');
    setMaxPrice('');
    setSearchParams(new URLSearchParams());
  };

  const selectedCategoryObj = categories.find((c) => String(c.id) === String(selectedCategoryId));
  const selectedCategoryName = selectedCategoryObj
    ? isRTL
      ? selectedCategoryObj.nameAr || selectedCategoryObj.name
      : selectedCategoryObj.nameEn || selectedCategoryObj.name
    : null;

  // Hero Banner Campaign Carousel State
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);

  // Auto-advance campaign slides (paused on hover/focus, strictly never auto-rotates on mobile per Rule 5)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isMobile = window.innerWidth < 768 || ('ontouchstart' in window);
    if (isMobile || isHeroPaused) return;

    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % CAMPAIGN_SLIDES.length);
    }, 6500);

    return () => clearInterval(timer);
  }, [isHeroPaused]);

  const activeSlide = CAMPAIGN_SLIDES[currentSlideIndex] || CAMPAIGN_SLIDES[0];

  const handlePrevSlide = () => {
    setCurrentSlideIndex((prev) => (prev === 0 ? CAMPAIGN_SLIDES.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    setCurrentSlideIndex((prev) => (prev + 1) % CAMPAIGN_SLIDES.length);
  };

  const handleShowcaseItemClick = (categoryKey) => {
    if (!categoryKey) {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const matchedCategory = categories.find(
      (c) =>
        c.key === categoryKey ||
        c.name?.toLowerCase().includes(categoryKey) ||
        (categoryKey === 'clothing' && (c.nameAr?.includes('ملابس') || c.nameAr?.includes('أزياء'))) ||
        (categoryKey === 'electronics' && c.nameAr?.includes('إلكتروني')) ||
        (categoryKey === 'home' && (c.nameAr?.includes('منزل') || c.nameAr?.includes('مطبخ')))
    );
    if (matchedCategory) {
      handleCategorySelect(matchedCategory.id, true);
    } else {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCtaPrimaryClick = () => {
    if (activeSlide.categoryKey) {
      handleShowcaseItemClick(activeSlide.categoryKey);
    } else {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCtaSecondaryClick = () => {
    const el = document.getElementById('categories-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const hasActiveFilters =
    Boolean(selectedCategoryId) ||
    Boolean(searchQuery) ||
    onlyDiscounted ||
    onlyInStock ||
    sortBy !== 'newest';

  return (
    <div className="space-y-10 sm:space-y-12 md:space-y-16 pb-16">
      {/* =========================================================================
          1. WIDE EDITORIAL HERO BANNER (Deep Forest Green #113932 + Terracotta CTA)
          ========================================================================= */}
      <section
        role="region"
        aria-roledescription="carousel"
        aria-label={isRTL ? 'حملات إيجي شوب الترويجية' : 'EgyShop Promotional Campaigns'}
        onMouseEnter={() => setIsHeroPaused(true)}
        onMouseLeave={() => setIsHeroPaused(false)}
        onFocus={() => setIsHeroPaused(true)}
        onBlur={() => setIsHeroPaused(false)}
        className="relative overflow-hidden rounded-3xl bg-[#113932] text-[#F6F4EF] shadow-xl border border-[#1F544A]"
      >
        {/* Subtle geometric curve overlay matching curated identity */}
        <div className="absolute -top-28 -end-20 w-[440px] h-[440px] rounded-full border-[48px] border-white/[0.04] pointer-events-none" />
        <div className="absolute -bottom-32 -start-16 w-[380px] h-[380px] rounded-full border-[40px] border-[#48A996]/[0.08] pointer-events-none" />

        <div className="relative px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Start Column (6 cols) - Editorial Marketing Content */}
          <div className="lg:col-span-6 space-y-5">
            {/* Soft Translucent Eyebrow Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[#DCE7E3] text-xs font-bold">
              <span>{isRTL ? activeSlide.tagAr : activeSlide.tagEn}</span>
            </div>

            {/* Bold Headline with Warm Terracotta Highlight */}
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-black tracking-tight leading-[1.2] text-[#F6F4EF]">
              {isRTL ? (
                <>
                  {activeSlide.headlineArPrefix}
                  <span className="text-[#E56B47]">
                    {activeSlide.headlineArHighlight}
                  </span>
                </>
              ) : (
                <>
                  {activeSlide.headlineEnPrefix}
                  <span className="text-[#E56B47]">
                    {activeSlide.headlineEnHighlight}
                  </span>
                </>
              )}
            </h1>

            {/* Concise Description */}
            <p className="text-sm sm:text-base text-[#DCE7E3]/85 max-w-lg leading-relaxed">
              {isRTL ? activeSlide.descAr : activeSlide.descEn}
            </p>

            {/* Terracotta Primary CTA + Translucent Secondary CTA */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCtaPrimaryClick}
                className="bg-[#D95D39] hover:bg-[#BF4B29] dark:bg-[#E56B47] dark:hover:bg-[#ED7E5D] text-white font-bold text-sm px-6 py-3 rounded-xl shadow-md transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer"
              >
                <span>{isRTL ? activeSlide.ctaPrimaryAr : activeSlide.ctaPrimaryEn}</span>
                {isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleCtaSecondaryClick}
                className="bg-white/10 hover:bg-white/15 text-[#F6F4EF] border border-white/20 font-bold text-sm px-5 py-3 rounded-xl transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer"
              >
                <span>{isRTL ? activeSlide.ctaSecondaryAr : activeSlide.ctaSecondaryEn}</span>
              </button>
            </div>

            {/* Subtle Carousel Indicators */}
            <div className="pt-2 flex items-center gap-2">
              {CAMPAIGN_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCurrentSlideIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    currentSlideIndex === idx
                      ? 'w-7 bg-[#E56B47]'
                      : 'w-2 bg-white/25 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* End Column (6 cols) - Curated Light Sage/Ivory Product Showcase Cards */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-12 gap-3.5 items-stretch">
              {/* Main Tall Showcase Card (7 cols) */}
              <div
                onClick={() => handleShowcaseItemClick(activeSlide.heroProduct.category)}
                role="button"
                tabIndex={0}
                className="col-span-7 cursor-pointer rounded-2xl bg-[#E7F0EC] dark:bg-[#232C29] border border-white/40 dark:border-[#2E3A36] p-4 hover:shadow-lg transition-all duration-300 flex flex-col justify-between group/hero"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                    {isRTL ? activeSlide.heroProduct.badgeAr : activeSlide.heroProduct.badgeEn}
                  </span>
                </div>

                <div className="w-full h-44 sm:h-52 my-1 flex items-center justify-center overflow-hidden rounded-xl">
                  <img
                    src={activeSlide.heroProduct.image}
                    alt={isRTL ? activeSlide.heroProduct.titleAr : activeSlide.heroProduct.titleEn}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain dark:brightness-95 group-hover/hero:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = heroFallbackImg;
                    }}
                  />
                </div>

                <h4 className="font-extrabold text-sm text-[#181A18] dark:text-[#F6F4EF] text-center truncate pt-2">
                  {isRTL ? activeSlide.heroProduct.titleAr : activeSlide.heroProduct.titleEn}
                </h4>
              </div>

              {/* Stacked Secondary Showcase Cards (5 cols) */}
              <div className="col-span-5 flex flex-col gap-3.5 justify-between">
                <div
                  onClick={() => handleShowcaseItemClick(activeSlide.sideProductTop.category)}
                  role="button"
                  tabIndex={0}
                  className="cursor-pointer rounded-2xl bg-[#E7F0EC] dark:bg-[#232C29] border border-white/40 dark:border-[#2E3A36] p-3.5 hover:shadow-lg transition-all duration-300 flex flex-col justify-between flex-1 group/side"
                >
                  <div className="w-full h-20 sm:h-24 flex items-center justify-center overflow-hidden rounded-xl">
                    <img
                      src={activeSlide.sideProductTop.image}
                      alt={isRTL ? activeSlide.sideProductTop.titleAr : activeSlide.sideProductTop.titleEn}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain dark:brightness-95 group-hover/side:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.currentTarget.src = heroFallbackImg;
                      }}
                    />
                  </div>
                  <h5 className="font-bold text-xs text-[#181A18] dark:text-[#F6F4EF] text-center truncate pt-2">
                    {isRTL ? activeSlide.sideProductTop.titleAr : activeSlide.sideProductTop.titleEn}
                  </h5>
                </div>

                <div
                  onClick={() => handleShowcaseItemClick(activeSlide.sideProductBottom.category)}
                  role="button"
                  tabIndex={0}
                  className="cursor-pointer rounded-2xl bg-[#E7F0EC] dark:bg-[#232C29] border border-white/40 dark:border-[#2E3A36] p-3.5 hover:shadow-lg transition-all duration-300 flex flex-col justify-between flex-1 group/side"
                >
                  <div className="w-full h-20 sm:h-24 flex items-center justify-center overflow-hidden rounded-xl">
                    <img
                      src={activeSlide.sideProductBottom.image}
                      alt={isRTL ? activeSlide.sideProductBottom.titleAr : activeSlide.sideProductBottom.titleEn}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain dark:brightness-95 group-hover/side:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.currentTarget.src = heroFallbackImg;
                      }}
                    />
                  </div>
                  <h5 className="font-bold text-xs text-[#181A18] dark:text-[#F6F4EF] text-center truncate pt-2">
                    {isRTL ? activeSlide.sideProductBottom.titleAr : activeSlide.sideProductBottom.titleEn}
                  </h5>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            Refined Trust & Value Proposition Strip (Strictly 4 Verified Features)
            1. الشحن داخل مصر  2. الدفع عند الاستلام  3. تتبع الشحنات  4. تجار موثقون
            ========================================================================= */}
        <div className="relative border-t border-white/10 bg-black/25 backdrop-blur-md px-6 py-4 sm:px-10 lg:px-14">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#DCE7E3]">
            {/* Benefit 1 */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0 text-[#D95D39]">
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-xs sm:text-sm">
                  {isRTL ? 'الشحن داخل مصر' : 'Egypt Delivery'}
                </div>
                <div className="text-[11px] text-[#DCE7E3]/60">
                  {isRTL ? 'توصيل مباشر لباب منزلك' : 'Door-to-door delivery'}
                </div>
              </div>
            </div>

            {/* Benefit 2 */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0 text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-xs sm:text-sm">
                  {isRTL ? 'الدفع عند الاستلام' : 'Cash on Delivery'}
                </div>
                <div className="text-[11px] text-[#DCE7E3]/60">
                  {isRTL ? 'معاينة الطلب عند الباب' : 'Pay after order check'}
                </div>
              </div>
            </div>

            {/* Benefit 3 */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0 text-sky-400">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-xs sm:text-sm">
                  {isRTL ? 'تتبع الشحنات' : 'Shipment Tracking'}
                </div>
                <div className="text-[11px] text-[#DCE7E3]/60">
                  {isRTL ? 'متابعة مباشرة لحالة الطلب' : 'Live tracking updates'}
                </div>
              </div>
            </div>

            {/* Benefit 4 */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0 text-[#D95D39]">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-xs sm:text-sm">
                  {isRTL ? 'تجار موثقون' : 'Verified Merchants'}
                </div>
                <div className="text-[11px] text-[#DCE7E3]/60">
                  {isRTL ? 'بائعون معتمدون رسمياً' : 'Audited local sellers'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      

      {/* =========================================================================
          4. MAIN PRODUCT CATALOG & CONTROLS SECTION
          Clear hierarchy, 5 columns desktop, 4 columns medium, 2 columns mobile
          ========================================================================= */}
      <section id="catalog-section" className="space-y-6">
        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCE7E3] border border-[#B6CEC6] text-[#113932] text-xs font-bold mb-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>{isRTL ? 'الكتالوج وسوق المنتجات' : 'Marketplace Catalog'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#181A18] tracking-tight">
              {t('home.featuredProducts')}
            </h2>
            <p className="text-xs sm:text-sm text-[#525855] mt-0.5">
              {isRTL
                ? 'منتجات أصلية بأسعار الجنيه المصري المعتمدة مع إمكانية الدفع عند الاستلام'
                : 'Authentic items with verified EGP pricing and Cash on Delivery'}
            </p>
          </div>
        </div>

        {/* Category Filter Chips (Quick horizontal switcher) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none select-none">
          <button
            onClick={() => handleCategorySelect('')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex-shrink-0 flex items-center gap-2 ${
              !selectedCategoryId
                ? 'bg-[#113932] text-white shadow-sm shadow-[#113932]/25'
                : 'bg-white text-[#181A18] border border-[#E4E1D8] hover:bg-slate-50'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>{t('categories.all')}</span>
          </button>

          {categories.map((cat) => {
            const isSelected = selectedCategoryId === String(cat.id);
            const theme = getCategoryTheme(cat.key || cat.name);
            const IconComp = theme.icon;
            const displayName = isRTL ? cat.nameAr || cat.name : cat.nameEn || cat.name;

            return (
              <button
                key={cat.id}
                onClick={() => handleCategorySelect(cat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex-shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#113932] text-white shadow-sm shadow-[#113932]/25'
                    : 'bg-white text-[#181A18] border border-[#E4E1D8] hover:bg-slate-50'
                }`}
              >
                <IconComp className="w-3.5 h-3.5" />
                <span>{displayName}</span>
              </button>
            );
          })}
        </div>

        {/* Controls Bar: Results count, toggles, sorting */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E4E1D8] shadow-sm flex flex-wrap items-center justify-between gap-4">
          {/* Results count & Active filters info */}
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#525855]">
            <span className="font-black text-[#181A18] text-base">
              {filteredProducts.length}
            </span>
            <span>{t('filters.resultsFound', { count: filteredProducts.length })}</span>

            {/* Active search query pill */}
            {searchQuery && (
              <span className="inline-flex items-center gap-1 text-xs bg-[#DCE7E3] text-[#113932] border border-[#B6CEC6] font-bold px-2.5 py-1 rounded-lg">
                <span>{isRTL ? `بحث: "${searchQuery}"` : `Search: "${searchQuery}"`}</span>
                <button
                  onClick={() => {
                    const params = new URLSearchParams(searchParams);
                    params.delete('search');
                    setSearchParams(params);
                  }}
                  className="hover:text-[#0C2924]"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {/* Active category pill */}
            {selectedCategoryName && (
              <span className="inline-flex items-center gap-1 text-xs bg-[#F6F4EF] text-[#181A18] border border-[#E4E1D8] font-bold px-2.5 py-1 rounded-lg">
                <span>{selectedCategoryName}</span>
                <button
                  onClick={() => handleCategorySelect('')}
                  className="hover:text-[#113932]"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          {/* Filter Toggles & Sort dropdown */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Discount Deals Toggle */}
            <button
              onClick={() => setOnlyDiscounted((prev) => !prev)}
              type="button"
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                onlyDiscounted
                  ? 'bg-[#DCE7E3] text-[#113932] border-[#B6CEC6] shadow-sm'
                  : 'bg-white text-[#181A18] border-[#E4E1D8] hover:bg-[#F6F4EF]'
              }`}
            >
              <Tag className={`w-3.5 h-3.5 ${onlyDiscounted ? 'text-[#113932]' : 'text-[#525855]'}`} />
              <span>{t('filters.discountDeals')}</span>
            </button>

            {/* In-Stock Only Toggle */}
            <button
              onClick={() => setOnlyInStock((prev) => !prev)}
              type="button"
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                onlyInStock
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-sm'
                  : 'bg-white text-[#181A18] border-[#E4E1D8] hover:bg-[#F6F4EF]'
              }`}
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${onlyInStock ? 'text-emerald-600' : 'text-[#525855]'}`} />
              <span>{t('filters.inStockOnly')}</span>
            </button>

            {/* Sort Select */}
            <div className="flex items-center gap-1.5 bg-[#F6F4EF] px-3.5 py-2 rounded-xl border border-[#E4E1D8] text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#525855]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent font-bold text-[#181A18] outline-none cursor-pointer"
              >
                <option value="newest">{t('filters.newest')}</option>
                <option value="price_asc">{t('filters.priceAsc')}</option>
                <option value="price_desc">{t('filters.priceDesc')}</option>
              </select>
            </div>

            {/* Reset Filters Shortcut (if any active) */}
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="px-3 py-2 text-xs font-bold text-[#525855] hover:text-[#113932] transition-colors"
                title={t('common.clearAll')}
              >
                {t('common.clearAll')}
              </button>
            )}
          </div>
        </div>

        {/* Product Cards Grid: 5 cols desktop, 4 cols medium, 2 cols mobile */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-5">
            {[...Array(10)].map((_, i) => (
              <div
                key={`skeleton-${i}`}
                className="bg-white rounded-2xl border border-[#E4E1D8] p-4 space-y-3 animate-pulse"
              >
                <div className="aspect-square bg-slate-100 rounded-xl"></div>
                <div className="h-3.5 bg-slate-100 rounded w-2/5"></div>
                <div className="h-4 bg-slate-100 rounded w-4/5"></div>
                <div className="h-3.5 bg-slate-100 rounded w-1/3"></div>
                <div className="h-9 bg-slate-100 rounded-xl mt-4"></div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#E4E1D8] p-12 text-center space-y-4 shadow-sm">
            <div className="w-16 h-16 bg-[#DCE7E3] text-[#113932] rounded-2xl flex items-center justify-center mx-auto text-2xl border border-[#B6CEC6]">
              📦
            </div>
            <h3 className="font-black text-lg text-[#181A18]">
              {t('filters.noResults')}
            </h3>
            <p className="text-[#525855] text-xs max-w-sm mx-auto leading-relaxed">
              {t('filters.tryDifferentSearch')}
            </p>
            <button
              onClick={handleResetFilters}
              className="px-6 py-2.5 bg-[#113932] hover:bg-[#0C2924] text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-[#113932]/20"
            >
              {t('common.clearAll')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
