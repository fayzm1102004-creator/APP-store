import React, { useContext, useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
  I18nManager,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { CartContext } from '../../context/CartContext';
import { AuthContext } from '../../context/AuthContext';
import { getProductById } from '../../api/productsApi';
import { fetchSafeAppConfig } from '../../api/configApi';
import { validateCoupon } from '../../api/couponsApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

export default function CartScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language?.startsWith('ar') || I18nManager.isRTL;
  const insets = useSafeAreaInsets();
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 12;

  const {
    items,
    increase,
    decrease,
    remove,
    clearCart,
    updateCartItem,
    totalPrice,
    totalCount,
  } = useContext(CartContext);
  const { userId } = useContext(AuthContext);

  const [refreshing, setRefreshing] = useState(false);
  const [checkingStock, setCheckingStock] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [couponsEnabled, setCouponsEnabled] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const isSyncingRef = useRef(false);

  const cartList = useMemo(() => Object.values(items), [items]);

  // Respect feature flag governance (Features:EnableCoupons defaults to false)
  useEffect(() => {
    let mounted = true;
    fetchSafeAppConfig().then((cfg) => {
      if (mounted) {
        setCouponsEnabled(Boolean(cfg.couponsEnabled));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Total savings from product discounts (oldPrice > effectivePrice)
  const itemsSavings = useMemo(() => {
    return cartList.reduce((acc, entry) => {
      const unitPrice =
        entry?.selectedVariant?.priceOverride != null
          ? entry.selectedVariant.priceOverride
          : Number(entry?.product?.price) || 0;
      const oldPrice = Number(entry?.product?.oldPrice) || 0;
      if (oldPrice > unitPrice && unitPrice > 0) {
        return acc + (oldPrice - unitPrice) * (Number(entry?.quantity) || 1);
      }
      return acc;
    }, 0);
  }, [cartList]);

  const subtotalBeforeItemDiscounts = totalPrice + itemsSavings;
  const totalDiscount = itemsSavings + couponDiscount;
  const finalTotal = Math.max(0, totalPrice - couponDiscount);

  // Sync / refetch live stock and price for each cart product on screen focus
  const syncCartProducts = useCallback(
    async (showLoading = false) => {
      const currentEntries = Object.values(items);
      if (currentEntries.length === 0 || isSyncingRef.current) return;

      isSyncingRef.current = true;
      if (showLoading) setCheckingStock(true);

      const warnings = [];

      try {
        for (const entry of currentEntries) {
          const pid = entry.productId;
          try {
            const res = await getProductById(pid);
            const live = res?.data;

            if (!live) {
              remove(pid);
              warnings.push(
                t('cart.itemUnavailable', {
                  name: entry?.product?.name || `#${pid}`,
                })
              );
              continue;
            }

            const liveStock = typeof live.stock === 'number' ? live.stock : 0;
            const currentQty = entry.quantity;

            if (liveStock <= 0) {
              remove(pid);
              warnings.push(t('cart.itemUnavailable', { name: live.name }));
            } else if (currentQty > liveStock) {
              updateCartItem(pid, live, liveStock);
              warnings.push(
                t('cart.stockExceeded', { name: live.name, stock: liveStock })
              );
            } else {
              updateCartItem(pid, live, currentQty);
            }
          } catch (err) {
            if (err?.response?.status === 404) {
              remove(pid);
              warnings.push(
                t('cart.itemUnavailable', {
                  name: entry?.product?.name || `#${pid}`,
                })
              );
            }
          }
        }
      } finally {
        isSyncingRef.current = false;
        if (showLoading) setCheckingStock(false);
      }

      if (warnings.length > 0) {
        Alert.alert(t('common.error'), warnings.join('\n\n'));
      }
    },
    [items, remove, updateCartItem, t]
  );

  useFocusEffect(
    useCallback(() => {
      syncCartProducts(false);
    }, [syncCartProducts])
  );

  const handlePullToRefresh = async () => {
    setRefreshing(true);
    await syncCartProducts(false);
    setRefreshing(false);
  };

  const handleRemoveConfirm = (entry) => {
    const key = entry?.cartKey || entry?.productId;
    const productName = isRTL
      ? entry?.product?.nameAr || entry?.product?.name || ''
      : entry?.product?.nameEn || entry?.product?.name || '';

    Alert.alert(
      t('cart.removeItemTitle'),
      t('cart.removeItemConfirm', { name: productName }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => remove(key),
        },
      ]
    );
  };

  const handleClearCartConfirm = () => {
    Alert.alert(
      t('cart.clearCart'),
      t('cart.clearCartConfirm', 'هل أنت متأكد من رغبتك في تفريغ عربة التسوق بالكامل؟'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            clearCart();
            setIsEditMode(false);
          },
        },
      ]
    );
  };

  const handleStepMinus = (entry) => {
    const key = entry?.cartKey || entry?.productId;
    if (entry.quantity <= 1) {
      handleRemoveConfirm(entry);
    } else {
      decrease(key, entry.selectedVariant);
    }
  };

  const handleStepPlus = (entry) => {
    const stock = entry?.selectedVariant
      ? typeof entry.selectedVariant.stock === 'number'
        ? entry.selectedVariant.stock
        : 0
      : typeof entry?.product?.stock === 'number'
        ? entry.product.stock
        : 0;
    if (entry.quantity >= stock) return;
    const key = entry?.cartKey || entry?.productId;
    increase(key, entry.selectedVariant);
  };

  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) return;
    try {
      setApplyingCoupon(true);
      const res = await validateCoupon({
        code,
        items: cartList.map((entry) => ({
          productId: entry.productId,
          variantId: entry.selectedVariant?.id,
          quantity: entry.quantity,
        })),
      });
      const discount = Number(res?.data?.discountAmount || res?.data?.discount || 0);
      setCouponDiscount(discount);
      setAppliedCoupon(code);
      Alert.alert(t('common.success'), t('cart.couponApplied', 'تم تطبيق كود الخصم بنجاح'));
    } catch (err) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || t('common.error');
      Alert.alert(t('common.error'), msg);
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleProceedToCheckout = () => {
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    if (cartList.length === 0) return;
    navigation.navigate('Checkout', {
      cartItems: cartList,
      couponCode: appliedCoupon || undefined,
    });
  };

  // Top Integrated Header Bar
  const renderTopBar = () => (
    <View
      style={[
        styles.topHeaderBar,
        {
          paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
          flexDirection: isRTL ? 'row-reverse' : 'row',
        },
      ]}
    >
      <View style={[styles.topHeaderStart, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('common.back', 'رجوع')}
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Catalog');
            }
          }}
          style={styles.backCircleBtn}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={isRTL ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.textPrimary}
          />
        </TouchableOpacity>

        <Text style={styles.topHeaderTitle}>{t('cart.shortTitle', 'السلة')}</Text>

        {totalCount > 0 && (
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{totalCount}</Text>
          </View>
        )}
      </View>

      {cartList.length > 0 ? (
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={() => {
            if (isEditMode) {
              handleClearCartConfirm();
            } else {
              setIsEditMode(true);
            }
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.7}
        >
          <Text style={[styles.editHeaderText, isEditMode && { color: colors.danger }]}>
            {isEditMode ? t('cart.clearCart') : t('common.edit', 'تعديل')}
          </Text>
        </TouchableOpacity>
      ) : (
        <View />
      )}
    </View>
  );

  // Empty Cart State
  if (cartList.length === 0) {
    return (
      <View style={styles.container}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.screenBg}
        />
        {renderTopBar()}
        <View style={[styles.emptyWrapper, { paddingBottom: floatingNavClearance }]}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBadge}>
              <Ionicons name="cart-outline" size={40} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>{t('cart.emptyTitle')}</Text>
            <Text style={styles.emptySubtitle}>{t('cart.emptySubtitle')}</Text>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Catalog')}
              style={styles.browseButton}
            >
              <Text style={styles.browseButtonText}>{t('cart.browseCatalog')}</Text>
            </TouchableOpacity>

            {!userId && (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => navigation.navigate('Login')}
                style={[styles.browseButton, styles.signInEmptyBtn]}
              >
                <Text style={styles.signInEmptyBtnText}>
                  {isRTL ? 'تسجيل الدخول لحسابك' : 'Sign In to Your Account'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  const renderListHeader = () => (
    <View style={styles.shippingBannerCard}>
      <View style={[styles.shippingBannerRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="truck-fast-outline" size={19} color={colors.primary} />
        <Text style={[styles.shippingBannerText, { textAlign: isRTL ? 'right' : 'left' }]}>
          {t('cart.shippingBannerReady', 'شحن سريع وموثوق لجميع المحافظات عبر بوسطة')}
        </Text>
      </View>

      <View style={[styles.progressRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>
        <View style={styles.progressCheckCircle}>
          <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
        </View>
      </View>
    </View>
  );

  const renderListFooter = () => (
    <View style={styles.footerWrap}>
      {/* Coupon Code Card (Strictly Gated by Features:EnableCoupons) */}
      {couponsEnabled && (
        <View style={[styles.couponCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <MaterialCommunityIcons name="ticket-percent-outline" size={20} color={colors.textSecondary} />
          <TextInput
            value={couponCode}
            onChangeText={setCouponCode}
            placeholder={t('cart.couponPlaceholder', 'أدخل كود الخصم...')}
            placeholderTextColor={colors.textMuted}
            style={[styles.couponInput, { textAlign: isRTL ? 'right' : 'left' }]}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={handleApplyCoupon}
            disabled={applyingCoupon || !couponCode.trim()}
            style={styles.couponApplyBtn}
            activeOpacity={0.8}
          >
            {applyingCoupon ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={styles.couponApplyText}>{t('cart.applyCoupon', 'تطبيق')}</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Order Summary Card */}
      <View style={styles.summaryCard}>
        {/* Subtotal */}
        <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.summaryLabel}>{t('cart.subtotalLabel', 'المجموع الفرعي')}</Text>
          <Text style={styles.summaryValue}>
            {formatCurrency(totalDiscount > 0 ? subtotalBeforeItemDiscounts : totalPrice)}
          </Text>
        </View>

        {/* Express Shipping */}
        <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.summaryLabel}>{t('cart.expressShippingLabel', 'الشحن السريع')}</Text>
          <Text style={styles.summaryShippingVal}>
            {t('cart.calculatedAtCheckout', 'عند إتمام الطلب')}
          </Text>
        </View>

        {/* Offers / Coupon Discount */}
        {totalDiscount > 0 && (
          <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.summaryLabel}>{t('cart.offersDiscountLabel', 'خصم العروض')}</Text>
            <Text style={styles.summaryDiscountVal}>- {formatCurrency(totalDiscount)}</Text>
          </View>
        )}

        <View style={styles.summaryDivider} />

        {/* Grand Total */}
        <View style={[styles.summaryTotalRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            <Text style={styles.summaryTotalLabel}>{t('cart.total', 'الإجمالي')}</Text>
            <Text style={styles.summaryVatText}>
              {t('cart.vatIncludedLabel', 'شامل ضريبة القيمة المضافة')}
            </Text>
          </View>
          <Text style={styles.summaryTotalAmount}>{formatCurrency(finalTotal)}</Text>
        </View>
      </View>

      {/* Bottom Checkout CTA Bar */}
      <View style={[styles.checkoutActionRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          scaleTo={0.97}
          onPress={handleProceedToCheckout}
          style={styles.checkoutPillBtn}
        >
          <Text style={styles.checkoutPillText} numberOfLines={1}>
            {!userId
              ? isRTL
                ? 'تسجيل الدخول لإتمام الطلب'
                : 'Sign In to Checkout'
              : `${t('cart.checkout', 'إتمام الطلب')}  •  ${formatCurrency(finalTotal)}`}
          </Text>
        </AnimatedPressable>

        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('cart.checkout', 'إتمام الطلب')}
          scaleTo={0.93}
          onPress={handleProceedToCheckout}
          style={styles.checkoutArrowCircle}
        >
          <MaterialCommunityIcons
            name={isRTL ? 'arrow-left' : 'arrow-right'}
            size={22}
            color="#FFFFFF"
          />
        </AnimatedPressable>
      </View>
    </View>
  );

  const renderCartItem = ({ item: entry }) => {
    const product = entry?.product || {};
    const rawImage =
      entry?.selectedVariant?.imageUrl ||
      (Array.isArray(product?.imageUrls) && product.imageUrls[0]) ||
      product?.imageUrl ||
      product?.thumbnail ||
      null;
    const imageUrl = rawImage ? getImageUrl(rawImage) : null;
    const stock = entry?.selectedVariant
      ? typeof entry.selectedVariant.stock === 'number'
        ? entry.selectedVariant.stock
        : 0
      : typeof product?.stock === 'number'
        ? product.stock
        : 0;
    const unitPrice =
      entry?.selectedVariant?.priceOverride != null
        ? entry.selectedVariant.priceOverride
        : Number(product?.price) || 0;
    const itemTotal = unitPrice * entry.quantity;
    const isAtMaxStock = entry.quantity >= stock;

    const productName = isRTL
      ? product?.nameAr || product?.name
      : product?.nameEn || product?.name;

    const variantSummary = entry.selectedVariant
      ? [
          entry.selectedVariant.color || null,
          entry.selectedVariant.size
            ? `${t('product.size', 'مقاس')} ${entry.selectedVariant.size}`
            : null,
          entry.selectedVariant.attributeName && entry.selectedVariant.attributeValue
            ? `${entry.selectedVariant.attributeName}: ${entry.selectedVariant.attributeValue}`
            : null,
        ]
          .filter(Boolean)
          .join(' • ')
      : null;

    return (
      <View style={[styles.itemCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {/* Soft Sage Rounded Thumbnail */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() =>
            navigation.navigate('ProductDetails', {
              productId: product.id,
              product,
            })
          }
          style={styles.itemImageBox}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.itemImage}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
          ) : (
            <Ionicons name="cube-outline" size={26} color={colors.textMuted} />
          )}
        </TouchableOpacity>

        {/* Details Column */}
        <View style={[styles.itemInfoCol, isRTL ? styles.itemInfoRtl : styles.itemInfoLtr]}>
          {/* Store Name & Trash Icon */}
          <View style={[styles.itemTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.itemSellerName} numberOfLines={1}>
              {product.sellerName || (isRTL ? 'تاجر سوق مصر' : 'Verified Merchant')}
            </Text>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('cart.removeItemTitle')}
              onPress={() => handleRemoveConfirm(entry)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          {/* Product Name */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() =>
              navigation.navigate('ProductDetails', {
                productId: product.id,
                product,
              })
            }
          >
            <Text
              numberOfLines={1}
              style={[styles.itemTitle, { textAlign: isRTL ? 'right' : 'left' }]}
            >
              {productName}
            </Text>
          </TouchableOpacity>

          {/* Variant Subtitle */}
          {variantSummary ? (
            <Text
              numberOfLines={1}
              style={[styles.itemVariantText, { textAlign: isRTL ? 'right' : 'left' }]}
            >
              {variantSummary}
            </Text>
          ) : null}

          {/* Bottom Row: Price + Pill Stepper */}
          <View style={[styles.itemBottomRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.itemPriceText}>{formatCurrency(itemTotal)}</Text>

            <View style={[styles.stepperPill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => handleStepPlus(entry)}
                disabled={isAtMaxStock}
                style={[styles.stepperBtn, isAtMaxStock && { opacity: 0.35 }]}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="plus"
                  size={15}
                  color={isDark ? colors.primary : colors.textPrimary}
                />
              </TouchableOpacity>

              <Text style={styles.stepperCount}>{entry.quantity}</Text>

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => handleStepMinus(entry)}
                style={styles.stepperBtn}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="minus" size={15} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {renderTopBar()}

      {checkingStock && (
        <View style={styles.stockCheckingBar}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      )}

      <FlatList
        data={cartList}
        keyExtractor={(entry, idx) => entry.cartKey || `cart-item-${entry.productId}_${idx}`}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: floatingNavClearance + 16 },
        ]}
        ListHeaderComponent={renderListHeader}
        ListFooterComponent={renderListFooter}
        renderItem={renderCartItem}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullToRefresh}
            colors={[colors.primary]}
          />
        }
      />
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  container: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topHeaderBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: c.screenBg,
  },
  topHeaderStart: {
    alignItems: 'center',
    gap: 10,
  },
  backCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.05,
        shadowRadius: 5,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  topHeaderTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: c.textPrimary,
  },
  countPill: {
    minWidth: 26,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 8,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  editHeaderText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  stockCheckingBar: {
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  shippingBannerCard: {
    backgroundColor: c.primarySoft,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 14,
  },
  shippingBannerRow: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  shippingBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: c.primary,
  },
  progressRow: {
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: isDark ? '#2A3E38' : 'rgba(17, 57, 50, 0.16)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
    borderRadius: 3,
    backgroundColor: c.primary,
  },
  progressCheckCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: isDark ? 0.22 : 0.05,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  itemImageBox: {
    width: 86,
    height: 86,
    borderRadius: 15,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemInfoCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  itemInfoRtl: {
    marginRight: 12,
  },
  itemInfoLtr: {
    marginLeft: 12,
  },
  itemTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  itemSellerName: {
    fontSize: 11.5,
    fontWeight: '600',
    color: c.textSecondary,
    flex: 1,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 2,
  },
  itemVariantText: {
    fontSize: 12,
    color: c.textSecondary,
    marginBottom: 8,
  },
  itemBottomRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  itemPriceText: {
    fontSize: 15.5,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
  },
  stepperPill: {
    alignItems: 'center',
    backgroundColor: isDark ? c.inputBg : c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 4,
    height: 32,
  },
  stepperBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCount: {
    minWidth: 22,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
  },
  footerWrap: {
    marginTop: 4,
  },
  couponCard: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 10,
  },
  couponInput: {
    flex: 1,
    fontSize: 13.5,
    color: c.textPrimary,
    paddingVertical: 6,
  },
  couponApplyBtn: {
    backgroundColor: c.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  couponApplyText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.primary,
  },
  summaryCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: isDark ? 0.22 : 0.05,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  summaryRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: c.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: c.textPrimary,
  },
  summaryShippingVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.primary,
  },
  summaryDiscountVal: {
    fontSize: 14,
    fontWeight: '800',
    color: isDark ? c.accent : c.accentText,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: c.border,
    marginVertical: 10,
  },
  summaryTotalRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTotalLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
  },
  summaryVatText: {
    fontSize: 11,
    color: c.textMuted,
    marginTop: 2,
  },
  summaryTotalAmount: {
    fontSize: 21,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
  },
  checkoutActionRow: {
    alignItems: 'center',
    gap: 10,
  },
  checkoutPillBtn: {
    flex: 1,
    height: 54,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  checkoutPillText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  checkoutArrowCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Empty State
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyCard: {
    backgroundColor: c.cardBg,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.border,
  },
  emptyIconBadge: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: c.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  browseButton: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  signInEmptyBtn: {
    backgroundColor: c.primarySoft,
    marginTop: 10,
  },
  signInEmptyBtnText: {
    color: c.primary,
    fontSize: 14,
    fontWeight: '800',
  },
}));
