import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Trash2,
  Plus,
  Minus,
  Truck,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  ShoppingBag,
  Package,
  Check,
  MapPin,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { fetchSafeAppConfig } from '../api/configApi';
import { formatCurrency } from '../utils/currency';
import { getImageUrl, handleImageError } from '../utils/imageUrl';

const FREE_SHIPPING_THRESHOLD = 1000;

export default function CartPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const navigate = useNavigate();

  const {
    itemsList,
    increase,
    decrease,
    remove,
    clearCart,
    totalCount,
    totalPrice,
  } = useCart();

  const [couponsEnabled, setCouponsEnabled] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const savedCity = localStorage.getItem('user_city') || (isRTL ? 'القاهرة' : 'Cairo');

  useEffect(() => {
    let mounted = true;
    fetchSafeAppConfig()
      .then((cfg) => {
        if (mounted) setCouponsEnabled(Boolean(cfg?.couponsEnabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const sellerCount = useMemo(() => {
    const ids = new Set(itemsList.map((it) => it.product?.sellerId || 'general'));
    return ids.size;
  }, [itemsList]);

  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - totalPrice);
  const freeShippingProgress = Math.min(100, Math.round((totalPrice / FREE_SHIPPING_THRESHOLD) * 100));
  const qualifiesFreeShipping = totalPrice >= FREE_SHIPPING_THRESHOLD;

  const handleProceedCheckout = () => {
    navigate('/checkout', {
      state: promoCode.trim() ? { promoCode: promoCode.trim() } : undefined,
    });
  };

  // Empty Cart State
  if (itemsList.length === 0) {
    return (
      <div className="max-w-xl mx-auto my-16 bg-white dark:bg-[#1A1F1D] rounded-3xl p-8 sm:p-12 text-center border border-[#EAE6DF] dark:border-[#2A332F] shadow-sm space-y-6">
        <div className="w-20 h-20 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center mx-auto">
          <ShoppingBag className="w-10 h-10 stroke-[2]" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-[#181A18] dark:text-[#F6F4EF]">
            {t('cart.emptyTitle')}
          </h2>
          <p className="text-[#525855] dark:text-[#A6B0AC] text-xs sm:text-sm max-w-sm mx-auto leading-relaxed">
            {t('cart.emptySubtitle')}
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[#113932] dark:bg-[#236B5C] hover:bg-[#0C2924] dark:hover:bg-[#2B806E] text-white font-bold rounded-full transition-all text-sm active:scale-[0.98]"
        >
          {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t('cart.browseCatalog')}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Top Bar: Title + Count Pill + 3-Step Checkout Progress */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-1">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-black text-[#181A18] dark:text-[#F6F4EF] tracking-tight">
            {t('cart.title')}
          </h1>
          <span className="px-3 py-1 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold">
            {t('cart.itemsCount', { count: totalCount })}
          </span>
          <button
            onClick={clearCart}
            type="button"
            className="text-xs text-[#858C88] hover:text-[#C43E3E] dark:hover:text-[#E55C5C] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ms-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('cart.clearCart')}</span>
          </button>
        </div>

        {/* 3-Step Indicator (1. Cart -> 2. Delivery -> 3. Payment) */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-full bg-[#113932] dark:bg-[#236B5C] text-white flex items-center justify-center font-bold">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
            <span className="font-bold text-[#181A18] dark:text-[#F6F4EF]">
              {isRTL ? '1. السلة' : '1. Cart'}
            </span>
          </div>

          <span className="w-8 sm:w-12 h-[1.5px] bg-[#DCE7E3] dark:bg-[#2A332F]" />

          <div className="flex items-center gap-1.5 text-[#858C88] dark:text-[#6E7874]">
            <span className="w-6 h-6 rounded-full border border-[#DCE7E3] dark:border-[#2A332F] bg-white dark:bg-[#1A1F1D] flex items-center justify-center text-[11px] font-bold">
              2
            </span>
            <span className="font-medium">{isRTL ? '2. التوصيل' : '2. Delivery'}</span>
          </div>

          <span className="w-8 sm:w-12 h-[1.5px] bg-[#DCE7E3] dark:bg-[#2A332F]" />

          <div className="flex items-center gap-1.5 text-[#858C88] dark:text-[#6E7874]">
            <span className="w-6 h-6 rounded-full border border-[#DCE7E3] dark:border-[#2A332F] bg-white dark:bg-[#1A1F1D] flex items-center justify-center text-[11px] font-bold">
              3
            </span>
            <span className="font-medium">{isRTL ? '3. الدفع' : '3. Payment'}</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout (8 cols Items + 4 cols Sticky Summary) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        {/* Items Column (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Free Shipping Progress Banner */}
          <div className="rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] border border-[#C6DAD3] dark:border-[#2A3E38] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#113932] dark:text-[#48A996]">
              <Truck className="w-5 h-5 flex-shrink-0" />
              <span>
                {qualifiesFreeShipping
                  ? isRTL
                    ? 'تهانينا! طلبك مؤهل لشحن مميز عبر بوسطة'
                    : 'Great! Your order qualifies for express Bosta shipping'
                  : isRTL
                    ? `أضف منتجات بقيمة ${formatCurrency(freeShippingRemaining)} للوصول لحد الشحن المميز`
                    : `Add ${formatCurrency(freeShippingRemaining)} more for express shipping perks`}
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:min-w-[200px]">
              <div className="flex-1 h-2 rounded-full bg-white/70 dark:bg-[#2A3E38] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#113932] dark:bg-[#48A996] transition-all duration-300"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
              {qualifiesFreeShipping && (
                <span className="w-5 h-5 rounded-full bg-[#D95D39] dark:bg-[#E56B47] text-white flex items-center justify-center flex-shrink-0">
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
              )}
            </div>
          </div>

          {/* Cart Item Cards */}
          {itemsList.map(({ productId, quantity, product }) => {
            const price = Number(product?.price) || 0;
            const stock = Number(product?.stock) || 0;
            const itemTotal = price * quantity;

            const rawImage =
              (Array.isArray(product?.imageUrls) && product.imageUrls.length > 0 && product.imageUrls[0]) ||
              product?.imageUrl ||
              product?.thumbnail ||
              (Array.isArray(product?.images) && product.images.length > 0 && product.images[0]) ||
              null;
            const imageUrl = rawImage ? getImageUrl(rawImage) : null;

            const productName = isRTL
              ? product?.nameAr || product?.name
              : product?.nameEn || product?.name;
            const sellerName =
              product?.sellerName || (isRTL ? 'متجر موثق' : 'Verified Merchant');

            return (
              <div
                key={`cart-item-${productId}`}
                className="bg-white dark:bg-[#1A1F1D] rounded-2xl border border-[#EAE6DF] dark:border-[#2A332F] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
              >
                {/* Product Image + Details */}
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <Link
                    to={`/product/${productId}`}
                    className="w-22 h-22 sm:w-24 sm:h-24 rounded-2xl bg-[#E7EFEA] dark:bg-[#232C29] p-2.5 flex-shrink-0 flex items-center justify-center overflow-hidden group"
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={productName || ''}
                        onError={handleImageError}
                        className="w-full h-full object-contain dark:brightness-95 group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <Package className="w-8 h-8 text-[#858C88]" />
                    )}
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1">
                    <Link
                      to={`/product/${productId}`}
                      className="font-extrabold text-sm sm:text-base text-[#181A18] dark:text-[#F6F4EF] hover:text-[#113932] dark:hover:text-[#48A996] transition-colors line-clamp-2"
                    >
                      {productName}
                    </Link>

                    <p className="text-xs text-[#525855] dark:text-[#A6B0AC] truncate">
                      {sellerName}
                      {product?.weightGrams > 0
                        ? ` • ${t('product.weightGrams', { count: product.weightGrams })}`
                        : ''}
                    </p>

                    <div className="text-base font-black text-[#113932] dark:text-[#48A996] pt-0.5">
                      {formatCurrency(itemTotal)}
                    </div>
                  </div>
                </div>

                {/* Quantity Stepper + Circular Remove Button */}
                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EAE6DF] dark:border-[#2A332F]">
                  <div className="h-10 px-1.5 rounded-full border border-[#EAE6DF] dark:border-[#2A332F] bg-[#F6F4EF] dark:bg-[#141918] flex items-center gap-2">
                    <button
                      onClick={() => decrease(productId)}
                      type="button"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#181A18] dark:text-[#F6F4EF] hover:bg-white dark:hover:bg-[#232C29] transition-colors cursor-pointer"
                      aria-label={t('common.delete')}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="min-w-[24px] text-center font-extrabold text-sm text-[#181A18] dark:text-[#F6F4EF]">
                      {quantity}
                    </span>
                    <button
                      onClick={() => increase(productId)}
                      type="button"
                      disabled={quantity >= stock}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#113932] dark:text-[#48A996] hover:bg-white dark:hover:bg-[#232C29] disabled:opacity-30 transition-colors cursor-pointer"
                      title={quantity >= stock ? t('cart.stockWarning', { stock }) : ''}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => remove(productId)}
                    type="button"
                    className="w-9 h-9 rounded-full bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] hover:bg-[#D95D39] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    title={t('cart.removeItemTitle')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Delivery & Payment Preview Card */}
          <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl border border-[#EAE6DF] dark:border-[#2A332F] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#181A18] dark:text-[#F6F4EF]">
                <MapPin className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
                <span>
                  {isRTL ? `التوصيل إلى: ${savedCity}` : `Deliver to: ${savedCity}`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleProceedCheckout}
                className="text-xs font-bold text-[#D95D39] dark:text-[#E56B47] hover:underline cursor-pointer"
              >
                {isRTL ? 'تغيير' : 'Change'}
              </button>
            </div>

            <div className="pt-3 border-t border-[#EAE6DF] dark:border-[#2A332F] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#525855] dark:text-[#A6B0AC] font-medium me-1">
                {isRTL ? 'طريقة الدفع:' : 'Payment:'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-bold border border-[#113932]/20 dark:border-[#48A996]/30">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>{isRTL ? 'الدفع عند الاستلام' : 'Cash on Delivery'}</span>
              </span>
              {sellerCount > 1 && (
                <span className="text-[11px] text-[#858C88] dark:text-[#A6B0AC] ms-auto">
                  {isRTL ? `${sellerCount} شحنات منفصلة` : `${sellerCount} separate parcels`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Order Summary Card (4 cols) */}
        <div className="lg:col-span-4 lg:sticky lg:top-28">
          <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-sm p-6 space-y-5">
            <h3 className="font-black text-lg text-[#181A18] dark:text-[#F6F4EF]">
              {t('cart.orderSummary')}
            </h3>

            {/* Feature-flagged Promo Code Bar (off by default per governance) */}
            {couponsEnabled && (
              <div className="flex items-center gap-2 p-1.5 rounded-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F]">
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder={isRTL ? 'أدخل كود الخصم...' : 'Enter promo code...'}
                  className="flex-1 bg-transparent px-3 text-xs text-[#181A18] dark:text-[#F6F4EF] placeholder-[#858C88] outline-none"
                />
                <button
                  type="button"
                  onClick={handleProceedCheckout}
                  className="px-4 py-2 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold hover:opacity-90 cursor-pointer"
                >
                  {isRTL ? 'تطبيق' : 'Apply'}
                </button>
              </div>
            )}

            {/* Breakdown Rows */}
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-[#525855] dark:text-[#A6B0AC]">
                <span>{t('cart.itemsSubtotal')}</span>
                <span className="font-bold text-[#181A18] dark:text-[#F6F4EF]">
                  {formatCurrency(totalPrice)}
                </span>
              </div>

              <div className="flex justify-between text-[#525855] dark:text-[#A6B0AC]">
                <span>{isRTL ? 'الشحن عبر بوسطة' : 'Bosta Shipping'}</span>
                <span className="font-bold text-[#113932] dark:text-[#48A996]">
                  {isRTL ? 'يحسب عند التوصيل' : 'At checkout'}
                </span>
              </div>
            </div>

            <hr className="border-[#EAE6DF] dark:border-[#2A332F]" />

            <div className="flex items-baseline justify-between">
              <span className="font-extrabold text-base text-[#181A18] dark:text-[#F6F4EF]">
                {isRTL ? 'الإجمالي' : 'Total'}
              </span>
              <span className="font-black text-2xl text-[#113932] dark:text-[#48A996]">
                {formatCurrency(totalPrice)}
              </span>
            </div>

            {/* Primary CTA Pill Button */}
            <button
              type="button"
              onClick={handleProceedCheckout}
              className="relative w-full h-12 rounded-full bg-[#113932] hover:bg-[#0C2924] dark:bg-[#236B5C] dark:hover:bg-[#2B806E] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <span>{isRTL ? 'إتمام الطلب الآن' : 'Proceed to Checkout'}</span>
              {isRTL ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              <span className="w-2.5 h-2.5 rounded-full bg-[#D95D39] dark:bg-[#E56B47] absolute top-1.5 end-2" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#858C88] dark:text-[#A6B0AC]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996]" />
              <span>
                {isRTL
                  ? 'دفع آمن ومشفّر • استرجاع مجاني 14 يوم'
                  : 'Secure checkout • Free 14-day returns'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
