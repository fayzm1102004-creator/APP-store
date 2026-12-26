import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import StoreLoader from '../components/StoreLoader';
import {
  Store,
  MapPin,
  Calendar,
  Star,
  Package,
  Search,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Grid,
  Share2,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { getSellerStore } from '../api/productsApi';
import ProductCard from '../components/ProductCard';

export default function SellerStorePage() {
  const { sellerId } = useParams();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [storeData, setStoreData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isStoreClosed, setIsStoreClosed] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [copiedShare, setCopiedShare] = useState(false);

  const fetchStore = () => {
    setLoading(true);
    setError(null);
    setIsStoreClosed(false);
    getSellerStore(sellerId, {
      categoryId: selectedCategory || undefined,
      search: searchQuery.trim() || undefined,
      sort: sortBy,
    })
      .then((res) => {
        setStoreData(res.data);
      })
      .catch((err) => {
        console.error('Failed to load seller store', err);
        if (err.response?.status === 404) {
          setIsStoreClosed(true);
          setError(t('store.closedTitle'));
        } else {
          setIsStoreClosed(false);
          setError(t('common.error'));
        }
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchStore();
  }, [sellerId, selectedCategory, sortBy]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchStore();
  };

  const handleShareStore = () => {
    if (typeof window !== 'undefined' && navigator?.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    }
  };

  if (loading && !storeData) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <StoreLoader fullHeight={false} />
      </div>
    );
  }

  if (error || !storeData) {
    return (
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-12 text-center max-w-lg mx-auto my-12 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm space-y-4">
        {isStoreClosed ? (
          <Store className="w-16 h-16 text-[#EAB348] mx-auto" />
        ) : (
          <AlertCircle className="w-16 h-16 text-[#D95D39] dark:text-[#E56B47] mx-auto" />
        )}
        <h2 className="text-xl font-black text-[#111413] dark:text-[#F6F4EF]">
          {isStoreClosed ? t('store.closedTitle') : error || t('store.notFound')}
        </h2>
        {isStoreClosed && (
          <p className="text-sm text-[#6E7874] dark:text-[#A6B0AC] max-w-sm mx-auto">
            {t('store.closedDesc')}
          </p>
        )}
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] rounded-full font-extrabold text-sm shadow-sm transition-colors"
        >
          {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t('store.backToProducts')}</span>
        </Link>
      </div>
    );
  }

  const joinDate = storeData.joinedAt
    ? new Date(storeData.joinedAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'long',
      })
    : '';

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-[#6E7874] py-1">
        <Link to="/" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
          {t('nav.home')}
        </Link>
        {isRTL ? (
          <ChevronLeft className="w-3.5 h-3.5 text-[#4A5450]" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-[#4A5450]" />
        )}
        <span className="text-[#111413] dark:text-[#F6F4EF] font-bold">
          {storeData.sellerName}
        </span>
      </nav>

      {/* Curated Merchant Storefront Cover & Identity Card */}
      <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#1A1F1D] border border-[#113932]/10 dark:border-[#2A332F] shadow-sm">
        {/* Deep Forest Green Cover */}
        <div className="relative h-32 sm:h-40 bg-[#113932] border-b border-[#1F544A] overflow-hidden px-6 py-4 flex items-start justify-end">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -start-10 w-64 h-64 rounded-full border border-[#48A996]/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 end-16 w-72 h-72 rounded-full border border-white/10"
          />
          <button
            type="button"
            onClick={handleShareStore}
            className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1A1F1D]/75 hover:bg-[#1A1F1D]/90 text-[#F6F4EF] border border-[#F6F4EF]/15 text-xs font-bold backdrop-blur-sm transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#48A996]" />
                <span>{isRTL ? 'تم نسخ الرابط' : 'Link Copied'}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>{isRTL ? 'مشاركة المتجر' : 'Share Store'}</span>
              </>
            )}
          </button>
        </div>

        {/* Overlapping Merchant Identity & Stats */}
        <div className="px-6 pb-6 -mt-10 relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="flex items-end gap-4">
            <div className="w-20 h-20 rounded-2xl bg-[#E7EFEA] dark:bg-[#232C29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shadow-md border-4 border-white dark:border-[#1A1F1D] flex-shrink-0">
              <Store className="w-9 h-9" />
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111413] dark:text-[#F6F4EF]">
                  {storeData.sellerName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t('store.verifiedSeller')}</span>
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-[#6E7874] dark:text-[#A6B0AC] flex-wrap">
                {storeData.dispatchCity && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#D95D39] dark:text-[#E56B47]" />
                    <span>{t('store.dispatchFrom', { city: storeData.dispatchCity })}</span>
                  </span>
                )}
                {joinDate && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996]" />
                    <span>{t('store.memberSince', { date: joinDate })}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="flex items-center gap-3">
            <div className="bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl px-4 py-2.5 border border-[#113932]/10 dark:border-[#2A332F] text-center min-w-[100px]">
              <span className="block text-xl font-black text-[#113932] dark:text-[#48A996]">
                {storeData.totalProducts}
              </span>
              <span className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] font-semibold">
                {t('store.productsCount', { count: storeData.totalProducts })}
              </span>
            </div>

            <div className="bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl px-4 py-2.5 border border-[#113932]/10 dark:border-[#2A332F] text-center min-w-[100px]">
              <div className="flex items-center justify-center gap-1">
                <Star className="w-4 h-4 fill-[#EAB348] text-[#EAB348]" />
                <span className="text-xl font-black text-[#111413] dark:text-[#F6F4EF]">
                  {storeData.averageRating > 0 ? storeData.averageRating.toFixed(1) : '-'}
                </span>
              </div>
              <span className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] font-semibold">
                {storeData.totalReviews > 0
                  ? t('product.ratingsCount', { count: storeData.totalReviews })
                  : t('store.noReviewsYet')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-4 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* In-store Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('store.searchInStore')}
              className="w-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] rounded-full px-4 py-2.5 ps-10 text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996] transition-all"
            />
            <Search className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-3 start-3.5" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  getSellerStore(sellerId, {
                    categoryId: selectedCategory || undefined,
                    sort: sortBy,
                  }).then((res) => setStoreData(res.data));
                }}
                className="absolute top-2.5 end-3.5 text-xs text-[#6E7874] hover:text-[#111413] dark:hover:text-[#F6F4EF]"
              >
                ✕
              </button>
            )}
          </form>

          {/* Sort Selector */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC] whitespace-nowrap">
              {t('store.sortBy')}:
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] rounded-full px-3.5 py-2 text-xs font-bold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
            >
              <option value="newest">{t('filters.newest')}</option>
              <option value="price_asc">{t('filters.priceAsc')}</option>
              <option value="price_desc">{t('filters.priceDesc')}</option>
              <option value="rating">{isRTL ? 'الأعلى تقييماً' : 'Highest Rated'}</option>
            </select>
          </div>
        </div>

        {/* Store Category Chips */}
        {Array.isArray(storeData.categories) && storeData.categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-t border-[#113932]/10 dark:border-[#2A332F] pt-3">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                selectedCategory === null
                  ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                  : 'bg-[#F6F4EF] dark:bg-[#141918] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>{t('store.allCategories')}</span>
              <span className="text-[10px] opacity-80">({storeData.totalProducts})</span>
            </button>

            {storeData.categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              const catTitle = isRTL ? cat.nameAr : cat.nameEn;
              return (
                <button
                  type="button"
                  key={`cat-${cat.id}`}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                      : 'bg-[#F6F4EF] dark:bg-[#141918] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                  }`}
                >
                  <span>{catTitle}</span>
                  <span className="text-[10px] opacity-80">({cat.productCount})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Products Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-72 rounded-3xl bg-[#E7EFEA] dark:bg-[#232C29] animate-pulse border border-[#113932]/10 dark:border-[#2A332F]"
            />
          ))}
        </div>
      ) : storeData.products && storeData.products.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {storeData.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="p-16 text-center bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] space-y-3">
          <Package className="w-14 h-14 text-[#6E7874] mx-auto opacity-50" />
          <h3 className="font-black text-[#111413] dark:text-[#F6F4EF] text-base">
            {searchQuery || selectedCategory
              ? t('store.noProductsFound')
              : t('store.emptyStore')}
          </h3>
          {(searchQuery || selectedCategory) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory(null);
              }}
              className="text-xs text-[#D95D39] dark:text-[#E56B47] font-extrabold hover:underline"
            >
              {t('common.clearAll')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
