import React, { useState, useEffect, useContext, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
  ToastAndroid,
  Alert,
  Share,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { getProductById, getAllProducts } from '../../api/productsApi';
import {
  getProductReviews,
  getReviewEligibility,
  deleteReview,
  reportReview,
} from '../../api/reviewsApi';
import ReviewModal from '../../components/ReviewModal';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import { CartContext } from '../../context/CartContext';
import { AuthContext } from '../../context/AuthContext';
import { useWishlist } from '../../context/WishlistContext';
import ProductCard from '../../components/ProductCard';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const COLOR_HEX_MAP = {
  black: '#181A18',
  أسود: '#181A18',
  اسود: '#181A18',
  white: '#FAF9F6',
  أبيض: '#FAF9F6',
  ابيض: '#FAF9F6',
  ivory: '#EDEAE0',
  عاجي: '#EDEAE0',
  'عاجي طبيعي': '#EDEAE0',
  beige: '#E6DCCB',
  بيج: '#E6DCCB',
  green: '#113932',
  أخضر: '#113932',
  اخضر: '#113932',
  زيتي: '#3A5A40',
  olive: '#3A5A40',
  navy: '#1B2A4A',
  كحلي: '#1B2A4A',
  blue: '#2563EB',
  أزرق: '#2563EB',
  ازرق: '#2563EB',
  red: '#C43E3E',
  أحمر: '#C43E3E',
  احمر: '#C43E3E',
  burgundy: '#6B1D2A',
  نبيتي: '#6B1D2A',
  brown: '#6B4423',
  بني: '#6B4423',
  gray: '#858C88',
  grey: '#858C88',
  رمادي: '#858C88',
  رصاصي: '#858C88',
  gold: '#D99B26',
  ذهبي: '#D99B26',
  pink: '#E89EB8',
  وردي: '#E89EB8',
  بينك: '#E89EB8',
  orange: '#D95D39',
  برتقالي: '#D95D39',
};

const resolveSwatchHex = (colorLabel) => {
  if (!colorLabel) return '#858C88';
  const normalized = String(colorLabel).trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(normalized)) return normalized;
  if (COLOR_HEX_MAP[normalized]) return COLOR_HEX_MAP[normalized];
  for (const [key, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (normalized.includes(key)) return hex;
  }
  return '#113932';
};

export default function ProductDetailsScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const isRTL = i18n?.language?.startsWith('ar');
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const galleryHeight = Math.min(Math.round(screenWidth * 0.96), 410);

  const { getQuantity, setQuantity } = useContext(CartContext);
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { userId } = useContext(AuthContext);

  const initialProduct = route?.params?.product || null;
  const productId = route?.params?.productId || initialProduct?.id;
  const isFav = isWishlisted(productId);

  const handleToggleWishlist = async () => {
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    try {
      await toggleWishlist(productId);
    } catch (err) {
      console.warn('Failed to toggle wishlist:', err);
    }
  };

  const [product, setProduct] = useState(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState(false);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const galleryListRef = useRef(null);
  const [selectedQty, setSelectedQty] = useState(1);
  const [activeTab, setActiveTab] = useState('description'); // 'description' | 'specs' | 'reviews'
  const [descExpanded, setDescExpanded] = useState(false);
  const [isDescTruncated, setIsDescTruncated] = useState(false);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [reviewsData, setReviewsData] = useState(null);
  const [, setLoadingReviews] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [eligibilityData, setEligibilityData] = useState(null);
  const [editingReview, setEditingReview] = useState(null);
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewSort, setReviewSort] = useState('newest');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState(null);

  const fetchDetails = useCallback(async () => {
    if (!productId) {
      setError(true);
      setLoading(false);
      return;
    }
    try {
      setError(false);
      if (!product) {
        setLoading(true);
      }
      const res = await getProductById(productId);
      if (res.data) {
        setProduct(res.data);
        setActiveImageIndex(0);
      }
    } catch (err) {
      console.error('Failed to load product details', err);
      if (!product) {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }, [productId]);

  const fetchReviews = useCallback(async (pageOverride, sortOverride) => {
    if (!productId) return;
    try {
      setLoadingReviews(true);
      const targetPage = pageOverride ?? reviewPage;
      const targetSort = sortOverride ?? reviewSort;
      const res = await getProductReviews(productId, targetPage, 5, targetSort);
      setReviewsData(res?.data);
    } catch {
      // ignore
    } finally {
      setLoadingReviews(false);
    }
  }, [productId, reviewPage, reviewSort]);

  const checkCanReview = useCallback(async () => {
    if (!productId) return;
    try {
      const res = await getReviewEligibility(productId);
      setEligibilityData(res?.data || null);
      setCanReview(res?.data?.canReview === true);
    } catch {
      setEligibilityData(null);
      setCanReview(false);
    }
  }, [productId]);

  const handleDeleteOwnReview = (reviewId) => {
    Alert.alert(t('product.deleteReview'), t('product.deleteReviewConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteReview(reviewId);
            Alert.alert(t('common.completed'), t('product.reviewDeletedSuccess'));
            setReviewPage(1);
            fetchReviews(1, reviewSort);
            checkCanReview();
            fetchDetails();
          } catch (err) {
            Alert.alert(
              t('common.error'),
              err?.response?.data?.error || t('common.error')
            );
          }
        },
      },
    ]);
  };

  const handleReportReview = (reviewId) => {
    const submitReport = async (reason) => {
      try {
        await reportReview(reviewId, { reason });
        Alert.alert(t('common.completed'), t('product.reportSubmitSuccess'));
      } catch (err) {
        Alert.alert(
          t('common.error'),
          err?.response?.data?.error || t('common.error')
        );
      }
    };

    Alert.alert(t('product.reportReviewTitle'), '', [
      {
        text: t('product.reportReasonSpam'),
        onPress: () => submitReport(t('product.reportReasonSpam')),
      },
      {
        text: t('product.reportReasonAbuse'),
        onPress: () => submitReport(t('product.reportReasonAbuse')),
      },
      {
        text: t('product.reportReasonFake'),
        onPress: () => submitReport(t('product.reportReasonFake')),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      fetchReviews();
      checkCanReview();
    });
  }, [fetchReviews, checkCanReview]);

  useEffect(() => {
    Promise.resolve().then(() => {
      fetchDetails();
    });
  }, [fetchDetails]);

  // Initialize selected variant when product variants load
  useEffect(() => {
    if (product?.variants && product.variants.length > 0) {
      const available = product.variants.find((v) => (v.stock || 0) > 0) || product.variants[0];
      Promise.resolve().then(() => {
        setSelectedVariant((prev) => (prev ? prev : available));
      });
    }
  }, [product?.variants]);

  const cartQty = product?.id != null ? getQuantity(product.id, selectedVariant?.id) : 0;

  useEffect(() => {
    Promise.resolve().then(() => {
      if (cartQty > 0) {
        setSelectedQty(cartQty);
      } else if ((selectedVariant ? selectedVariant.stock : product?.stock) > 0 && selectedQty < 1) {
        setSelectedQty(1);
      }
    });
  }, [cartQty, product?.stock, selectedVariant, selectedQty]);

  // Fetch similar products from the same category
  useEffect(() => {
    let isMounted = true;
    const fetchSimilar = async () => {
      if (!product?.categoryId) return;
      try {
        const res = await getAllProducts({
          categoryId: product.categoryId,
          pageSize: 10,
        });
        const list = Array.isArray(res.data) ? res.data : [];
        if (isMounted) {
          setSimilarProducts(list.filter((item) => item.id !== product.id));
        }
      } catch (err) {
        console.error('Failed to load similar products', err);
      }
    };

    fetchSimilar();
    return () => {
      isMounted = false;
    };
  }, [product?.id, product?.categoryId]);

  // Extract distinct colors and sizes from variants
  const productVariants = product?.variants;
  const variantColors = useMemo(() => {
    if (!Array.isArray(productVariants)) return [];
    const seen = new Set();
    const list = [];
    for (const v of productVariants) {
      if (v.color && !seen.has(v.color)) {
        seen.add(v.color);
        list.push(v.color);
      }
    }
    return list;
  }, [productVariants]);

  const variantSizes = useMemo(() => {
    if (!Array.isArray(productVariants)) return [];
    const seen = new Set();
    const list = [];
    for (const v of productVariants) {
      if (v.size && !seen.has(v.size)) {
        seen.add(v.size);
        list.push(v.size);
      }
    }
    return list;
  }, [productVariants]);

  const handleSelectColor = (colorVal) => {
    if (!Array.isArray(product?.variants)) return;
    const exact =
      product.variants.find(
        (v) => v.color === colorVal && (!selectedVariant?.size || v.size === selectedVariant.size)
      ) || product.variants.find((v) => v.color === colorVal);
    if (exact) setSelectedVariant(exact);
  };

  const handleSelectSize = (sizeVal) => {
    if (!Array.isArray(product?.variants)) return;
    const exact =
      product.variants.find(
        (v) => v.size === sizeVal && (!selectedVariant?.color || v.color === selectedVariant.color)
      ) || product.variants.find((v) => v.size === sizeVal);
    if (exact) setSelectedVariant(exact);
  };

  // Loading Skeleton
  if (loading && !product) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.softSurface} />
        <View style={{ width: screenWidth, height: galleryHeight, backgroundColor: colors.softSurface }} />
        <View style={styles.skeletonSheet}>
          <View style={[styles.skeletonLine, { width: 140, height: 24, marginBottom: 12 }]} />
          <View style={[styles.skeletonLine, { width: '82%', height: 22, marginBottom: 8 }]} />
          <View style={[styles.skeletonLine, { width: '55%', height: 18, marginBottom: 16 }]} />
          <View style={[styles.skeletonLine, { width: '100%', height: 84 }]} />
        </View>
      </View>
    );
  }

  // Error State
  if (error || !product) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.screenBg} />
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.discount} />
        <Text style={styles.errorText}>{t('product.loadError')}</Text>
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={fetchDetails}
          style={styles.retryBtn}
        >
          <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const rawImages = Array.isArray(product.imageUrls)
    ? product.imageUrls.map((u) => getImageUrl(u)).filter(Boolean)
    : [];
  const effectivePrice =
    selectedVariant?.priceOverride != null
      ? selectedVariant.priceOverride
      : Number(product.price) || 0;
  const stock = selectedVariant
    ? typeof selectedVariant.stock === 'number'
      ? selectedVariant.stock
      : 0
    : typeof product.stock === 'number'
      ? product.stock
      : 0;
  const isOutOfStock = stock <= 0;
  const isLowStock = stock > 0 && stock <= 5;

  const hasRealDiscount =
    typeof product.oldPrice === 'number' &&
    typeof effectivePrice === 'number' &&
    product.oldPrice > effectivePrice &&
    effectivePrice > 0;

  const discountPercent = hasRealDiscount
    ? typeof product.discountPercent === 'number' && product.discountPercent > 0
      ? product.discountPercent
      : Math.round(((product.oldPrice - effectivePrice) / product.oldPrice) * 100)
    : null;

  const categoryKey = product.categoryKey || '';
  const categoryLabel = categoryKey
    ? t(`categories.${categoryKey}`, { defaultValue: categoryKey })
    : '';
  const descriptionText = product.description || '';
  const showReadMoreToggle = isDescTruncated || descriptionText.length > 220;

  const ratingAvg = Number(
    reviewsData?.ratingAverage ??
      reviewsData?.averageRating ??
      product.averageRating ??
      product.ratingAverage ??
      0
  );
  const reviewsCount = Number(
    reviewsData?.totalReviews ??
      reviewsData?.ratingCount ??
      product.reviewsCount ??
      product.ratingCount ??
      0
  );

  const handleShare = async () => {
    try {
      await Share.share({
        message: t('product.shareProductMessage', {
          name: product.name,
          price: formatCurrency(effectivePrice),
          defaultValue: `${product.name} - ${formatCurrency(effectivePrice)}`,
        }),
      });
    } catch {
      // ignore cancelled share
    }
  };

  const handleQtyDecrease = () => {
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    if (isOutOfStock) return;
    if (cartQty > 0) {
      const next = cartQty - 1;
      setQuantity(product, next, selectedVariant);
      setSelectedQty(Math.max(1, next));
    } else {
      setSelectedQty((prev) => Math.max(1, prev - 1));
    }
  };

  const handleQtyIncrease = () => {
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    if (isOutOfStock) return;
    const current = cartQty > 0 ? cartQty : selectedQty;
    if (current >= stock) return;
    const next = Math.min(stock, current + 1);
    setSelectedQty(next);
    if (cartQty > 0) {
      setQuantity(product, next, selectedVariant);
    }
  };

  const handleAddToCart = () => {
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    if (isOutOfStock) return;
    const qtyToAdd = Math.min(stock, Math.max(1, selectedQty));
    setQuantity(product, qtyToAdd, selectedVariant);
    if (Platform.OS === 'android') {
      ToastAndroid.show(t('cart.addedToast'), ToastAndroid.SHORT);
    }
  };

  const handleBuyNow = () => {
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    if (isOutOfStock) return;
    const qty = Math.min(stock, Math.max(1, selectedQty));
    navigation.navigate('Checkout', {
      buyNowItem: {
        product,
        selectedVariant,
        quantity: qty,
      },
    });
  };

  const effectiveQty = isOutOfStock
    ? 0
    : Math.min(stock, Math.max(1, cartQty > 0 ? cartQty : selectedQty));
  const lineTotal = (Number(effectivePrice) || 0) * (effectiveQty || 1);

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.softSurface}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── 1. Soft Sage / Forest-Gradient Hero Image Gallery ─── */}
        <LinearGradient
          colors={isDark ? ['#1D2623', '#151B19'] : [colors.softSurface, colors.softSurface]}
          style={[styles.heroGallery, { width: screenWidth, height: galleryHeight }]}
        >
          {/* Floating Back + Share & Heart Controls */}
          <View
            style={[
              styles.floatingTopBar,
              {
                top: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 4,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('common.back', 'رجوع')}
              onPress={() => navigation.goBack()}
              style={styles.floatingCircleBtn}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name={isRTL ? 'arrow-right' : 'arrow-left'}
                size={21}
                color={colors.textPrimary}
              />
            </TouchableOpacity>

            <View style={[styles.floatingEndGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={t('common.share', 'مشاركة')}
                onPress={handleShare}
                style={styles.floatingCircleBtn}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.textPrimary} />
              </TouchableOpacity>

              <AnimatedPressable
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={isFav ? t('wishlist.removeFromWishlist') : t('wishlist.title')}
                scaleTo={0.88}
                onPress={handleToggleWishlist}
                style={[styles.floatingCircleBtn, isFav && styles.floatingHeartActive]}
              >
                <MaterialCommunityIcons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFav ? '#FFFFFF' : colors.textPrimary}
                />
              </AnimatedPressable>
            </View>
          </View>

          {/* Swipeable Product Images */}
          {rawImages.length > 0 ? (
            <FlatList
              ref={galleryListRef}
              data={rawImages}
              horizontal
              initialNumToRender={2}
              maxToRenderPerBatch={2}
              windowSize={3}
              removeClippedSubviews={Platform.OS === 'android'}
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(uri, idx) => `${uri}-${idx}`}
              getItemLayout={(_, index) => ({
                length: screenWidth,
                offset: screenWidth * index,
                index,
              })}
              onMomentumScrollEnd={(e) => {
                const offsetX = e.nativeEvent.contentOffset.x;
                const idx = Math.round(offsetX / screenWidth);
                setActiveImageIndex(Math.max(0, Math.min(rawImages.length - 1, idx)));
              }}
              renderItem={({ item: uri }) => (
                <View style={[styles.gallerySlide, { width: screenWidth, height: galleryHeight }]}>
                  <Image
                    source={{ uri }}
                    style={styles.galleryImage}
                    contentFit="contain"
                    transition={150}
                    cachePolicy="memory-disk"
                  />
                </View>
              )}
            />
          ) : (
            <View style={styles.noImageBox}>
              <MaterialCommunityIcons name="image-off-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.noImageLabel}>{t('common.noImage')}</Text>
            </View>
          )}

          {/* Centered Floating Thumbnail Strip */}
          {rawImages.length > 1 && (
            <View style={styles.thumbStripOverlay}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.thumbStripContent,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {rawImages.map((uri, idx) => {
                  const isSelected = idx === activeImageIndex;
                  return (
                    <TouchableOpacity
                      key={`thumb-${uri}-${idx}`}
                      accessible={true}
                      accessibilityRole="button"
                      activeOpacity={0.85}
                      onPress={() => {
                        setActiveImageIndex(idx);
                        galleryListRef.current?.scrollToIndex?.({ index: idx, animated: true });
                      }}
                      style={[
                        styles.thumbItem,
                        isSelected && styles.thumbItemActive,
                      ]}
                    >
                      <Image
                        source={{ uri }}
                        style={styles.thumbImage}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </LinearGradient>

        {/* ─── 2. Rounded Product Details Sheet ─── */}
        <View style={styles.contentSheet}>
          <View style={styles.sheetHandle} />
          {/* Store Pill & Rating Pill Row */}
          <View style={[styles.metaBadgesRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {product.sellerName ? (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={product.sellerId ? 0.75 : 1}
                disabled={!product.sellerId}
                onPress={() => {
                  if (product.sellerId) {
                    navigation.navigate('SellerStore', {
                      sellerId: product.sellerId,
                      sellerName: product.sellerName,
                    });
                  }
                }}
                style={[styles.storePill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              >
                <Text style={styles.storePillText} numberOfLines={1}>
                  {product.sellerName}
                </Text>
                <MaterialCommunityIcons name="check" size={14} color={colors.primary} />
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.75}
              onPress={() => setActiveTab('reviews')}
              style={[styles.ratingPill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
            >
              <MaterialCommunityIcons name="star" size={15} color={colors.star} />
              <Text style={styles.ratingPillScore}>
                {ratingAvg > 0 ? ratingAvg.toFixed(1) : t('product.newBadge')}
              </Text>
              {reviewsCount > 0 && (
                <Text style={styles.ratingPillCount}>({reviewsCount})</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Product Title */}
          <Text style={[styles.productTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
            {product.name}
          </Text>

          {/* Subtitle: Category & Stock */}
          <Text style={[styles.productSubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
            {[
              categoryLabel,
              isOutOfStock
                ? t('product.outOfStock')
                : isLowStock
                  ? t('product.lowStock', { count: stock })
                  : t('product.inStock'),
            ]
              .filter(Boolean)
              .join(' • ')}
          </Text>

          {/* Price Row + Save Badge */}
          <View style={[styles.priceRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.priceGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.currentPrice}>{formatCurrency(effectivePrice)}</Text>
              {hasRealDiscount && (
                <Text style={styles.oldPrice}>{formatCurrency(product.oldPrice)}</Text>
              )}
            </View>

            {hasRealDiscount && discountPercent > 0 && (
              <View style={styles.savePill}>
                <Text style={styles.savePillText}>
                  {t('product.savePercent', {
                    percent: discountPercent,
                    defaultValue: `وفّر ${discountPercent}%`,
                  })}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.sectionDivider} />

          {/* ─── 3. Variant Selectors (Color Swatches & Size Chips) ─── */}
          {variantColors.length > 0 && (
            <View style={styles.variantBlock}>
              <View style={[styles.variantHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.variantLabel}>
                  {t('product.colorLabel', 'اللون:')}{' '}
                  <Text style={styles.variantSelectedValue}>{selectedVariant?.color || variantColors[0]}</Text>
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.swatchesRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {variantColors.map((col) => {
                  const isSelected = selectedVariant?.color === col;
                  const swatchHex = resolveSwatchHex(col);
                  return (
                    <TouchableOpacity
                      key={`color-${col}`}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={col}
                      onPress={() => handleSelectColor(col)}
                      style={[
                        styles.swatchOuter,
                        isSelected && styles.swatchOuterActive,
                      ]}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.swatchInner,
                          { backgroundColor: swatchHex },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {variantSizes.length > 0 && (
            <View style={styles.variantBlock}>
              <View style={[styles.variantHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.variantLabel}>{t('product.size', 'المقاس')}</Text>
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  onPress={() =>
                    Alert.alert(
                      t('product.sizeGuide', 'دليل المقاسات'),
                      t(
                        'product.sizeGuideDesc',
                        'المقاسات المعروضة مطابقة للمعايير القياسية. في حال التردد بين مقاسين، ننصح باختيار المقاس الأكبر.'
                      )
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Text style={styles.sizeGuideLink}>{t('product.sizeGuide', 'دليل المقاسات')}</Text>
                </TouchableOpacity>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.sizeChipsRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {variantSizes.map((sz) => {
                  const isSelected = selectedVariant?.size === sz;
                  return (
                    <TouchableOpacity
                      key={`size-${sz}`}
                      accessible={true}
                      accessibilityRole="button"
                      onPress={() => handleSelectSize(sz)}
                      style={[styles.sizeChip, isSelected && styles.sizeChipActive]}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.sizeChipText, isSelected && styles.sizeChipTextActive]}>
                        {sz}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Fallback Variant Chips if variants only use custom attributes */}
          {Array.isArray(product.variants) &&
            product.variants.length > 0 &&
            variantColors.length === 0 &&
            variantSizes.length === 0 && (
              <View style={styles.variantBlock}>
                <Text style={[styles.variantLabel, { textAlign: isRTL ? 'right' : 'left', marginBottom: 8 }]}>
                  {t('product.selectVariant')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.sizeChipsRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {product.variants.map((v) => {
                    const isSelected = selectedVariant?.id === v.id;
                    const label =
                      v.attributeName && v.attributeValue
                        ? `${v.attributeName}: ${v.attributeValue}`
                        : `#${v.id}`;
                    return (
                      <TouchableOpacity
                        key={`var-${v.id}`}
                        accessible={true}
                        accessibilityRole="button"
                        onPress={() => setSelectedVariant(v)}
                        style={[styles.sizeChip, isSelected && styles.sizeChipActive]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.sizeChipText, isSelected && styles.sizeChipTextActive]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

          {/* Compact Inline Quantity Row (when in stock) */}
          {!isOutOfStock && (
            <View style={[styles.qtyInlineRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.variantLabel}>{t('product.quantity')}</Text>
              <View style={[styles.qtyStepper, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  onPress={handleQtyDecrease}
                  disabled={effectiveQty <= 1 && cartQty === 0}
                  style={[
                    styles.qtyStepBtn,
                    { opacity: effectiveQty <= 1 && cartQty === 0 ? 0.35 : 1 },
                  ]}
                >
                  <MaterialCommunityIcons name="minus" size={16} color={colors.primary} />
                </TouchableOpacity>
                <Text style={styles.qtyStepValue}>{effectiveQty}</Text>
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  onPress={handleQtyIncrease}
                  disabled={effectiveQty >= stock}
                  style={[styles.qtyStepBtn, { opacity: effectiveQty >= stock ? 0.35 : 1 }]}
                >
                  <MaterialCommunityIcons name="plus" size={16} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ─── 4. Delivery & Free Return Trust Strip ─── */}
          <View style={[styles.trustStrip, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.trustItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <MaterialCommunityIcons name="truck-fast-outline" size={18} color={colors.primary} />
              <Text style={styles.trustText} numberOfLines={1}>
                {t('product.fastDeliveryBadge', 'توصيل سريع عبر بوسطة')}
              </Text>
            </View>

            <View style={styles.trustVerticalDivider} />

            <View style={[styles.trustItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <MaterialCommunityIcons name="sync" size={18} color={colors.primary} />
              <Text style={styles.trustText} numberOfLines={1}>
                {t('product.freeReturnBadge', 'استرجاع مجاني 14 يوم')}
              </Text>
            </View>
          </View>

          {/* ─── 5. Segmented Underline Tabs (Description | Specs | Reviews) ─── */}
          <View style={[styles.tabsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {[
              { key: 'description', label: t('product.description', 'الوصف') },
              { key: 'specs', label: t('product.specsTab', 'المواصفات') },
              {
                key: 'reviews',
                label:
                  reviewsCount > 0
                    ? `${t('product.reviewsTab', 'التقييمات')} (${reviewsCount})`
                    : t('product.reviewsTab', 'التقييمات'),
              },
            ].map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  accessible={true}
                  accessibilityRole="button"
                  onPress={() => setActiveTab(tab.key)}
                  style={styles.tabBtn}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                  {isActive && <View style={styles.tabIndicator} />}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* ─── Tab Content ─── */}
          {activeTab === 'description' && (
            <View style={styles.tabBody}>
              <Text
                numberOfLines={descExpanded ? undefined : 4}
                onTextLayout={(e) => {
                  if (e.nativeEvent?.lines?.length > 4 && !isDescTruncated) {
                    setIsDescTruncated(true);
                  }
                }}
                style={[styles.descriptionText, { textAlign: isRTL ? 'right' : 'left' }]}
              >
                {descriptionText || t('product.noDescription', product.name)}
              </Text>

              {showReadMoreToggle && (
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  onPress={() => setDescExpanded((prev) => !prev)}
                  style={{ alignSelf: isRTL ? 'flex-end' : 'flex-start', marginTop: 6 }}
                >
                  <Text style={styles.readMoreText}>
                    {descExpanded ? t('product.readLess') : t('product.readMore')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {activeTab === 'specs' && (
            <View style={styles.tabBody}>
              <View style={styles.specsCard}>
                {categoryLabel ? (
                  <View style={[styles.specRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={styles.specKey}>{t('buyer.categories')}</Text>
                    <Text style={styles.specVal}>{categoryLabel}</Text>
                  </View>
                ) : null}

                {product.sellerName ? (
                  <View style={[styles.specRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={styles.specKey}>{t('product.seller')}</Text>
                    <Text style={styles.specVal}>{product.sellerName}</Text>
                  </View>
                ) : null}

                {selectedVariant?.sku ? (
                  <View style={[styles.specRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={styles.specKey}>SKU</Text>
                    <Text style={styles.specVal}>{selectedVariant.sku}</Text>
                  </View>
                ) : null}

                <View style={[styles.specRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.specKey}>{t('product.allowInspectionTitle')}</Text>
                  <Text style={[styles.specVal, { color: colors.success }]}>
                    {product.allowInspection !== false ? t('common.active') : '—'}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {activeTab === 'reviews' && (
            <View style={styles.tabBody}>
              {/* Write / Edit Review Action Row */}
              <View style={[styles.reviewsActionRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.reviewsHeading}>
                  {reviewsCount > 0
                    ? t('product.ratingsCount', { count: reviewsCount })
                    : t('product.noReviewsYet')}
                </Text>

                {canReview ? (
                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    onPress={() => {
                      setEditingReview(null);
                      setShowReviewModal(true);
                    }}
                    style={[styles.writeReviewBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                  >
                    <MaterialCommunityIcons name="star-plus" size={15} color={colors.primary} />
                    <Text style={styles.writeReviewBtnText}>{t('product.writeReview')}</Text>
                  </TouchableOpacity>
                ) : eligibilityData?.alreadyReviewed && eligibilityData?.existingReview ? (
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 6 }}>
                    {eligibilityData.canEditExisting && (
                      <TouchableOpacity
                        accessible={true}
                        accessibilityRole="button"
                        onPress={() => {
                          setEditingReview(eligibilityData.existingReview);
                          setShowReviewModal(true);
                        }}
                        style={styles.writeReviewBtn}
                      >
                        <Text style={styles.writeReviewBtnText}>{t('product.editReview')}</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      accessible={true}
                      accessibilityRole="button"
                      onPress={() => handleDeleteOwnReview(eligibilityData.existingReview.id)}
                      style={styles.deleteReviewBtn}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={15} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              {/* Sort Pills */}
              {reviewsCount > 0 && (
                <View style={[styles.reviewSortRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  {[
                    { key: 'newest', label: t('product.sortNewest') },
                    { key: 'highest', label: t('product.sortHighest') },
                    { key: 'lowest', label: t('product.sortLowest') },
                  ].map((opt) => {
                    const active = reviewSort === opt.key;
                    return (
                      <TouchableOpacity
                        key={`sort-${opt.key}`}
                        accessible={true}
                        accessibilityRole="button"
                        onPress={() => {
                          setReviewSort(opt.key);
                          setReviewPage(1);
                        }}
                        style={[styles.reviewSortPill, active && styles.reviewSortPillActive]}
                      >
                        <Text style={[styles.reviewSortText, active && styles.reviewSortTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Reviews List */}
              {reviewsData?.reviews && reviewsData.reviews.length > 0 ? (
                <View style={{ gap: 10 }}>
                  {reviewsData.reviews.map((rev) => {
                    const isOwnReview = eligibilityData?.existingReview?.id === rev.id;
                    const reviewPhotos = Array.isArray(rev.imageUrls)
                      ? rev.imageUrls.map((u) => getImageUrl(u)).filter(Boolean)
                      : [];
                    return (
                      <View key={`rev-${rev.id}`} style={styles.reviewCard}>
                        <View style={[styles.reviewCardHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Text style={styles.reviewerName}>
                            {rev.reviewerName || rev.buyerName || t('product.verifiedBuyer')}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <View style={{ flexDirection: 'row' }}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <MaterialCommunityIcons
                                  key={`rv-s-${s}`}
                                  name={s <= rev.rating ? 'star' : 'star-outline'}
                                  size={13}
                                  color={colors.star}
                                />
                              ))}
                            </View>
                            {!isOwnReview && (
                              <TouchableOpacity
                                accessible={true}
                                accessibilityRole="button"
                                onPress={() => handleReportReview(rev.id)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <MaterialCommunityIcons
                                  name="flag-outline"
                                  size={13}
                                  color={colors.textSecondary}
                                />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>

                        {rev.comment ? (
                          <Text style={[styles.reviewComment, { textAlign: isRTL ? 'right' : 'left' }]}>
                            {rev.comment}
                          </Text>
                        ) : null}

                        {reviewPhotos.length > 0 && (
                          <View style={[styles.reviewPhotosRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                            {reviewPhotos.map((pUri, pIdx) => (
                              <Image
                                key={`rev-photo-${rev.id}-${pIdx}`}
                                source={{ uri: pUri }}
                                style={styles.reviewPhotoThumb}
                                contentFit="cover"
                                cachePolicy="memory-disk"
                              />
                            ))}
                          </View>
                        )}

                        {rev.sellerReply ? (
                          <View style={styles.sellerReplyBox}>
                            <Text style={[styles.sellerReplyLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                              {t('product.sellerReplyLabel')}
                            </Text>
                            <Text style={[styles.sellerReplyText, { textAlign: isRTL ? 'right' : 'left' }]}>
                              {rev.sellerReply}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}

                  {(reviewsData.totalPages || 1) > 1 && (
                    <View style={[styles.paginationRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <TouchableOpacity
                        accessible={true}
                        accessibilityRole="button"
                        disabled={reviewPage <= 1}
                        onPress={() => setReviewPage((p) => Math.max(1, p - 1))}
                        style={[styles.pageBtn, { opacity: reviewPage <= 1 ? 0.4 : 1 }]}
                      >
                        <Text style={styles.pageBtnText}>{t('product.prevPage')}</Text>
                      </TouchableOpacity>
                      <Text style={styles.pageCounterText}>
                        {t('product.pageCounter', {
                          page: reviewPage,
                          total: reviewsData.totalPages || 1,
                        })}
                      </Text>
                      <TouchableOpacity
                        accessible={true}
                        accessibilityRole="button"
                        disabled={reviewPage >= (reviewsData.totalPages || 1)}
                        onPress={() =>
                          setReviewPage((p) => Math.min(reviewsData.totalPages || 1, p + 1))
                        }
                        style={[
                          styles.pageBtn,
                          { opacity: reviewPage >= (reviewsData.totalPages || 1) ? 0.4 : 1 },
                        ]}
                      >
                        <Text style={styles.pageBtnText}>{t('product.nextPage')}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                <Text style={styles.emptyReviewsText}>{t('product.beFirstReview')}</Text>
              )}
            </View>
          )}

          {/* ─── 6. Similar Products Carousel ─── */}
          {similarProducts.length > 0 && (
            <View style={styles.similarSection}>
              <Text style={[styles.similarTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('product.similarProducts')}
              </Text>
              <FlatList
                data={similarProducts}
                horizontal
                initialNumToRender={4}
                maxToRenderPerBatch={4}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => `similar-${item.id}`}
                renderItem={({ item }) => (
                  <ProductCard
                    product={item}
                    compact={true}
                    horizontal={true}
                    onPress={() =>
                      navigation.push('ProductDetails', {
                        productId: item.id,
                        product: item,
                      })
                    }
                    onCategoryPress={(catKey) =>
                      navigation.navigate('BuyerRoot', {
                        screen: 'Catalog',
                        params: { categoryKey: catKey },
                      })
                    }
                  />
                )}
              />
            </View>
          )}
        </View>
      </ScrollView>

      {/* ─── 7. Sticky Bottom Action Bar ─── */}
      <View
        style={[
          styles.bottomBar,
          {
            paddingBottom: Math.max(insets.bottom, 14),
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        {isOutOfStock ? (
          <View style={styles.outOfStockBarBtn}>
            <Text style={styles.outOfStockBarText}>{t('product.outOfStock')}</Text>
          </View>
        ) : (
          <>
            {/* Primary Pill: Add to Cart • Price */}
            <AnimatedPressable
              accessible={true}
              accessibilityRole="button"
              scaleTo={0.97}
              onPress={handleAddToCart}
              style={[
                styles.addToCartPill,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <MaterialCommunityIcons
                name={cartQty > 0 ? 'shopping' : 'shopping-outline'}
                size={19}
                color="#FFFFFF"
              />
              <Text numberOfLines={1} style={styles.addToCartPillText}>
                {cartQty > 0
                  ? `${t('cart.inCart')} (${cartQty}) • ${formatCurrency(lineTotal)}`
                  : `${t('product.addToCartShort', 'أضف للسلة')} • ${formatCurrency(lineTotal)}`}
              </Text>
            </AnimatedPressable>

            {/* Accent Pill: Buy Now */}
            <AnimatedPressable
              accessible={true}
              accessibilityRole="button"
              scaleTo={0.97}
              onPress={handleBuyNow}
              style={styles.buyNowPill}
            >
              <Text numberOfLines={1} style={styles.buyNowPillText}>
                {t('product.buyNow', 'اشترِ الآن')}
              </Text>
            </AnimatedPressable>
          </>
        )}
      </View>

      <ReviewModal
        key={`review_modal_${editingReview?.id || 'new'}_${showReviewModal ? 'open' : 'closed'}`}
        visible={showReviewModal}
        productId={productId}
        productName={product?.name || t('nav.catalog')}
        editingReview={editingReview}
        onClose={() => {
          setShowReviewModal(false);
          setEditingReview(null);
        }}
        onReviewSubmitted={() => {
          fetchReviews();
          checkCanReview();
          fetchDetails();
        }}
      />
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  root: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  scrollView: {
    flex: 1,
  },
  skeletonSheet: {
    marginTop: -20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: c.screenBg,
    padding: 20,
  },
  skeletonLine: {
    borderRadius: 10,
    backgroundColor: c.skeletonBg,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: c.screenBg,
  },
  errorText: {
    fontSize: 15,
    fontWeight: '700',
    color: c.textPrimary,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: c.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  heroGallery: {
    backgroundColor: c.softSurface,
    position: 'relative',
    justifyContent: 'center',
  },
  floatingTopBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  floatingEndGroup: {
    alignItems: 'center',
    gap: 10,
  },
  floatingCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: isDark ? 'rgba(26, 31, 29, 0.85)' : 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: isDark ? c.border : 'rgba(228, 225, 216, 0.7)',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  floatingHeartActive: {
    backgroundColor: c.accent,
    borderColor: c.accent,
  },
  gallerySlide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingTop: 52,
    paddingBottom: 68,
  },
  galleryImage: {
    width: '100%',
    height: '100%',
    opacity: isDark ? 0.95 : 1,
  },
  noImageBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noImageLabel: {
    fontSize: 13,
    color: c.textSecondary,
    marginTop: 8,
  },
  thumbStripOverlay: {
    position: 'absolute',
    bottom: 34,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  thumbStripContent: {
    gap: 8,
    paddingHorizontal: 16,
  },
  thumbItem: {
    width: 46,
    height: 46,
    borderRadius: 11,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    padding: 4,
    overflow: 'hidden',
  },
  thumbItemActive: {
    borderWidth: 1.8,
    borderColor: c.primary,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  contentSheet: {
    backgroundColor: c.screenBg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: c.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  metaBadgesRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  storePill: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  storePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.primary,
  },
  ratingPill: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ratingPillScore: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  ratingPillCount: {
    fontSize: 11.5,
    color: c.textSecondary,
  },
  productTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: c.textPrimary,
    lineHeight: 30,
  },
  productSubtitle: {
    fontSize: 13,
    color: c.textSecondary,
    marginTop: 4,
    marginBottom: 12,
  },
  priceRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceGroup: {
    alignItems: 'baseline',
    gap: 10,
  },
  currentPrice: {
    fontSize: 23,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
  },
  oldPrice: {
    fontSize: 14.5,
    color: c.oldPrice,
    textDecorationLine: 'line-through',
  },
  savePill: {
    backgroundColor: c.accentSoft,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  savePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.accentText,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: c.border,
    marginVertical: 16,
  },
  variantBlock: {
    marginBottom: 16,
  },
  variantHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  variantLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  variantSelectedValue: {
    fontWeight: '600',
    color: c.textSecondary,
  },
  sizeGuideLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
  swatchesRow: {
    gap: 10,
    alignItems: 'center',
  },
  swatchOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    padding: 3,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOuterActive: {
    borderColor: c.primary,
  },
  swatchInner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  sizeChipsRow: {
    gap: 8,
  },
  sizeChip: {
    minWidth: 50,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeChipActive: {
    backgroundColor: c.primaryCta,
    borderColor: c.primaryCta,
  },
  sizeChipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textPrimary,
  },
  sizeChipTextActive: {
    color: '#F6F4EF',
    fontWeight: '800',
  },
  qtyInlineRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  qtyStepper: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  qtyStepBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyStepValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  trustStrip: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: c.border,
    marginBottom: 14,
  },
  trustItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  trustText: {
    fontSize: 12,
    fontWeight: '700',
    color: isDark ? c.textSecondary : c.textPrimary,
    flexShrink: 1,
  },
  trustVerticalDivider: {
    width: 1,
    height: 18,
    backgroundColor: c.border,
    marginHorizontal: 8,
  },
  tabsRow: {
    alignItems: 'center',
    gap: 24,
    borderBottomWidth: 1,
    borderColor: c.border,
    marginBottom: 14,
  },
  tabBtn: {
    paddingBottom: 10,
    position: 'relative',
  },
  tabText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  tabTextActive: {
    color: c.textPrimary,
    fontWeight: '900',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: c.accent,
  },
  tabBody: {
    marginBottom: 16,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 22,
    color: c.textSecondary,
  },
  readMoreText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.primary,
  },
  specsCard: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: c.border,
  },
  specRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  specKey: {
    fontSize: 13,
    color: c.textSecondary,
    fontWeight: '600',
  },
  specVal: {
    fontSize: 13,
    color: c.textPrimary,
    fontWeight: '800',
  },
  reviewsActionRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  reviewsHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: c.textSecondary,
  },
  writeReviewBtn: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  writeReviewBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.primary,
  },
  deleteReviewBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: c.dangerSoft,
  },
  reviewSortRow: {
    gap: 8,
    marginBottom: 12,
  },
  reviewSortPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  reviewSortPillActive: {
    backgroundColor: c.primary,
    borderColor: c.primary,
  },
  reviewSortText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  reviewSortTextActive: {
    color: '#FFFFFF',
  },
  reviewCard: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
  },
  reviewCardHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
  },
  reviewComment: {
    fontSize: 12.5,
    lineHeight: 19,
    color: c.textSecondary,
  },
  reviewPhotosRow: {
    gap: 8,
    marginTop: 8,
  },
  reviewPhotoThumb: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: c.softSurface,
  },
  sellerReplyBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  sellerReplyLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: c.primary,
    marginBottom: 3,
  },
  sellerReplyText: {
    fontSize: 12,
    color: c.textPrimary,
  },
  paginationRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.textPrimary,
  },
  pageCounterText: {
    fontSize: 12,
    color: c.textSecondary,
    fontWeight: '600',
  },
  emptyReviewsText: {
    fontSize: 13,
    color: c.textSecondary,
    textAlign: 'center',
    paddingVertical: 14,
  },
  similarSection: {
    marginTop: 8,
  },
  similarTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 12,
  },
  bottomBar: {
    backgroundColor: c.elevatedBg,
    borderTopWidth: 1,
    borderTopColor: c.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: isDark ? 0.45 : 0.06,
        shadowRadius: 12,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  addToCartPill: {
    flex: 1.55,
    height: 52,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  addToCartPillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  buyNowPill: {
    flex: 0.9,
    height: 52,
    borderRadius: 999,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  buyNowPillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  outOfStockBarBtn: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    backgroundColor: c.disabledBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outOfStockBarText: {
    color: c.disabledText,
    fontSize: 14,
    fontWeight: '800',
  },
}));
