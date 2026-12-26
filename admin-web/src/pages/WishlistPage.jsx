import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Heart,
  ShoppingBag,
  Trash2,
  Package,
  Check,
  AlertCircle,
  MapPin,
  CreditCard,
  HelpCircle,
  Settings,
  ClipboardList,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { getWishlist } from '../api/wishlistApi';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/currency';
import { getImageUrl } from '../utils/imageUrl';
import StoreLoader from '../components/StoreLoader';

const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="#E7EFEA"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#6E7874" font-family="sans-serif" font-size="14">EgyShop</text></svg>'
  );

function getInitials(user) {
  const raw = user?.fullName || user?.name || user?.email || 'ES';
  const parts = String(raw).trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(raw).slice(0, 2).toUpperCase();
}

export default function WishlistPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { toggleWishlist, refreshWishlist } = useWishlist();
  const { add } = useCart();
  const { user } = useAuth();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [movingId, setMovingId] = useState(null);
  const [movingAll, setMovingAll] = useState(false);
  const [feedback, setFeedback] = useState({});
  const [activeFilter, setActiveFilter] = useState('all');
  const [isEditing, setIsEditing] = useState(false);

  const fetchWishlist = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getWishlist();
      if (res && Array.isArray(res.data)) {
        setItems(res.data);
      } else {
        setItems([]);
      }
    } catch (err) {
      console.error('Error fetching wishlist:', err);
      setError(
        err?.response?.data?.message ||
          err.message ||
          (isRTL ? 'تعذّر تحميل المفضلة' : 'Failed to load wishlist')
      );
    } finally {
      setLoading(false);
    }
  }, [isRTL]);

  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  const handleRemove = async (productId) => {
    try {
      await toggleWishlist(productId);
      setItems((prev) => prev.filter((item) => item.productId !== productId));
    } catch (err) {
      console.error('Failed to remove from wishlist:', err);
    }
  };

  const buildCartProduct = useCallback(
    (item) => ({
      id: item.productId,
      name: isRTL
        ? item.productNameAr || item.productNameEn
        : item.productNameEn || item.productNameAr,
      nameAr: item.productNameAr,
      nameEn: item.productNameEn,
      price: item.price,
      stock: item.stock,
      imageUrls: item.imageUrl ? [item.imageUrl] : [],
      sellerName: item.sellerName,
      categoryName: item.categoryName,
    }),
    [isRTL]
  );

  const handleMoveToCart = async (item) => {
    const pId = item.productId;
    setMovingId(pId);
    try {
      add(buildCartProduct(item), 1);
      await toggleWishlist(pId);
      setItems((prev) => prev.filter((i) => i.productId !== pId));

      setFeedback((prev) => ({ ...prev, [pId]: 'moved' }));
      setTimeout(() => {
        setFeedback((prev) => {
          const next = { ...prev };
          delete next[pId];
          return next;
        });
      }, 1500);
    } catch (err) {
      console.error('Failed to move item to cart:', err);
    } finally {
      setMovingId(null);
    }
  };

  const inStockItems = useMemo(
    () => items.filter((item) => (item.stock ?? 0) > 0),
    [items]
  );

  const handleMoveAllToCart = async () => {
    if (inStockItems.length === 0 || movingAll) return;
    setMovingAll(true);
    try {
      const movedIds = new Set();
      for (const item of inStockItems) {
        add(buildCartProduct(item), 1);
        try {
          await toggleWishlist(item.productId);
          movedIds.add(item.productId);
        } catch (err) {
          console.error('Failed to toggle wishlist for item:', item.productId, err);
        }
      }
      setItems((prev) => prev.filter((i) => !movedIds.has(i.productId)));
      if (typeof refreshWishlist === 'function') {
        refreshWishlist();
      }
    } finally {
      setMovingAll(false);
    }
  };

  const discountedItems = useMemo(
    () =>
      items.filter(
        (item) =>
          (item.oldPrice && item.oldPrice > item.price) ||
          (item.discountPercent && item.discountPercent > 0)
      ),
    [items]
  );

  const categories = useMemo(() => {
    const set = new Set();
    items.forEach((item) => {
      if (item.categoryName) set.add(item.categoryName);
    });
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return items;
    if (activeFilter === 'discounts') {
      return items.filter(
        (item) =>
          (item.oldPrice && item.oldPrice > item.price) ||
          (item.discountPercent && item.discountPercent > 0)
      );
    }
    if (activeFilter === 'in_stock') {
      return items.filter((item) => (item.stock ?? 0) > 0);
    }
    return items.filter((item) => item.categoryName === activeFilter);
  }, [items, activeFilter]);

  const handleImageError = (e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = FALLBACK_IMG;
  };

  if (loading) {
    return (
      <StoreLoader
        label={isRTL ? 'جاري تحميل المفضلة...' : 'Loading wishlist...'}
      />
    );
  }

  const displayName =
    user?.fullName || user?.name || (isRTL ? 'حسابي' : 'My Account');
  const displayEmail = user?.email || '';
  const initials = getInitials(user);

  const sidebarLinks = [
    {
      key: 'orders',
      to: '/orders',
      icon: ClipboardList,
      label: isRTL ? 'طلباتي' : 'My Orders',
      active: false,
    },
    {
      key: 'wishlist',
      to: '/wishlist',
      icon: Heart,
      label: isRTL ? `المفضلة (${items.length})` : `Wishlist (${items.length})`,
      active: true,
    },
    {
      key: 'addresses',
      to: '/profile',
      icon: MapPin,
      label: isRTL ? 'العناوين المحفوظة' : 'Saved Addresses',
      active: false,
    },
    {
      key: 'payment',
      to: '/profile',
      icon: CreditCard,
      label: isRTL ? 'طرق الدفع' : 'Payment Methods',
      active: false,
    },
    {
      key: 'help',
      to: '/help',
      icon: HelpCircle,
      label: isRTL ? 'مركز المساعدة' : 'Help Center',
      active: false,
    },
    {
      key: 'settings',
      to: '/profile',
      icon: Settings,
      label: isRTL ? 'إعدادات الحساب' : 'Account Settings',
      active: false,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-120px)] bg-[#F6F4EF] dark:bg-[#111413] py-6 lg:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Account Sidebar */}
          <aside className="lg:col-span-3 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm lg:sticky lg:top-24">
            <div className="flex flex-col items-center text-center pb-5 border-b border-[#113932]/10 dark:border-[#2A332F]">
              <div className="w-16 h-16 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center text-xl font-black tracking-wide shadow-sm mb-3">
                {initials}
              </div>
              <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF] truncate max-w-full">
                {displayName}
              </h2>
              {displayEmail && (
                <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] truncate max-w-full mt-0.5">
                  {displayEmail}
                </p>
              )}
            </div>

            <nav className="mt-4 space-y-1.5" aria-label="Account Navigation">
              {sidebarLinks.map((navItem) => {
                const Icon = navItem.icon;
                return (
                  <Link
                    key={navItem.key}
                    to={navItem.to}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition-colors ${
                      navItem.active
                        ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-extrabold'
                        : 'text-[#5C6662] dark:text-[#A6B0AC] font-semibold hover:bg-[#F6F4EF] dark:hover:bg-[#202724] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        navItem.active && navItem.key === 'wishlist'
                          ? 'fill-[#113932] text-[#113932] dark:fill-[#48A996] dark:text-[#48A996]'
                          : ''
                      }`}
                    />
                    <span className="truncate">{navItem.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* Main Wishlist Column */}
          <main className="lg:col-span-9 space-y-5">
            {/* Header Card */}
            <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
                  {t('wishlist.title')}
                </h1>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                  {t('wishlist.itemCount', { count: items.length })}
                </span>
              </div>

              {items.length > 0 && (
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                      isEditing
                        ? 'bg-[#321F1A] border-[#D95D39]/40 text-[#F28C6E]'
                        : 'bg-white dark:bg-[#141918] border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                    }`}
                  >
                    {isEditing
                      ? isRTL
                        ? 'تم التعديل'
                        : 'Done'
                      : isRTL
                      ? 'تعديل'
                      : 'Edit'}
                  </button>

                  <button
                    type="button"
                    onClick={handleMoveAllToCart}
                    disabled={inStockItems.length === 0 || movingAll}
                    className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] text-xs font-extrabold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#D95D39] dark:bg-[#E56B47] text-white flex items-center justify-center shrink-0">
                      {movingAll ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShoppingBag className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span>
                      {isRTL
                        ? `نقل الكل للسلة (${inStockItems.length})`
                        : `Move All to Cart (${inStockItems.length})`}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="p-4 rounded-2xl bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] text-sm flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Filter Pills Row */}
            {items.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                    activeFilter === 'all'
                      ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                      : 'bg-white dark:bg-[#1A1F1D] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                  }`}
                >
                  {isRTL ? `الكل (${items.length})` : `All (${items.length})`}
                </button>

                {discountedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter('discounts')}
                    className={`px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                      activeFilter === 'discounts'
                        ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                        : 'bg-white dark:bg-[#1A1F1D] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                    }`}
                  >
                    {isRTL
                      ? `تخفيضات (${discountedItems.length})`
                      : `Discounts (${discountedItems.length})`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveFilter('in_stock')}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                    activeFilter === 'in_stock'
                      ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                      : 'bg-white dark:bg-[#1A1F1D] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                  }`}
                >
                  {isRTL ? 'متوفر الآن' : 'In Stock'}
                </button>

                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveFilter(cat)}
                    className={`px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                      activeFilter === cat
                        ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                        : 'bg-white dark:bg-[#1A1F1D] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Empty State */}
            {items.length === 0 ? (
              <div className="text-center py-16 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] shadow-sm px-6">
                <div className="w-20 h-20 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center mx-auto mb-4">
                  <Heart className="w-9 h-9" />
                </div>
                <h2 className="text-xl font-black text-[#111413] dark:text-[#F6F4EF] mb-2">
                  {t('wishlist.emptyTitle')}
                </h2>
                <p className="text-[#6E7874] dark:text-[#A6B0AC] text-sm max-w-md mx-auto mb-6">
                  {t('wishlist.emptySubtitle')}
                </p>
                <Link
                  to="/search"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-sm shadow-sm transition-all active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-[#E56B47]" />
                  <span>
                    {isRTL ? 'استكشف المنتجات الآن' : 'Explore Products'}
                  </span>
                </Link>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="text-center py-12 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] px-6">
                <p className="text-sm font-bold text-[#6E7874] dark:text-[#A6B0AC] mb-3">
                  {isRTL
                    ? 'لا توجد منتجات مطابقة لهذا الفلتر حالياً.'
                    : 'No wishlist items match this filter.'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="px-4 py-2 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold"
                >
                  {isRTL ? 'عرض كل المفضلة' : 'Show All Wishlist'}
                </button>
              </div>
            ) : (
              /* 4-Column Product Grid */
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {filteredItems.map((item) => {
                  const isOutOfStock = (item.stock ?? 0) <= 0;
                  const imageUrl = item.imageUrl
                    ? getImageUrl(item.imageUrl)
                    : null;
                  const name = isRTL
                    ? item.productNameAr || item.productNameEn
                    : item.productNameEn || item.productNameAr;
                  const discountPct =
                    item.discountPercent > 0
                      ? Math.round(item.discountPercent)
                      : item.oldPrice && item.oldPrice > item.price
                      ? Math.round(
                          ((item.oldPrice - item.price) / item.oldPrice) * 100
                        )
                      : 0;

                  return (
                    <div
                      key={item.id || item.productId}
                      className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-3.5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                    >
                      <div>
                        {/* Soft-Sage Inset Image Frame */}
                        <div className="relative aspect-square rounded-2xl bg-[#E7EFEA] dark:bg-[#232C29] overflow-hidden mb-3.5">
                          <Link
                            to={`/product/${item.productId}`}
                            className="block w-full h-full"
                          >
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={name}
                                className="w-full h-full object-contain p-3 dark:brightness-95 group-hover:scale-105 transition-transform duration-300"
                                onError={handleImageError}
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-[#6E7874] dark:text-[#A6B0AC]">
                                <Package className="w-8 h-8 opacity-50" />
                                <span className="text-[11px] mt-1 font-semibold">
                                  {t('common.noImage')}
                                </span>
                              </div>
                            )}
                          </Link>

                          {/* Top-Start Badge: Discount or Out of Stock */}
                          {isOutOfStock ? (
                            <span className="absolute top-2.5 start-2.5 bg-[#111413]/80 text-[#F6F4EF] text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                              {t('wishlist.outOfStock')}
                            </span>
                          ) : discountPct > 0 ? (
                            <span className="absolute top-2.5 start-2.5 bg-[#D95D39] dark:bg-[#E56B47] text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-sm">
                              {isRTL ? `خصم ${discountPct}%` : `-${discountPct}%`}
                            </span>
                          ) : null}

                          {/* Top-End Heart / Remove Button */}
                          <button
                            type="button"
                            onClick={() => handleRemove(item.productId)}
                            className="absolute top-2.5 end-2.5 w-8 h-8 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/10 dark:border-[#2A332F] shadow-sm flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
                            title={t('wishlist.removeFromWishlist')}
                            aria-label={t('wishlist.removeFromWishlist')}
                          >
                            {isEditing ? (
                              <Trash2 className="w-4 h-4 text-[#D95D39] dark:text-[#E56B47]" />
                            ) : (
                              <Heart className="w-4 h-4 fill-[#D95D39] text-[#D95D39] dark:fill-[#E56B47] dark:text-[#E56B47]" />
                            )}
                          </button>
                        </div>

                        {/* Product Name & Price */}
                        <Link
                          to={`/product/${item.productId}`}
                          className="block font-extrabold text-sm text-[#111413] dark:text-[#F6F4EF] hover:text-[#113932] dark:hover:text-[#48A996] transition-colors line-clamp-2 leading-snug mb-1.5"
                        >
                          {name}
                        </Link>

                        <div className="flex items-baseline gap-2">
                          <span className="text-base font-black text-[#113932] dark:text-[#48A996]">
                            {formatCurrency(item.price)}
                          </span>
                          {item.oldPrice && item.oldPrice > item.price && (
                            <span className="text-xs line-through text-[#6E7874]">
                              {formatCurrency(item.oldPrice)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Soft-Sage Add to Cart CTA */}
                      <button
                        type="button"
                        onClick={() => handleMoveToCart(item)}
                        disabled={isOutOfStock || movingId === item.productId}
                        className={`w-full mt-3.5 py-2.5 px-3 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                          isOutOfStock
                            ? 'bg-[#F6F4EF] dark:bg-[#232C29] text-[#6E7874] cursor-not-allowed'
                            : feedback[item.productId] === 'moved'
                            ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF]'
                            : 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] border border-transparent dark:border-[#26423B] hover:bg-[#113932] hover:text-[#F6F4EF] dark:hover:bg-[#236B5C] dark:hover:text-[#F6F4EF]'
                        }`}
                      >
                        {feedback[item.productId] === 'moved' ? (
                          <>
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>{isRTL ? 'تمت الإضافة!' : 'Added!'}</span>
                          </>
                        ) : movingId === item.productId ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <ShoppingBag className="w-4 h-4" />
                            <span>{isRTL ? 'أضف للسلة' : 'Add to Cart'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
