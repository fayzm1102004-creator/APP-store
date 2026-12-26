import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
  TextInput,
  Platform,
  StyleSheet,
  I18nManager,
  Share,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSellerStore } from '../../api/productsApi';
import ProductCard from '../../components/ProductCard';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

const SORT_OPTIONS = [
  { key: 'newest', labelKey: 'filters.newest', icon: 'clock-outline' },
  { key: 'price_asc', labelKey: 'filters.priceAsc', icon: 'sort-numeric-ascending' },
  { key: 'price_desc', labelKey: 'filters.priceDesc', icon: 'sort-numeric-descending' },
  { key: 'rating', labelKey: 'product.customerReviews', icon: 'star-outline' },
];

export default function SellerStoreScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { sellerId, sellerName: initialSellerName } = route.params || {};
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n?.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';

  const [storeData, setStoreData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [isStoreClosed, setIsStoreClosed] = useState(false);

  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [showSearch, setShowSearch] = useState(false);

  const fetchStore = useCallback(
    async (isRefresh = false) => {
      if (!sellerId) return;
      try {
        if (isRefresh) {
          setRefreshing(true);
        }
        setError(false);
        setIsStoreClosed(false);

        const res = await getSellerStore(sellerId, {
          categoryId: selectedCategoryId || undefined,
          search: searchQuery.trim() || undefined,
          sort: sortBy,
        });

        setStoreData(res.data);
      } catch (err) {
        console.error('Failed to load seller storefront', err);
        setError(true);
        setIsStoreClosed(err?.response?.status === 404);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [sellerId, selectedCategoryId, searchQuery, sortBy]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      fetchStore();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchStore]);

  const handlePullToRefresh = () => {
    fetchStore(true);
  };

  const handleShareStore = async () => {
    try {
      const title = storeData?.sellerName || initialSellerName || t('store.storefront');
      await Share.share({
        message: `${title} — Egy-Shop`,
      });
    } catch {
      // User dismissed share
    }
  };

  // Theme tokens (Table 1: Storefront Light + Forest-Charcoal Dark)
  const canvasBg = colors.screenBg;
  const cardBg = colors.cardBg;
  const subtleBg = isDark ? colors.softSurface : '#DCE7E3';
  const primaryCtaBg = isDark ? colors.primaryCta : '#113932';
  const primaryInk = isDark ? '#48A996' : '#113932';
  const softPrimaryBg = isDark ? '#1B2D29' : '#DCE7E3';
  const accentColor = isDark ? '#E56B47' : '#C85A38';
  const starColor = isDark ? '#EAB348' : '#D99B26';
  const floatingBtnBg = isDark ? 'rgba(26,31,29,0.85)' : 'rgba(255,255,255,0.92)';

  const renderHeader = () => {
    if (!storeData) return null;

    const joinDate = storeData.joinedAt
      ? new Date(storeData.joinedAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
        })
      : '';

    return (
      <View style={{ marginBottom: 10 }}>
        {/* Cover Banner (#113932 with subtle geometric curves) */}
        <View
          style={[
            styles.coverBanner,
            { paddingTop: Math.max(insets.top, 12) + 8 },
          ]}
        >
          <View
            style={[
              styles.coverArcOne,
              {
                borderColor: isDark
                  ? 'rgba(72,169,150,0.12)'
                  : 'rgba(246,244,239,0.12)',
              },
            ]}
          />
          <View
            style={[
              styles.coverArcTwo,
              {
                borderColor: isDark
                  ? 'rgba(72,169,150,0.12)'
                  : 'rgba(246,244,239,0.10)',
              },
            ]}
          />

          {/* Floating top action bar */}
          <View style={[styles.coverTopRow, { flexDirection: rowDirection }]}>
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={() => navigation.goBack()}
              style={[styles.floatingCircleBtn, { backgroundColor: floatingBtnBg }]}
            >
              <MaterialCommunityIcons
                name={isRTL ? 'arrow-right' : 'arrow-left'}
                size={20}
                color={colors.textPrimary}
              />
            </TouchableOpacity>

            <View style={[styles.coverEndGroup, { flexDirection: rowDirection }]}>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={t('store.searchInStore')}
                onPress={() => setShowSearch((prev) => !prev)}
                style={[styles.floatingCircleBtn, { backgroundColor: floatingBtnBg }]}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={20}
                  color={colors.textPrimary}
                />
              </TouchableOpacity>

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={t('common.share')}
                onPress={handleShareStore}
                style={[styles.floatingCircleBtn, { backgroundColor: floatingBtnBg }]}
              >
                <MaterialCommunityIcons
                  name="share-variant-outline"
                  size={19}
                  color={colors.textPrimary}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Overlapping Store Identity Card */}
        <View style={{ paddingHorizontal: 14, marginTop: -38 }}>
          <View
            style={[
              styles.identityCard,
              { backgroundColor: cardBg, borderColor: colors.border },
              !isDark && shadows.soft,
            ]}
          >
            <View style={[styles.identityTopRow, { flexDirection: rowDirection }]}>
              <View style={[styles.storeLogoTile, { backgroundColor: subtleBg }]}>
                <MaterialCommunityIcons
                  name="storefront-outline"
                  size={28}
                  color={primaryInk}
                />
              </View>

              <View style={{ flex: 1 }}>
                <View style={[styles.nameVerifyRow, { flexDirection: rowDirection }]}>
                  <Text
                    numberOfLines={1}
                    style={[styles.storeTitle, { color: colors.textPrimary }]}
                  >
                    {storeData.sellerName || initialSellerName}
                  </Text>
                  <MaterialCommunityIcons
                    name="check-decagram"
                    size={17}
                    color={primaryInk}
                  />
                </View>

                <Text
                  numberOfLines={1}
                  style={[styles.storeSubtitle, { color: colors.textSecondary, textAlign }]}
                >
                  {storeData.dispatchCity
                    ? t('store.dispatchFrom', { city: storeData.dispatchCity })
                    : t('store.verifiedSeller')}
                  {joinDate ? ` • ${t('store.memberSince', { date: joinDate })}` : ''}
                </Text>
              </View>
            </View>

            {/* Metrics Bar (Rating | Products | Verified) */}
            <View
              style={[
                styles.metricsBar,
                {
                  flexDirection: rowDirection,
                  borderTopColor: colors.border,
                },
              ]}
            >
              <View style={styles.metricCol}>
                <View style={[styles.ratingInline, { flexDirection: rowDirection }]}>
                  <MaterialCommunityIcons name="star" size={16} color={starColor} />
                  <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {storeData.averageRating > 0 ? storeData.averageRating.toFixed(1) : '—'}
                  </Text>
                </View>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  {storeData.totalReviews > 0
                    ? t('product.ratingsCount', { count: storeData.totalReviews })
                    : t('store.noReviewsYet')}
                </Text>
              </View>

              <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

              <View style={styles.metricCol}>
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {storeData.totalProducts || 0}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  {t('store.productsCount', { count: storeData.totalProducts || 0 })}
                </Text>
              </View>

              <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />

              <View style={styles.metricCol}>
                <Text style={[styles.metricValue, { color: primaryInk }]}>
                  {storeData.dispatchCity || '🇪🇬'}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  {t('store.verifiedSeller')}
                </Text>
              </View>
            </View>
          </View>

          {/* Optional Search Bar */}
          {showSearch && (
            <View
              style={[
                styles.searchBox,
                {
                  flexDirection: rowDirection,
                  backgroundColor: cardBg,
                  borderColor: colors.border,
                },
              ]}
            >
              <MaterialCommunityIcons name="magnify" size={19} color={colors.textSecondary} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={() => fetchStore()}
                returnKeyType="search"
                placeholder={t('store.searchInStore')}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.textPrimary, textAlign }]}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <MaterialCommunityIcons
                    name="close-circle"
                    size={17}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>

        {/* Category Underline Tabs Strip */}
        {Array.isArray(storeData.categories) && storeData.categories.length > 0 && (
          <View
            style={[
              styles.tabsBar,
              { backgroundColor: canvasBg, borderBottomColor: colors.border },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: rowDirection,
                paddingHorizontal: 14,
                gap: 18,
              }}
            >
              <TouchableOpacity
                onPress={() => setSelectedCategoryId(null)}
                style={[
                  styles.tabItem,
                  selectedCategoryId === null && {
                    borderBottomWidth: 2.5,
                    borderBottomColor: accentColor,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color:
                        selectedCategoryId === null
                          ? colors.textPrimary
                          : colors.textSecondary,
                      fontWeight: selectedCategoryId === null ? '800' : '600',
                    },
                  ]}
                >
                  {t('store.allCategories')} ({storeData.totalProducts})
                </Text>
              </TouchableOpacity>

              {storeData.categories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                const title = isRTL ? cat.nameAr : cat.nameEn;
                return (
                  <TouchableOpacity
                    key={`cat-${cat.id}`}
                    onPress={() => setSelectedCategoryId(cat.id)}
                    style={[
                      styles.tabItem,
                      active && {
                        borderBottomWidth: 2.5,
                        borderBottomColor: accentColor,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabLabel,
                        {
                          color: active ? colors.textPrimary : colors.textSecondary,
                          fontWeight: active ? '800' : '600',
                        },
                      ]}
                    >
                      {title} ({cat.productCount})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Sort Pills Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            flexDirection: rowDirection,
            paddingHorizontal: 14,
            paddingTop: 10,
            gap: 8,
          }}
        >
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setSortBy(opt.key)}
                style={[
                  styles.sortPill,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: active ? softPrimaryBg : cardBg,
                    borderColor: active ? primaryCtaBg : colors.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={opt.icon}
                  size={14}
                  color={active ? primaryInk : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.sortPillText,
                    { color: active ? primaryInk : colors.textSecondary },
                  ]}
                >
                  {t(opt.labelKey)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  if (loading && !storeData) {
    return (
      <View style={[styles.centerState, { backgroundColor: canvasBg }]}>
        <StoreLoader />
      </View>
    );
  }

  if (error || !storeData) {
    return (
      <View style={[styles.centerState, { backgroundColor: canvasBg, paddingHorizontal: 24 }]}>
        <MaterialCommunityIcons
          name={isStoreClosed ? 'store-off-outline' : 'alert-circle-outline'}
          size={52}
          color={accentColor}
        />
        <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
          {isStoreClosed ? t('store.closedTitle') : t('store.notFound')}
        </Text>
        {isStoreClosed && (
          <Text style={[styles.errorDesc, { color: colors.textSecondary }]}>
            {t('store.closedDesc')}
          </Text>
        )}
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.backActionBtn, { backgroundColor: primaryCtaBg }]}
        >
          <Text style={styles.backActionBtnText}>{t('common.back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: canvasBg }}>
      <StatusBar barStyle="light-content" backgroundColor="#113932" />

      <FlatList
        data={storeData.products || []}
        numColumns={2}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 32 }}
        columnWrapperStyle={{ paddingHorizontal: 10, justifyContent: 'space-between' }}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullToRefresh}
            colors={[primaryInk]}
          />
        }
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            compact
            onPress={() =>
              navigation.navigate('ProductDetails', {
                productId: item.id,
                product: item,
              })
            }
          />
        )}
        ListEmptyComponent={() => (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons
              name="package-variant-closed"
              size={52}
              color={colors.textMuted}
            />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {searchQuery || selectedCategoryId
                ? t('store.noProductsFound')
                : t('store.emptyStore')}
            </Text>
            {(searchQuery || selectedCategoryId) && (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSelectedCategoryId(null);
                }}
                style={[styles.clearFilterBtn, { borderColor: accentColor }]}
              >
                <Text style={[styles.clearFilterText, { color: accentColor }]}>
                  {t('common.clearAll')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBanner: {
    backgroundColor: '#113932',
    height: 148,
    paddingHorizontal: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  coverArcOne: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 28,
    top: -80,
    right: -50,
  },
  coverArcTwo: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 22,
    bottom: -90,
    left: -30,
  },
  coverTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  coverEndGroup: {
    alignItems: 'center',
    gap: 10,
  },
  floatingCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  identityTopRow: {
    alignItems: 'center',
    gap: 12,
  },
  storeLogoTile: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameVerifyRow: {
    alignItems: 'center',
    gap: 6,
  },
  storeTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  storeSubtitle: {
    fontSize: 12,
    marginTop: 3,
  },
  metricsBar: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  ratingInline: {
    alignItems: 'center',
    gap: 4,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '900',
  },
  metricLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 26,
  },
  searchBox: {
    marginTop: 10,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  tabsBar: {
    marginTop: 12,
    borderBottomWidth: 1,
  },
  tabItem: {
    paddingVertical: 10,
  },
  tabLabel: {
    fontSize: 13,
  },
  sortPill: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    gap: 5,
  },
  sortPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 12,
  },
  errorDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  backActionBtn: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 999,
  },
  backActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 10,
  },
  clearFilterBtn: {
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
