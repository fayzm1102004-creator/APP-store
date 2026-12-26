import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Check, Store, PackageX, Heart, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { formatCurrency } from '../utils/currency';
import { getImageUrl } from '../utils/imageUrl';

export default function ProductCard({ product }) {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { add, getQuantity } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();

  const [justAdded, setJustAdded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const isRTL = i18n.language === 'ar';
  const isFav = isWishlisted(product?.id);

  const price = Number(product?.price) || 0;
  const oldPrice = Number(product?.oldPrice) || 0;
  const stock = Number(product?.stock) || 0;
  const inCartQty = isAuthenticated ? getQuantity(product?.id) : 0;

  const hasDiscount = oldPrice > price;
  const discountPercent = hasDiscount
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : 0;

  const isOutOfStock = stock <= 0;
  const isLowStock = stock > 0 && stock <= 5;

  // Resolve actual product image across potential payload property formats
  const rawImage =
    (Array.isArray(product?.imageUrls) && product.imageUrls.length > 0 && product.imageUrls[0]) ||
    product?.imageUrl ||
    product?.thumbnail ||
    (Array.isArray(product?.images) && product.images.length > 0 && product.images[0]) ||
    null;

  const imageUrl = !imageError && rawImage ? getImageUrl(rawImage) : null;

  // Rating and review metrics
  const avgRating = Number(
    product?.ratingAverage ||
      product?.rating ||
      product?.ratingAvg ||
      product?.averageRating ||
      0
  );
  const ratingCount = Number(product?.ratingCount || product?.reviewCount || product?.totalReviews || 0);

  // Localized product & category names
  const productName = isRTL ? (product?.nameAr || product?.name) : (product?.nameEn || product?.name);
  const categoryName = isRTL
    ? (product?.categoryNameAr || product?.categoryName)
    : (product?.categoryNameEn || product?.categoryName);

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate('/register', { state: { from: location } });
      return;
    }
    if (isOutOfStock) return;
    add(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await toggleWishlist(product.id);
    } catch (err) {
      console.error('Failed to toggle wishlist:', err);
    }
  };

  return (
    <div className="group bg-white dark:bg-[#1A1F1D] rounded-2xl border border-[#EAE6DF] dark:border-[#2A332F] hover:border-[#113932]/35 dark:hover:border-[#48A996]/40 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_28px_rgba(17,57,50,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden relative p-3">
      {/* Inset Soft-Sage Product Image Frame */}
      <div className="relative rounded-xl bg-[#E7EFEA] dark:bg-[#232C29] aspect-square overflow-hidden mb-3">
        {/* Top Floating Wishlist Heart */}
        <button
          onClick={handleToggleWishlist}
          type="button"
          className={`absolute top-2.5 end-2.5 z-20 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm border cursor-pointer ${
            isFav
              ? 'bg-[#D95D39] dark:bg-[#E56B47] text-white border-transparent'
              : 'bg-white/95 dark:bg-[#1A1F1D]/90 text-[#525855] dark:text-[#A6B0AC] hover:text-[#D95D39] border-[#EAE6DF] dark:border-[#2A332F]'
          }`}
          title={isFav ? t('wishlist.removeFromWishlist') : t('wishlist.addToCart')}
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-white stroke-white' : ''}`} />
        </button>

        {/* Stock Status Pill */}
        {isOutOfStock ? (
          <span className="absolute top-2.5 start-2.5 z-20 bg-[#FDECEC] dark:bg-[#321F1A] text-[#C43E3E] dark:text-[#F28C6E] text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
            <PackageX className="w-3 h-3" />
            {t('product.outOfStock')}
          </span>
        ) : isLowStock ? (
          <span className="absolute top-2.5 start-2.5 z-20 bg-[#D95D39] dark:bg-[#E56B47] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            {t('product.lowStock', { count: stock })}
          </span>
        ) : null}

        <Link
          to={`/product/${product.id}`}
          className="w-full h-full p-4 flex items-center justify-center"
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={productName || 'Product'}
              className="w-full h-full object-contain object-center dark:brightness-95 group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.onerror = null;
                setImageError(true);
              }}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 gap-1.5 select-none">
              <span className="text-4xl opacity-80">📦</span>
              <span className="text-[11px] font-medium text-[#525855] dark:text-[#A6B0AC]">{t('common.noImage')}</span>
            </div>
          )}
        </Link>
      </div>

      {/* Card Content & Details */}
      <div className="px-1 flex-1 flex flex-col justify-between">
        <div>
          {/* Product Title */}
          <Link
            to={`/product/${product.id}`}
            className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm hover:text-[#113932] dark:hover:text-[#48A996] transition-colors line-clamp-2 leading-snug min-h-[2.4rem] mb-2 block"
            title={productName}
          >
            {productName}
          </Link>

          {/* Price + Rating / Discount Row */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="font-black text-base text-[#113932] dark:text-[#48A996]">
                {formatCurrency(price)}
              </span>
              {hasDiscount && (
                <span className="text-[11px] text-[#858C88] dark:text-[#6E7874] line-through">
                  {formatCurrency(oldPrice)}
                </span>
              )}
            </div>

            {hasDiscount ? (
              <span className="bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap">
                {isRTL ? `خصم ${discountPercent}%` : `-${discountPercent}%`}
              </span>
            ) : avgRating > 0 ? (
              <div className="flex items-center gap-1 text-xs font-bold text-[#525855] dark:text-[#A6B0AC]">
                <Star className="w-3.5 h-3.5 fill-[#EAB348] text-[#EAB348]" />
                <span>{avgRating.toFixed(1)}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Add to Cart Action */}
        <button
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={`w-full py-2.5 px-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
            isOutOfStock
              ? 'bg-[#E7EFEA] dark:bg-[#232C29] text-[#858C88] cursor-not-allowed'
              : justAdded
              ? 'bg-[#1F7A5A] text-white'
              : inCartQty > 0
              ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] hover:bg-[#113932] hover:text-white'
              : 'bg-[#113932] dark:bg-[#236B5C] text-white hover:bg-[#0C2924] dark:hover:bg-[#2B806E] active:scale-[0.98]'
          }`}
        >
          {justAdded ? (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{isRTL ? 'تمت الإضافة' : 'Added'}</span>
            </>
          ) : inCartQty > 0 ? (
            <>
              <ShoppingCart className="w-4 h-4" />
              <span>
                {t('product.inCart')} ({inCartQty})
              </span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" />
              <span>{t('product.addToCart')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
