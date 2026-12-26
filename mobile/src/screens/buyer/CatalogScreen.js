import React, { useState, useEffect, useCallback, useMemo, useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { getAllProducts } from '../../api/productsApi';
import { getCategories } from '../../api/categoriesApi';
import { getMyAddresses } from '../../api/usersApi';
import { getUnreadCount } from '../../api/notificationsApi';
import ProductCard from '../../components/ProductCard';
import HeroCampaignBanner from '../../components/buyer/HeroCampaignBanner';
import FilterSortSheet from '../../components/buyer/FilterSortSheet';
import { useWishlist } from '../../context/WishlistContext';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';
import { colors, createThemedStyles } from '../../theme/colors';

const SORT_OPTIONS = [
  { key: 'newest', labelKey: 'buyer.sortNewest', icon: 'clock-outline' },
  { key: 'price_asc', labelKey: 'buyer.sortPriceAsc', icon: 'sort-numeric-ascending' },
  { key: 'price_desc', labelKey: 'buyer.sortPriceDesc', icon: 'sort-numeric-descending' },
];

export default function CatalogScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n?.language?.startsWith('ar');
  const { wishlistCount } = useWishlist();
  const { userId } = useContext(AuthContext);
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [categories, setCategories] = useState([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [selectedCategoryKey, setSelectedCategoryKey] = useState(
    route?.params?.categoryKey || 'all'
  );
  const [sortBy, setSortBy] = useState('newest');
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [pricePresetKey, setPricePresetKey] = useState('all');
  const [minPrice, setMinPrice] = useState(undefined);
  const [maxPrice, setMaxPrice] = useState(undefined);
  const [selectedColor, setSelectedColor] = useState(null);
  const [minRating, setMinRating] = useState(null);
  const [freeShippingOnly, setFreeShippingOnly] = useState(false);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [deliveryCity, setDeliveryCity] = useState(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  // Sync when navigated to with route params or tab reset
  useEffect(() => {
    const id = setTimeout(() => {
      if (route?.params?.resetHomeTimestamp) {
        setSelectedCategoryKey('all');
        setOnlyDiscounted(false);
      } else {
        if (route?.params?.categoryKey !== undefined) {
          const incomingKey = route.params.categoryKey || 'all';
          setSelectedCategoryKey(incomingKey);
        }
        if (route?.params?.onlyDiscounted !== undefined) {
          setOnlyDiscounted(Boolean(route.params.onlyDiscounted));
        }
      }
    }, 0);
    return () => clearTimeout(id);
  }, [route?.params?.categoryKey, route?.params?.onlyDiscounted, route?.params?.resetHomeTimestamp]);

  const fetchCategoriesList = useCallback(async () => {
    try {
      const res = await getCategories();
      const list = Array.isArray(res.data) ? res.data : [];
      setCategories(list);
      return list;
    } catch (err) {
      console.error('Failed to load categories', err);
      return [];
    } finally {
      setCategoriesLoaded(true);
    }
  }, []);

  const fetchUserHeaderMeta = useCallback(async () => {
    if (!userId) {
      setDeliveryCity(null);
      setUnreadNotificationsCount(0);
      return;
    }
    const [addrRes, unreadRes] = await Promise.allSettled([
      getMyAddresses(),
      getUnreadCount(),
    ]);
    if (addrRes.status === 'fulfilled' && Array.isArray(addrRes.value?.data) && addrRes.value.data.length > 0) {
      const defaultAddr = addrRes.value.data.find((a) => a.isDefault) || addrRes.value.data[0];
      setDeliveryCity(defaultAddr?.governorate || defaultAddr?.city || null);
    }
    if (unreadRes.status === 'fulfilled') {
      const rawUnread = unreadRes.value?.data?.unreadCount ?? unreadRes.value?.data?.count ?? unreadRes.value?.data ?? 0;
      setUnreadNotificationsCount(Number(rawUnread) || 0);
    }
  }, [userId]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchCategoriesList();
      fetchUserHeaderMeta();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchCategoriesList, fetchUserHeaderMeta]);

  const fetchProductsList = useCallback(
    async (isRefresh = false) => {
      if (selectedCategoryKey !== 'all' && !categoriesLoaded) {
        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        let categoryId = undefined;
        let categoryFound = true;

        if (selectedCategoryKey && selectedCategoryKey !== 'all') {
          const matchedCategory = categories.find(
            (c) => c.key?.toLowerCase() === selectedCategoryKey?.toLowerCase()
          );
          if (matchedCategory) {
            categoryId = matchedCategory.id;
          } else {
            categoryFound = false;
          }
        }

        const params = {
          categoryId,
          sort: sortBy === 'popular' ? 'newest' : sortBy,
          hasDiscount: onlyDiscounted ? true : undefined,
          minPrice: freeShippingOnly ? Math.max(minPrice || 0, 1000) : minPrice,
          maxPrice,
          page: 1,
        };

        if (!categoryFound) {
          setProducts([]);
          return;
        }

        const res = await getAllProducts(params);
        let list = Array.isArray(res.data) ? res.data : [];
        if (minRating) {
          list = list.filter(
            (p) => Number(p.averageRating ?? p.ratingAverage ?? p.rating ?? 0) >= minRating
          );
        }
        setProducts(list);
      } catch (err) {
        console.error('Failed to load products', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedCategoryKey, categories, categoriesLoaded, sortBy, onlyDiscounted, minPrice, maxPrice, minRating, freeShippingOnly]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      fetchProductsList(false);
    }, 0);
    return () => clearTimeout(id);
  }, [fetchProductsList]);

  const handlePullToRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchCategoriesList(),
      fetchUserHeaderMeta(),
      fetchProductsList(true),
    ]);
    setRefreshing(false);
  };

  const handleSelectCategoryKey = (key) => {
    setSelectedCategoryKey(key);
    setOnlyDiscounted(false);
    navigation.setParams({ categoryKey: key, onlyDiscounted: false });
  };

  const handleToggleDeals = () => {
    setOnlyDiscounted((prev) => {
      const next = !prev;
      if (next) {
        setSelectedCategoryKey('all');
      }
      return next;
    });
  };

  const activeSortOption = useMemo(
    () => SORT_OPTIONS.find((opt) => opt.key === sortBy) || SORT_OPTIONS[0],
    [sortBy]
  );

  const sectionHeading = useMemo(() => {
    if (onlyDiscounted) return t('home.dealsFilter', 'عروض %');
    if (selectedCategoryKey !== 'all') {
      const found = categories.find(
        (c) => c.key?.toLowerCase() === selectedCategoryKey?.toLowerCase()
      );
      if (found) {
        return isRTL
          ? found.nameAr || t(`categories.${found.key}`, { defaultValue: found.key })
          : found.nameEn || t(`categories.${found.key}`, { defaultValue: found.key });
      }
      return t(`categories.${selectedCategoryKey}`, { defaultValue: selectedCategoryKey });
    }
    return t('home.latestProducts', 'أحدث المنتجات');
  }, [onlyDiscounted, selectedCategoryKey, categories, isRTL, t]);

  const renderListHeader = () => (
    <View style={styles.listHeaderWrap}>
      {/* ─── 1. Hero Campaign Banner Carousel ─── */}
      <HeroCampaignBanner
        onNavigateTarget={(targetUrl) => {
          if (targetUrl?.startsWith('category:')) {
            const catKey = targetUrl.replace('category:', '').trim();
            handleSelectCategoryKey(catKey);
          } else if (targetUrl === 'deals') {
            setSelectedCategoryKey('all');
            setOnlyDiscounted(true);
          } else {
            navigation.navigate('Categories');
          }
        }}
      />

      {/* ─── 2. Category Filter Pills + Deals % Chip ─── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.categoryPillsRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {/* "All" Pill */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={() => handleSelectCategoryKey('all')}
          style={[
            styles.categoryPill,
            selectedCategoryKey === 'all' && !onlyDiscounted && styles.categoryPillActive,
          ]}
        >
          <Text
            style={[
              styles.categoryPillText,
              selectedCategoryKey === 'all' && !onlyDiscounted && styles.categoryPillTextActive,
            ]}
          >
            {t('home.allFilter', 'الكل')}
          </Text>
        </TouchableOpacity>

        {/* Dynamic Categories */}
        {categories.map((cat) => {
          const isActive =
            !onlyDiscounted &&
            selectedCategoryKey?.toLowerCase() === cat.key?.toLowerCase();
          const label = isRTL
            ? cat.nameAr || t(`categories.${cat.key}`, { defaultValue: cat.key })
            : cat.nameEn || t(`categories.${cat.key}`, { defaultValue: cat.key });

          return (
            <TouchableOpacity
              key={`cat-${cat.id || cat.key}`}
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.8}
              onPress={() => handleSelectCategoryKey(cat.key)}
              style={[styles.categoryPill, isActive && styles.categoryPillActive]}
            >
              <Text
                style={[styles.categoryPillText, isActive && styles.categoryPillTextActive]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}

        {/* Special Deals % Pill */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={handleToggleDeals}
          style={[
            styles.dealsPill,
            onlyDiscounted && styles.dealsPillActive,
          ]}
        >
          <Text
            style={[
              styles.dealsPillText,
              onlyDiscounted && styles.dealsPillTextActive,
            ]}
          >
            {t('home.dealsFilter', 'عروض %')}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ─── 3. Latest Products Header + Sort Pill ─── */}
      <View style={[styles.sectionHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <Text style={styles.sectionTitle} numberOfLines={1}>
          {sectionHeading}
        </Text>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={() => setSortModalVisible(true)}
          style={[styles.sortTriggerPill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          <MaterialCommunityIcons name="swap-vertical" size={16} color={colors.textPrimary} />
          <Text style={styles.sortTriggerText}>{t(activeSortOption.labelKey)}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── Top Brand Header & Smart Search Bar ─── */}
      <View
        style={[
          styles.topHeaderContainer,
          { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6 },
        ]}
      >
        <View style={[styles.headerTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {/* Brand Identity + Delivery Location */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={() => {
              if (!userId) {
                navigation.navigate('Login');
              } else {
                navigation.navigate('Profile');
              }
            }}
            style={[styles.brandGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.brandIconBox}>
              <MaterialCommunityIcons name="shopping-outline" size={22} color="#FFFFFF" />
            </View>
            <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.brandTitle}>Egy-Shop</Text>
              <View style={[styles.deliverRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.deliverText}>
                  {t('home.deliverTo', 'التوصيل إلى:')}{' '}
                  {deliveryCity || t('home.defaultCity', 'القاهرة')}
                </Text>
                <MaterialCommunityIcons name="menu-down" size={16} color={colors.accent} />
              </View>
            </View>
          </TouchableOpacity>

          {/* Circular Action Icon Buttons (Notifications & Wishlist) */}
          <View style={[styles.headerIconsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {/* Notifications Button */}
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('profile.notificationsAction', 'إشعارات التطبيق')}
              onPress={() => {
                if (!userId) {
                  navigation.navigate('Login');
                } else {
                  navigation.navigate('Notifications');
                }
              }}
              activeOpacity={0.8}
              style={styles.headerIconButton}
            >
              <MaterialCommunityIcons name="bell-outline" size={21} color={colors.textPrimary} />
              {userId && unreadNotificationsCount > 0 && (
                <View style={styles.notifDot} />
              )}
            </TouchableOpacity>

            {/* Wishlist Button with Badge */}
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('wishlist.title', 'المفضلة')}
              onPress={() => {
                if (!userId) {
                  navigation.navigate('Login');
                } else {
                  navigation.navigate('Wishlist');
                }
              }}
              activeOpacity={0.8}
              style={styles.headerIconButton}
            >
              <MaterialCommunityIcons name="heart-outline" size={21} color={colors.textPrimary} />
              {userId && wishlistCount > 0 && (
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeText}>
                    {wishlistCount > 99 ? '99+' : wishlistCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Elevated Smart Search Bar */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.88}
          onPress={() => navigation.navigate('Search')}
          style={[styles.searchBarButton, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          <MaterialCommunityIcons name="magnify" size={21} color={colors.textPrimary} />
          <Text
            numberOfLines={1}
            style={[styles.searchBarPlaceholder, { textAlign: isRTL ? 'right' : 'left' }]}
          >
            {t('search.placeholder') || t('buyer.search')}
          </Text>
          <View style={[styles.smartSearchPill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <MaterialCommunityIcons name="auto-fix" size={13} color={colors.accentText} />
            <Text style={styles.smartSearchPillText}>
              {t('home.smartSearch', 'بحث ذكي')}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* ─── Main Products 2-Column FlatList ─── */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <StoreLoader />
        </View>
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={[
            styles.gridContentContainer,
            { paddingBottom: floatingNavClearance },
          ]}
          columnWrapperStyle={styles.gridColumnWrapper}
          ListHeaderComponent={renderListHeader}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handlePullToRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              compact={true}
              onPress={() =>
                navigation.navigate('ProductDetails', {
                  productId: item.id,
                  product: item,
                })
              }
              onCategoryPress={(catKey) => handleSelectCategoryKey(catKey)}
            />
          )}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <MaterialCommunityIcons name="package-variant" size={38} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{t('buyer.noProducts')}</Text>
              <Text style={styles.emptySubtitle}>
                {isRTL
                  ? 'لم يتم العثور على منتجات مطابقة لهذا القسم أو الفلتر حالياً.'
                  : 'No products currently match this category or filter selection.'}
              </Text>
              {(selectedCategoryKey !== 'all' || onlyDiscounted) && (
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  activeOpacity={0.85}
                  onPress={() => {
                    handleSelectCategoryKey('all');
                    setOnlyDiscounted(false);
                  }}
                  style={styles.resetFilterButton}
                >
                  <Text style={styles.resetFilterButtonText}>
                    {t('buyer.allCategories')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}

      {/* ─── Filter & Sort Bottom Sheet ─── */}
      <FilterSortSheet
        visible={sortModalVisible}
        onClose={() => setSortModalVisible(false)}
        categories={categories}
        resultsCount={products.length}
        initialFilters={{
          sortBy,
          categoryKey: selectedCategoryKey,
          pricePresetKey,
          color: selectedColor,
          minRating,
          onlyDiscounted,
          freeShippingOnly,
        }}
        onApply={(next) => {
          setSortBy(next.sortBy || 'newest');
          setSelectedCategoryKey(next.categoryKey || 'all');
          setPricePresetKey(next.pricePresetKey || 'all');
          setMinPrice(next.minPrice);
          setMaxPrice(next.maxPrice);
          setSelectedColor(next.color || null);
          setMinRating(next.minRating || null);
          setOnlyDiscounted(Boolean(next.onlyDiscounted));
          setFreeShippingOnly(Boolean(next.freeShippingOnly));
        }}
      />
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  screen: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topHeaderContainer: {
    backgroundColor: c.screenBg,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  headerTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandGroup: {
    alignItems: 'center',
    gap: 10,
  },
  brandIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#113932',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: c.textPrimary,
    letterSpacing: -0.2,
  },
  deliverRow: {
    alignItems: 'center',
    gap: 2,
    marginTop: 1,
  },
  deliverText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSecondary,
  },
  headerIconsGroup: {
    alignItems: 'center',
    gap: 10,
  },
  headerIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.05,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: c.accent,
    borderWidth: 1.5,
    borderColor: c.cardBg,
  },
  headerBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: c.accent,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: c.cardBg,
  },
  headerBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
  searchBarButton: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    height: 50,
    paddingHorizontal: 14,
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
  searchBarPlaceholder: {
    flex: 1,
    fontSize: 13.5,
    color: c.textMuted,
    marginHorizontal: 10,
  },
  smartSearchPill: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  smartSearchPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: c.accentText,
  },
  listHeaderWrap: {
    marginBottom: 4,
  },
  categoryPillsRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    alignItems: 'center',
  },
  categoryPill: {
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  categoryPillActive: {
    backgroundColor: c.primaryCta,
    borderColor: c.primaryCta,
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.textSecondary : c.textPrimary,
  },
  categoryPillTextActive: {
    color: '#F6F4EF',
    fontWeight: '800',
  },
  dealsPill: {
    backgroundColor: c.accentSoft,
    borderWidth: 1,
    borderColor: c.accentBorder,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  dealsPillActive: {
    backgroundColor: c.accent,
    borderColor: c.accent,
  },
  dealsPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.accentText,
  },
  dealsPillTextActive: {
    color: '#FFFFFF',
  },
  sectionHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    color: c.textPrimary,
    flex: 1,
  },
  sortTriggerPill: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  sortTriggerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.textPrimary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridContentContainer: {
    flexGrow: 1,
  },
  gridColumnWrapper: {
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 48,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: c.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  resetFilterButton: {
    backgroundColor: c.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  resetFilterButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  sortModalOverlay: {
    flex: 1,
    backgroundColor: isDark ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sortSheet: {
    backgroundColor: c.elevatedBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  sortSheetHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  sortSheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: c.textPrimary,
  },
  sortOptionRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 6,
  },
  sortOptionRowActive: {
    backgroundColor: c.primarySoft,
  },
  sortOptionText: {
    fontSize: 14,
    fontWeight: '700',
    color: c.textPrimary,
  },
  sortOptionTextActive: {
    color: c.primary,
    fontWeight: '800',
  },
}));
