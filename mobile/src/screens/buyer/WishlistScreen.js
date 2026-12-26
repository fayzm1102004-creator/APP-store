import React, { useState, useCallback, useContext, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar,
  ToastAndroid,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getWishlist } from '../../api/wishlistApi';
import { useWishlist } from '../../context/WishlistContext';
import { CartContext } from '../../context/CartContext';
import { AuthContext } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';
import AnimatedPressable from '../../components/common/AnimatedPressable';

export default function WishlistScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const { toggleWishlist } = useWishlist();
  const { add } = useContext(CartContext);
  const { userId } = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [movingId, setMovingId] = useState(null);
  const [movingAll, setMovingAll] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'discounted' | 'inStock' | `cat:${name}`
  const [isEditMode, setIsEditMode] = useState(false);

  const fetchItems = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      setRefreshing(false);
      setItems([]);
      return;
    }
    try {
      const res = await getWishlist();
      if (res && Array.isArray(res.data)) {
        setItems(res.data);
      } else {
        setItems([]);
      }
    } catch (err) {
      console.warn('Failed to load wishlist:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      fetchItems();
    }, [fetchItems])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchItems();
  };

  // Extract unique categories present in wishlist items
  const dynamicCategories = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const item of items) {
      const label = item.categoryName || item.categoryKey;
      if (label && !seen.has(label)) {
        seen.add(label);
        list.push(label);
      }
    }
    return list;
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'discounted') {
        const oldPrice = Number(item.oldPrice) || 0;
        const price = Number(item.price) || 0;
        return (oldPrice > price && price > 0) || (Number(item.discountPercent) || 0) > 0;
      }
      if (activeFilter === 'inStock') {
        return (Number(item.stock) || 0) > 0;
      }
      if (activeFilter.startsWith('cat:')) {
        const cat = activeFilter.slice(4);
        return (item.categoryName || item.categoryKey) === cat;
      }
      return true;
    });
  }, [items, activeFilter]);

  const inStockCount = useMemo(
    () => items.filter((it) => (Number(it.stock) || 0) > 0).length,
    [items]
  );

  const handleRemove = async (productId) => {
    try {
      await toggleWishlist(productId);
      setItems((prev) => prev.filter((item) => item.productId !== productId));
    } catch (err) {
      console.warn('Failed to remove from wishlist:', err);
    }
  };

  const buildCartProduct = (item) => ({
    id: item.productId,
    name: isRTL
      ? item.productNameAr || item.productNameEn
      : item.productNameEn || item.productNameAr,
    nameAr: item.productNameAr,
    nameEn: item.productNameEn,
    price: item.price,
    oldPrice: item.oldPrice,
    stock: item.stock,
    imageUrls: item.imageUrl ? [item.imageUrl] : [],
    sellerName: item.sellerName,
    categoryName: item.categoryName,
  });

  const handleAddToCart = async (item) => {
    if ((Number(item.stock) || 0) <= 0) return;
    setMovingId(item.productId);
    try {
      add(buildCartProduct(item), 1);
      if (Platform.OS === 'android') {
        ToastAndroid.show(t('cart.addedToast'), ToastAndroid.SHORT);
      }
    } catch (err) {
      console.warn('Failed to add to cart:', err);
    } finally {
      setMovingId(null);
    }
  };

  const handleMoveAllToCart = async () => {
    const available = items.filter((it) => (Number(it.stock) || 0) > 0);
    if (available.length === 0 || movingAll) return;

    setMovingAll(true);
    try {
      for (const item of available) {
        add(buildCartProduct(item), 1);
      }
      if (Platform.OS === 'android') {
        ToastAndroid.show(
          t('wishlist.movedAllSuccess', 'تم نقل المنتجات المتوفرة إلى السلة'),
          ToastAndroid.SHORT
        );
      } else {
        Alert.alert(
          t('common.success'),
          t('wishlist.movedAllSuccess', 'تم نقل المنتجات المتوفرة إلى السلة')
        );
      }
      navigation.navigate('BuyerRoot', { screen: 'Cart' });
    } catch (err) {
      console.warn('Failed to move all to cart:', err);
    } finally {
      setMovingAll(false);
    }
  };

  const renderWishlistCard = ({ item }) => {
    const isOutOfStock = (Number(item.stock) || 0) <= 0;
    const name = isRTL
      ? item.productNameAr || item.productNameEn
      : item.productNameEn || item.productNameAr;
    const imageUrl = item.imageUrl ? getImageUrl(item.imageUrl) : null;

    const price = Number(item.price) || 0;
    const oldPrice = Number(item.oldPrice) || 0;
    const hasDiscount = (oldPrice > price && price > 0) || (Number(item.discountPercent) || 0) > 0;
    const discountPct = hasDiscount
      ? Number(item.discountPercent) > 0
        ? Math.round(Number(item.discountPercent))
        : Math.round(((oldPrice - price) / oldPrice) * 100)
      : null;

    return (
      <View style={styles.card}>
        {/* Soft Sage Image Frame */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.9}
          onPress={() => navigation.navigate('ProductDetails', { productId: item.productId })}
          style={styles.cardImageBox}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.cardImage}
              contentFit="contain"
              transition={180}
              cachePolicy="memory-disk"
            />
          ) : (
            <MaterialCommunityIcons name="package-variant" size={32} color={colors.textMuted} />
          )}

          {/* Top-End Circular White Heart / Delete Button */}
          <AnimatedPressable
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('wishlist.removeFromWishlist')}
            onPress={() => handleRemove(item.productId)}
            scaleTo={0.86}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.heartCircleBtn, isRTL ? styles.heartRtl : styles.heartLtr]}
          >
            <MaterialCommunityIcons
              name={isEditMode ? 'trash-can-outline' : 'heart'}
              size={16}
              color={colors.accent}
            />
          </AnimatedPressable>

          {/* Bottom-Start Discount or Out-of-Stock Pill */}
          {isOutOfStock ? (
            <View style={[styles.outOfStockPill, isRTL ? styles.badgeRtl : styles.badgeLtr]}>
              <Text style={styles.badgeWhiteText}>{t('wishlist.outOfStock')}</Text>
            </View>
          ) : discountPct > 0 ? (
            <View style={[styles.discountPill, isRTL ? styles.badgeRtl : styles.badgeLtr]}>
              <Text style={styles.badgeWhiteText}>
                {isRTL ? `خصم ${discountPct}%` : `${discountPct}% OFF`}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>

        {/* Product Title & Price */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => navigation.navigate('ProductDetails', { productId: item.productId })}
          style={styles.cardInfo}
        >
          <Text
            numberOfLines={1}
            style={[styles.productTitle, { textAlign: isRTL ? 'right' : 'left' }]}
          >
            {name}
          </Text>
          <Text style={[styles.productPrice, { textAlign: isRTL ? 'right' : 'left' }]}>
            {formatCurrency(price)}
          </Text>
        </TouchableOpacity>

        {/* Bottom Soft Sage "Add to Cart" Pill */}
        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          scaleTo={0.96}
          disabled={isOutOfStock || movingId === item.productId}
          onPress={() => handleAddToCart(item)}
          style={[
            styles.addCartPill,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
            isOutOfStock && styles.addCartPillDisabled,
          ]}
        >
          {movingId === item.productId ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <>
              <MaterialCommunityIcons
                name="shopping-outline"
                size={15}
                color={isOutOfStock ? colors.textMuted : colors.primary}
              />
              <Text
                numberOfLines={1}
                style={[styles.addCartPillText, isOutOfStock && { color: colors.textMuted }]}
              >
                {isOutOfStock
                  ? t('wishlist.outOfStock')
                  : t('product.addToCartShort', 'أضف للسلة')}
              </Text>
            </>
          )}
        </AnimatedPressable>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header ("المفضلة" + Count Pill + Edit) ─── */}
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
            onPress={() => navigation.goBack()}
            style={styles.backCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={isRTL ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.textPrimary}
            />
          </TouchableOpacity>

          <Text style={styles.topHeaderTitle}>{t('wishlist.shortTitle', 'المفضلة')}</Text>

          {items.length > 0 && (
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{items.length}</Text>
            </View>
          )}
        </View>

        {items.length > 0 ? (
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => setIsEditMode((prev) => !prev)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.7}
          >
            <Text style={[styles.editLinkText, isEditMode && { color: colors.accentText }]}>
              {isEditMode ? t('wishlist.doneEdit', 'تم') : t('common.edit', 'تعديل')}
            </Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
      </View>

      {/* ─── 1. Filter Pills Row ─── */}
      {userId && items.length > 0 && (
        <View style={styles.filtersWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.filtersRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {[
              { key: 'all', label: t('wishlist.all', 'الكل') },
              { key: 'discounted', label: t('wishlist.filterDiscounted', 'تخفيضات') },
              { key: 'inStock', label: t('wishlist.filterInStock', 'متوفر الآن') },
              ...dynamicCategories.map((cat) => ({ key: `cat:${cat}`, label: cat })),
            ].map((pill) => {
              const isSelected = activeFilter === pill.key;
              return (
                <TouchableOpacity
                  key={pill.key}
                  accessible={true}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() => setActiveFilter(pill.key)}
                  style={[styles.filterPill, isSelected && styles.filterPillActive]}
                >
                  <Text
                    style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}
                  >
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* ─── 2. Content ─── */}
      {!userId ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconCircle}>
            <MaterialCommunityIcons name="heart-outline" size={40} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>
            {isRTL ? 'تسجيل الدخول لعرض المفضلة' : 'Sign In to View Your Wishlist'}
          </Text>
          <Text style={styles.emptySub}>{t('wishlist.emptySubtitle')}</Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => navigation.navigate('Login')}
            style={styles.emptyCtaBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.emptyCtaText}>{t('auth.login')}</Text>
          </TouchableOpacity>
        </View>
      ) : loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <StoreLoader />
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          numColumns={2}
          keyExtractor={(item) => `wish-${item.productId}`}
          renderItem={renderWishlistCard}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.gridContent,
            { paddingBottom: inStockCount > 0 ? Math.max(insets.bottom, 16) + 84 : 32 },
          ]}
          columnWrapperStyle={styles.gridColumnWrapper}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={() => (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIconCircle}>
                <MaterialCommunityIcons name="heart-outline" size={40} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{t('wishlist.emptyTitle')}</Text>
              <Text style={styles.emptySub}>{t('wishlist.emptySubtitle')}</Text>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => navigation.navigate('BuyerRoot', { screen: 'Catalog' })}
                style={styles.emptyCtaBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyCtaText}>{t('cart.browseCatalog')}</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      {/* ─── 3. Floating Bottom "Move All to Cart" Pill Bar ─── */}
      {userId && inStockCount > 0 && (
        <View
          style={[
            styles.floatingBottomWrap,
            { paddingBottom: Math.max(insets.bottom, 14) },
          ]}
        >
          <AnimatedPressable
            accessible={true}
            accessibilityRole="button"
            scaleTo={0.97}
            disabled={movingAll}
            onPress={handleMoveAllToCart}
            style={[
              styles.moveAllBar,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={{ width: 44 }} />

            {movingAll ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.moveAllText} numberOfLines={1}>
                {`${t('wishlist.moveAllToCart', 'نقل الكل للسلة')}  •  ${t('wishlist.itemCount', {
                  count: inStockCount,
                })}`}
              </Text>
            )}

            <View style={styles.moveAllBagCircle}>
              <MaterialCommunityIcons name="shopping-outline" size={20} color="#FFFFFF" />
            </View>
          </AnimatedPressable>
        </View>
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  root: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topHeaderBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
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
  editLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  filtersWrap: {
    marginBottom: 12,
  },
  filtersRow: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  filterPill: {
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterPillActive: {
    backgroundColor: c.primaryCta,
    borderColor: c.primaryCta,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.textSecondary : c.textPrimary,
  },
  filterPillTextActive: {
    color: '#F6F4EF',
    fontWeight: '800',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  gridColumnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  card: {
    width: '48.2%',
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 9,
    borderWidth: 1,
    borderColor: c.border,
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
  cardImageBox: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: c.softSurface,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    opacity: isDark ? 0.95 : 1,
  },
  heartCircleBtn: {
    position: 'absolute',
    top: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 3,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  heartRtl: {
    left: 8,
  },
  heartLtr: {
    right: 8,
  },
  discountPill: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: c.accent,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  outOfStockPill: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: c.counterOverlayBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeRtl: {
    right: 8,
  },
  badgeLtr: {
    left: 8,
  },
  badgeWhiteText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  cardInfo: {
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 2,
  },
  productTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 3,
  },
  productPrice: {
    fontSize: 14.5,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
  },
  addCartPill: {
    height: 36,
    borderRadius: 999,
    backgroundColor: c.primarySoft,
    borderWidth: isDark ? 1 : 0,
    borderColor: isDark ? '#26423B' : 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  addCartPillDisabled: {
    backgroundColor: c.disabledBg,
  },
  addCartPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  floatingBottomWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
  },
  moveAllBar: {
    height: 56,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: '#113932',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.28,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  moveAllText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
  },
  moveAllBagCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 56,
  },
  emptyIconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: c.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13.5,
    color: c.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  emptyCtaBtn: {
    backgroundColor: c.primary,
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: 999,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
}));
