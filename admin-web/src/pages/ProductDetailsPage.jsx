import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import StoreLoader from '../components/StoreLoader';
import {
  ShoppingBag,
  Truck,
  ShieldCheck,
  Store,
  MapPin,
  Check,
  AlertCircle,
  Package,
  ArrowRight,
  ArrowLeft,
  Scale,
  Star,
  MessageSquare,
  Heart,
  Share2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
} from 'lucide-react';
import { getProductById } from '../api/productsApi';
import { getDeliveryCities, calculateDeliveryQuote } from '../api/deliveryApi';
import { getProductReviews, canReviewProduct, createReview } from '../api/reviewsApi';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { formatCurrency } from '../utils/currency';
import { getImageUrl, handleImageError } from '../utils/imageUrl';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { isAuthenticated, userRole } = useAuth();
  const { add } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Gallery & Tabs
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('description'); // 'description' | 'specs' | 'reviews'
  const [shareCopied, setShareCopied] = useState(false);

  // Variant selection
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);

  // Purchase quantity
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Delivery Quote Preview
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState(
    localStorage.getItem('user_city') || 'القاهرة'
  );
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteResult, setQuoteResult] = useState(null);

  // Reviews Engine State
  const [reviewsData, setReviewsData] = useState(null);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [canReviewInfo, setCanReviewInfo] = useState({ canReview: false });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState(null);

  // 1. Fetch Product
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    getProductById(id)
      .then((res) => {
        if (isMounted) {
          const prod = res.data;
          setProduct(prod);
          setSelectedImageIndex(0);
          setQuantity(1);
          const vars = Array.isArray(prod?.variants) ? prod.variants : [];
          const firstColor = vars.find((v) => v.color)?.color || null;
          const firstSize = vars.find((v) => v.size)?.size || null;
          setSelectedColor(firstColor);
          setSelectedSize(firstSize);
        }
      })
      .catch((err) => {
        console.error('Failed to load product', err);
        if (isMounted) {
          setError(t('product.loadError'));
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id, t]);

  // 2. Fetch Supported Cities
  useEffect(() => {
    getDeliveryCities()
      .then((res) => {
        if (Array.isArray(res.data)) {
          setCities(res.data);
        }
      })
      .catch((err) => console.warn('Failed to load cities', err));
  }, []);

  // 3. Fetch Delivery Quote
  useEffect(() => {
    if (!product || !selectedCity) return;
    let isMounted = true;
    setQuoteLoading(true);

    calculateDeliveryQuote({
      items: [{ productId: product.id, quantity }],
      deliveryMethod: 'Courier',
      city: selectedCity,
      destinationCity: selectedCity,
    })
      .then((res) => {
        if (isMounted) setQuoteResult(res.data);
      })
      .catch((err) => {
        console.warn('Failed to quote delivery', err);
        if (isMounted) setQuoteResult(null);
      })
      .finally(() => {
        if (isMounted) setQuoteLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [product, selectedCity, quantity]);

  // 4. Fetch Reviews & Eligibility
  const loadReviews = useCallback(async () => {
    if (!id) return;
    setReviewsLoading(true);
    try {
      const res = await getProductReviews(id);
      setReviewsData(res.data);
    } catch (e) {
      console.warn('Failed to load reviews', e);
    } finally {
      setReviewsLoading(false);
    }
  }, [id]);

  const checkEligibility = useCallback(async () => {
    if (!id || !isAuthenticated || userRole !== 'Buyer') {
      setCanReviewInfo({ canReview: false });
      return;
    }
    try {
      const res = await canReviewProduct(id);
      setCanReviewInfo(res.data);
    } catch {
      setCanReviewInfo({ canReview: false });
    }
  }, [id, isAuthenticated, userRole]);

  useEffect(() => {
    loadReviews();
    checkEligibility();
  }, [loadReviews, checkEligibility]);

  const variants = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product]
  );
  const uniqueColors = useMemo(
    () => Array.from(new Set(variants.map((v) => v.color).filter(Boolean))),
    [variants]
  );
  const uniqueSizes = useMemo(
    () => Array.from(new Set(variants.map((v) => v.size).filter(Boolean))),
    [variants]
  );
  const activeVariant = useMemo(() => {
    if (variants.length === 0) return null;
    return (
      variants.find(
        (v) =>
          (!selectedColor || v.color === selectedColor) &&
          (!selectedSize || v.size === selectedSize)
      ) || variants[0]
    );
  }, [variants, selectedColor, selectedSize]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (submittingReview) return;
    if (!reviewComment.trim()) {
      setReviewFeedback({
        type: 'error',
        text: isRTL ? 'يرجى كتابة تعليق على تجربتك' : 'Please write a review comment',
      });
      return;
    }

    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      await createReview({
        productId: Number(id),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewFeedback({
        type: 'success',
        text: t('product.reviewSuccess'),
      });
      setReviewComment('');
      await loadReviews();
      await checkEligibility();
    } catch (err) {
      console.error('Failed to submit review', err);
      setReviewFeedback({
        type: 'error',
        text: err?.response?.data?.error || err?.response?.data?.message || t('common.error'),
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return <StoreLoader />;
  }

  if (error || !product) {
    return (
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-12 text-center max-w-lg mx-auto my-12 border border-[#EAE6DF] dark:border-[#2A332F] shadow-sm space-y-4">
        <AlertCircle className="w-16 h-16 text-[#C43E3E] mx-auto" />
        <h2 className="text-xl font-bold text-[#181A18] dark:text-[#F6F4EF]">
          {error || t('product.loadError')}
        </h2>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#113932] dark:bg-[#236B5C] text-white rounded-full font-bold text-sm"
        >
          {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{isRTL ? 'العودة للرئيسية' : 'Back to Home'}</span>
        </Link>
      </div>
    );
  }

  const price = Number(activeVariant?.priceOverride || product.price) || 0;
  const oldPrice = Number(product.oldPrice) || 0;
  const stock = Number(activeVariant?.stock ?? product.stock) || 0;
  const hasDiscount = oldPrice > price;
  const savingsAmount = hasDiscount ? Math.round(oldPrice - price) : 0;
  const discountPercent = hasDiscount ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
  const isOutOfStock = stock <= 0;

  const images =
    Array.isArray(product.imageUrls) && product.imageUrls.length > 0 ? product.imageUrls : [];
  const mainImageUrl =
    images.length > 0 ? getImageUrl(images[selectedImageIndex] || images[0]) : null;

  const handleAddToCart = () => {
    if (!isAuthenticated) {
      navigate('/register', { state: { from: location } });
      return;
    }
    if (isOutOfStock) return;
    add(activeVariant ? { ...product, variantId: activeVariant.id, price } : product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  };

  const handleBuyNow = () => {
    if (!isAuthenticated) {
      navigate('/register', { state: { from: location } });
      return;
    }
    if (isOutOfStock) return;
    navigate('/checkout', {
      state: {
        buyNowItem: {
          product: activeVariant ? { ...product, variantId: activeVariant.id, price } : product,
          quantity,
        },
      },
    });
  };

  const isFav = isWishlisted(product?.id);
  const handleToggleWishlist = async () => {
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

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: window.location.href });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 1600);
      }
    } catch {
      // Ignored
    }
  };

  const avgRating = Number(reviewsData?.averageRating || 0);
  const totalReviews = reviewsData?.totalReviews || 0;
  const BreadcrumbSep = isRTL ? ChevronLeft : ChevronRight;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Clean Breadcrumb Bar */}
      <nav className="flex items-center gap-2 text-xs text-[#525855] dark:text-[#A6B0AC] py-1 flex-wrap">
        <Link to="/" className="hover:text-[#113932] dark:hover:text-[#48A996] transition-colors">
          {t('nav.home')}
        </Link>
        <BreadcrumbSep className="w-3.5 h-3.5 opacity-60" />
        {product.categoryName && (
          <>
            <span className="text-[#525855] dark:text-[#A6B0AC]">{product.categoryName}</span>
            <BreadcrumbSep className="w-3.5 h-3.5 opacity-60" />
          </>
        )}
        <span className="text-[#181A18] dark:text-[#F6F4EF] font-bold truncate max-w-xs">
          {product.name}
        </span>
      </nav>

      {/* Main 2-Column Editorial Product Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Column 1: Gallery Stage (6 cols) */}
        <div className="lg:col-span-6 space-y-3.5">
          <div className="relative aspect-[4/3] sm:aspect-square rounded-3xl bg-[#E7EFEA] dark:bg-[#232C29] border border-[#DCE7E3] dark:border-[#2A332F] overflow-hidden flex items-center justify-center">
            {/* Discount Pill (Start) */}
            {hasDiscount && (
              <span className="absolute top-4 start-4 z-10 bg-[#D95D39] dark:bg-[#E56B47] text-white text-xs font-extrabold px-3 py-1 rounded-full shadow-sm">
                {isRTL ? `خصم ${discountPercent}%` : `${discountPercent}% OFF`}
              </span>
            )}

            {/* Floating Share & Wishlist Buttons (End) */}
            <div className="absolute top-4 end-4 z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                title={isRTL ? 'مشاركة' : 'Share'}
                className="w-9 h-9 rounded-full bg-white/95 dark:bg-[#1A1F1D]/90 border border-[#EAE6DF] dark:border-[#2A332F] text-[#181A18] dark:text-[#F6F4EF] hover:text-[#113932] flex items-center justify-center shadow-sm transition-all cursor-pointer"
              >
                {shareCopied ? <Check className="w-4 h-4 text-[#1F7A5A]" /> : <Share2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleWishlist}
                title={isFav ? t('wishlist.removeFromWishlist') : t('wishlist.title')}
                className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-sm transition-all cursor-pointer ${
                  isFav
                    ? 'bg-[#D95D39] dark:bg-[#E56B47] border-transparent text-white'
                    : 'bg-white/95 dark:bg-[#1A1F1D]/90 border-[#EAE6DF] dark:border-[#2A332F] text-[#181A18] dark:text-[#F6F4EF] hover:text-[#D95D39]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-white stroke-white' : ''}`} />
              </button>
            </div>

            {mainImageUrl ? (
              <img
                src={mainImageUrl}
                alt={product.name}
                onError={handleImageError}
                className="w-full h-full object-contain p-8 dark:brightness-95 transition-all duration-300"
              />
            ) : (
              <div className="text-center text-[#858C88]">
                <Package className="w-16 h-16 mx-auto mb-2 opacity-60" />
                <span className="text-xs">{t('common.noImage')}</span>
              </div>
            )}
          </div>

          {/* 4-Column Thumbnails Strip */}
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {images.slice(0, 8).map((img, idx) => {
                const thumbUrl = getImageUrl(img);
                const isSelected = selectedImageIndex === idx;
                return (
                  <button
                    key={`thumb-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`aspect-square rounded-2xl bg-[#E7EFEA] dark:bg-[#232C29] p-2 border-2 overflow-hidden transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#113932] dark:border-[#48A996] shadow-sm'
                        : 'border-transparent hover:border-[#B6CEC6] dark:hover:border-[#2E3A36] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={thumbUrl}
                      alt=""
                      onError={handleImageError}
                      className="w-full h-full object-contain dark:brightness-95"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Curated Buy Box Card (6 cols) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-sm p-6 sm:p-7 space-y-5">
          {/* Seller Verified Pill + Rating */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {product.sellerId ? (
              <Link
                to={`/store/${product.sellerId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-bold hover:opacity-90 transition-opacity"
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>{product.sellerName || (isRTL ? 'متجر موثق' : 'Verified Store')}</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-bold">
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>{product.sellerName || (isRTL ? 'متجر موثق' : 'Verified Store')}</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] cursor-pointer"
            >
              <Star className="w-4 h-4 fill-[#EAB348] text-[#EAB348]" />
              <span>{avgRating > 0 ? avgRating.toFixed(1) : '—'}</span>
              <span className="text-[#858C88] dark:text-[#A6B0AC] font-medium">
                ({t('product.ratingsCount', { count: totalReviews })})
              </span>
            </button>
          </div>

          {/* Product Title & Category Subtitle */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#181A18] dark:text-[#F6F4EF] leading-snug">
              {product.name}
            </h1>
            {product.categoryName && (
              <p className="text-xs sm:text-sm text-[#525855] dark:text-[#A6B0AC] mt-1">
                {product.categoryName}
                {product.dispatchCity ? ` • ${product.dispatchCity}` : ''}
              </p>
            )}
          </div>

          {/* Price + Savings Pill + In-Stock Pill */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-2xl sm:text-3xl font-black text-[#113932] dark:text-[#48A996]">
                {formatCurrency(price)}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-sm text-[#858C88] dark:text-[#6E7874] line-through">
                    {formatCurrency(oldPrice)}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] text-xs font-extrabold">
                    {isRTL ? `وفّر ${formatCurrency(savingsAmount)}` : `Save ${formatCurrency(savingsAmount)}`}
                  </span>
                </>
              )}
            </div>

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                isOutOfStock
                  ? 'bg-[#FDECEC] dark:bg-[#321F1A] text-[#C43E3E] dark:text-[#F28C6E]'
                  : 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
              }`}
            >
              {isOutOfStock ? t('product.outOfStock') : t('product.inStock')}
            </span>
          </div>

          <hr className="border-[#EAE6DF] dark:border-[#2A332F]" />

          {/* Variant Selectors (Colors & Sizes) */}
          {uniqueColors.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] block">
                {isRTL ? `اللون: ${selectedColor || ''}` : `Color: ${selectedColor || ''}`}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {uniqueColors.map((col) => {
                  const active = selectedColor === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedColor(col)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#113932] dark:bg-[#236B5C] text-white border-[#113932] dark:border-[#236B5C]'
                          : 'bg-[#F6F4EF] dark:bg-[#141918] text-[#181A18] dark:text-[#A6B0AC] border-[#EAE6DF] dark:border-[#2A332F]'
                      }`}
                    >
                      {col}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {uniqueSizes.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] block">
                {isRTL ? 'المقاس' : 'Size'}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {uniqueSizes.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`min-w-[46px] px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#113932] dark:bg-[#236B5C] text-white border-[#113932] dark:border-[#236B5C]'
                          : 'bg-white dark:bg-[#141918] text-[#181A18] dark:text-[#A6B0AC] border-[#EAE6DF] dark:border-[#2A332F]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Row: Buy Now (Terracotta) + Add to Cart (Forest) + Quantity Stepper */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={isOutOfStock}
              className="flex-1 min-w-[130px] h-12 px-5 rounded-full bg-[#D95D39] hover:bg-[#BF4B29] dark:bg-[#E56B47] dark:hover:bg-[#ED7E5D] text-white font-bold text-sm transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              {t('product.buyNow')}
            </button>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              className={`flex-1 min-w-[150px] h-12 px-5 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer ${
                addedFeedback
                  ? 'bg-[#1F7A5A] text-white'
                  : 'bg-[#113932] hover:bg-[#0C2924] dark:bg-[#236B5C] dark:hover:bg-[#2B806E] text-white'
              }`}
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{isRTL ? 'تمت الإضافة' : 'Added!'}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t('product.addToCart')}</span>
                </>
              )}
            </button>

            {!isOutOfStock && (
              <div className="h-12 px-2 rounded-full border border-[#EAE6DF] dark:border-[#2A332F] bg-[#F6F4EF] dark:bg-[#141918] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-[#181A18] dark:text-[#F6F4EF] hover:bg-white dark:hover:bg-[#232C29] disabled:opacity-40 cursor-pointer"
                >
                  −
                </button>
                <span className="min-w-[24px] text-center font-extrabold text-sm text-[#181A18] dark:text-[#F6F4EF]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(stock, q + 1))}
                  disabled={quantity >= stock}
                  className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-[#113932] dark:text-[#48A996] hover:bg-white dark:hover:bg-[#232C29] disabled:opacity-40 cursor-pointer"
                >
                  +
                </button>
              </div>
            )}
          </div>

          {/* Delivery Quote Strip */}
          <div className="rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-[#181A18] dark:text-[#F6F4EF] flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
                <span>{isRTL ? 'الشحن عبر بوسطة إلى:' : 'Bosta Shipping to:'}</span>
              </span>
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  localStorage.setItem('user_city', e.target.value);
                }}
                className="bg-white dark:bg-[#1A1F1D] border border-[#EAE6DF] dark:border-[#2A332F] rounded-lg px-2.5 py-1 text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] outline-none"
              >
                {cities.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city}
                  </option>
                ))}
                {cities.length === 0 && (
                  <option value="القاهرة">{isRTL ? 'القاهرة' : 'Cairo'}</option>
                )}
              </select>
            </div>
            {quoteLoading ? (
              <div className="text-[11px] text-[#858C88] animate-pulse">
                {isRTL ? 'جاري حساب تكلفة الشحن...' : 'Calculating delivery fee...'}
              </div>
            ) : quoteResult ? (
              <div className="flex items-center justify-between text-[11px] text-[#525855] dark:text-[#A6B0AC]">
                <span>
                  {isRTL ? 'التكلفة:' : 'Fee:'}{' '}
                  <strong className="text-[#113932] dark:text-[#48A996]">
                    {formatCurrency(quoteResult.totalDeliveryCost)}
                  </strong>
                </span>
                <span>
                  {isRTL
                    ? `الوصول خلال ${quoteResult.parcels?.[0]?.etaMinDays || 1}–${quoteResult.parcels?.[0]?.etaMaxDays || 3} أيام`
                    : `${quoteResult.parcels?.[0]?.etaMinDays || 1}–${quoteResult.parcels?.[0]?.etaMaxDays || 3} business days`}
                </span>
              </div>
            ) : null}
          </div>

          {/* Trust Footer Bar inside Buy Box */}
          <div className="pt-2 border-t border-[#EAE6DF] dark:border-[#2A332F] flex flex-wrap items-center justify-between gap-3 text-xs text-[#525855] dark:text-[#A6B0AC]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Truck className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
              <span>{isRTL ? 'توصيل سريع عبر بوسطة' : 'Fast delivery via Bosta'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <RotateCcw className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
              <span>{isRTL ? 'استرجاع مجاني 14 يوم' : 'Free 14-day returns'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Tabbed Card: Description | Specs | Reviews */}
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-sm overflow-hidden">
        <div className="flex items-center gap-6 px-6 sm:px-8 border-b border-[#EAE6DF] dark:border-[#2A332F] overflow-x-auto">
          {[
            { key: 'description', label: t('product.description') },
            { key: 'specs', label: isRTL ? 'المواصفات' : 'Specifications' },
            {
              key: 'reviews',
              label: `${t('product.customerReviews')} (${totalReviews})`,
            },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative py-4 text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-[#181A18] dark:text-[#F6F4EF]'
                    : 'text-[#858C88] dark:text-[#A6B0AC] hover:text-[#181A18] dark:hover:text-[#F6F4EF]'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#D95D39] dark:bg-[#E56B47] rounded-t-full" />
                )}
              </button>
            );
          })}
        </div>

        <div className="p-6 sm:p-8">
          {/* Tab 1: Description */}
          {activeTab === 'description' && (
            <p className="text-sm text-[#525855] dark:text-[#A6B0AC] leading-relaxed whitespace-pre-line">
              {product.description ||
                (isRTL ? 'لا يوجد وصف متاح للمنتج.' : 'No description available for this product.')}
            </p>
          )}

          {/* Tab 2: Specs */}
          {activeTab === 'specs' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] flex items-center gap-3">
                <Store className="w-5 h-5 text-[#113932] dark:text-[#48A996]" />
                <div>
                  <span className="text-xs text-[#858C88] block">{t('product.seller')}</span>
                  <strong className="text-[#181A18] dark:text-[#F6F4EF]">
                    {product.sellerName || (isRTL ? 'تاجر موثق' : 'Verified Seller')}
                  </strong>
                </div>
              </div>

              {product.dispatchCity && (
                <div className="p-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] flex items-center gap-3">
                  <MapPin className="w-5 h-5 text-[#113932] dark:text-[#48A996]" />
                  <div>
                    <span className="text-xs text-[#858C88] block">{t('product.sellerCity')}</span>
                    <strong className="text-[#181A18] dark:text-[#F6F4EF]">
                      {product.dispatchCity}
                    </strong>
                  </div>
                </div>
              )}

              {product.weightGrams > 0 && (
                <div className="p-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] flex items-center gap-3">
                  <Scale className="w-5 h-5 text-[#113932] dark:text-[#48A996]" />
                  <div>
                    <span className="text-xs text-[#858C88] block">{t('product.weight')}</span>
                    <strong className="text-[#181A18] dark:text-[#F6F4EF]">
                      {t('product.weightGrams', { count: product.weightGrams })}
                    </strong>
                  </div>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#113932] dark:text-[#48A996]" />
                <div>
                  <span className="text-xs text-[#858C88] block">
                    {isRTL ? 'المعاينة قبل الدفع' : 'Inspection Policy'}
                  </span>
                  <strong className="text-[#181A18] dark:text-[#F6F4EF]">
                    {isRTL ? 'متاح فحص المنتج عند الاستلام' : 'Open-box inspection allowed'}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Verified Reviews */}
          {activeTab === 'reviews' && (
            <div className="space-y-6">
              {canReviewInfo?.canReview && (
                <div className="bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] rounded-2xl p-5 space-y-3">
                  <h3 className="font-extrabold text-xs text-[#181A18] dark:text-[#F6F4EF] flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#D95D39]" />
                    <span>
                      {isRTL
                        ? 'أنت مؤهل لتقييم هذا المنتج (طلب مستلم):'
                        : 'You are eligible to review this delivered item:'}
                    </span>
                  </h3>

                  {reviewFeedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold ${
                        reviewFeedback.type === 'success'
                          ? 'bg-[#E6F4EE] dark:bg-[#172E26] text-[#1F7A5A] dark:text-[#34B387]'
                          : 'bg-[#FDECEC] dark:bg-[#321F1A] text-[#C43E3E] dark:text-[#F28C6E]'
                      }`}
                    >
                      {reviewFeedback.text}
                    </div>
                  )}

                  <form onSubmit={handleSubmitReview} className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          type="button"
                          key={`rate-star-${star}`}
                          onClick={() => setReviewRating(star)}
                          className="p-1 hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              star <= reviewRating
                                ? 'fill-[#EAB348] text-[#EAB348]'
                                : 'text-[#CBD5E1] dark:text-[#2A332F]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder={t('product.commentPlaceholder')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE6DF] dark:border-[#2A332F] text-xs text-[#181A18] dark:text-[#F6F4EF] bg-white dark:bg-[#1A1F1D] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                    />

                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="px-6 py-2.5 bg-[#113932] dark:bg-[#236B5C] hover:bg-[#0C2924] text-white font-bold text-xs rounded-full disabled:opacity-50 cursor-pointer"
                    >
                      {submittingReview ? t('product.submittingReview') : t('product.submitReview')}
                    </button>
                  </form>
                </div>
              )}

              {reviewsLoading ? (
                <div className="py-6 text-center text-xs text-[#858C88]">{t('common.loading')}</div>
              ) : reviewsData?.reviews && reviewsData.reviews.length > 0 ? (
                <div className="divide-y divide-[#EAE6DF] dark:divide-[#2A332F]">
                  {reviewsData.reviews.map((rev) => {
                    const revDate = rev.createdAt
                      ? new Date(rev.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })
                      : '';
                    return (
                      <div key={`rev-${rev.id}`} className="py-4 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center font-bold text-xs">
                              {rev.buyerName ? rev.buyerName.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <span className="font-bold text-[#181A18] dark:text-[#F6F4EF]">
                              {rev.buyerName}
                            </span>
                            <span className="text-[10px] bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              {t('product.verifiedBuyer')}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#858C88]">{revDate}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((st) => (
                            <Star
                              key={`star-item-${rev.id}-${st}`}
                              className={`w-3.5 h-3.5 ${
                                st <= rev.rating
                                  ? 'fill-[#EAB348] text-[#EAB348]'
                                  : 'text-[#E4E1D8] dark:text-[#2A332F]'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs sm:text-sm text-[#525855] dark:text-[#A6B0AC] leading-relaxed">
                          {rev.comment}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-[#858C88] bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl">
                  {t('product.noReviewsYet')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
