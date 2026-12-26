import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Platform,
  StatusBar,
  I18nManager,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { getCategories } from '../../api/categoriesApi';
import { getCategoryIconName } from '../../utils/categoryIcons';
import { getImageUrl } from '../../utils/imageUrl';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

const CATEGORY_FALLBACK_IMAGES = {
  clothing:
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=450&auto=format&fit=crop&q=80',
  electronics:
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=450&auto=format&fit=crop&q=80',
  home:
    'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?w=450&auto=format&fit=crop&q=80',
  shoes:
    'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=450&auto=format&fit=crop&q=80',
  accessories:
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=450&auto=format&fit=crop&q=80',
  beauty:
    'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=450&auto=format&fit=crop&q=80',
  sports:
    'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=450&auto=format&fit=crop&q=80',
  kids:
    'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=450&auto=format&fit=crop&q=80',
};

export default function CategoriesScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n?.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const startAlign = isRTL !== I18nManager.isRTL ? 'flex-end' : 'flex-start';
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [categories, setCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCategories = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const res = await getCategories();
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load categories', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadCategories(false);
    }, 0);
    return () => clearTimeout(id);
  }, [loadCategories]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => {
      const key = String(c.key || '').toLowerCase();
      const ar = String(c.nameAr || t(`categories.${c.key}`, { defaultValue: c.key })).toLowerCase();
      const en = String(c.nameEn || c.key || '').toLowerCase();
      return key.includes(q) || ar.includes(q) || en.includes(q);
    });
  }, [categories, searchQuery, t]);

  const handleSelectCategory = (categoryKey) => {
    navigation.navigate('Catalog', { categoryKey, onlyDiscounted: false });
  };

  const renderListHeader = () => (
    <View style={styles.listHeader}>
      {/* End of Season Promo Banner */}
      <TouchableOpacity
        accessible={true}
        accessibilityRole="button"
        activeOpacity={0.9}
        onPress={() => navigation.navigate('Catalog', { categoryKey: 'all', onlyDiscounted: true })}
        style={[styles.promoCard, { flexDirection: rowDirection }]}
      >
        <View style={styles.promoDecorGlow} />

        <View style={{ flex: 1, alignItems: startAlign }}>
          <Text style={styles.promoTitle}>
            {t('categoriesScreen.seasonSaleTitle', 'عروض نهاية الموسم')}
          </Text>
          <Text style={styles.promoSub}>
            {t('categoriesScreen.seasonSaleSub', 'خصومات تصل إلى 40% على مختاراتنا')}
          </Text>
        </View>

        <View style={styles.promoCtaPill}>
          <Text style={styles.promoCtaText}>{t('categoriesScreen.discoverBtn', 'اكتشف')}</Text>
        </View>
      </TouchableOpacity>
    </View>
  );

  const renderCategoryCard = ({ item }) => {
    const normalizedKey = String(item.key || '').toLowerCase().trim();
    const label = isRTL
      ? item.nameAr || t(`categories.${item.key}`, { defaultValue: item.key })
      : item.nameEn || t(`categories.${item.key}`, { defaultValue: item.key });
    const count = item.productsCount ?? item.productCount ?? null;
    const rawImg = item.imageUrl ? getImageUrl(item.imageUrl) : CATEGORY_FALLBACK_IMAGES[normalizedKey] || null;

    return (
      <AnimatedPressable
        accessible={true}
        accessibilityRole="button"
        scaleTo={0.97}
        onPress={() => handleSelectCategory(item.key)}
        containerStyle={styles.cardWrapper}
        style={styles.categoryCard}
      >
        {/* Soft Sage Visual Frame */}
        <View style={styles.cardImageBox}>
          {rawImg ? (
            <Image
              source={{ uri: rawImg }}
              style={styles.cardImage}
              contentFit="cover"
              transition={200}
              cachePolicy="memory-disk"
            />
          ) : (
            <MaterialCommunityIcons
              name={getCategoryIconName(item.key)}
              size={38}
              color={colors.primary}
            />
          )}
        </View>

        {/* Category Name & Item Count */}
        <View style={[styles.cardTextBlock, { alignItems: startAlign }]}>
          <Text numberOfLines={1} style={styles.categoryTitle}>
            {label}
          </Text>
          <Text numberOfLines={1} style={styles.categoryCount}>
            {count != null && Number(count) > 0
              ? t('categoriesScreen.productsCount', { count: Number(count).toLocaleString() })
              : t('categoriesScreen.browseSection', 'تصفح القسم')}
          </Text>
        </View>
      </AnimatedPressable>
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header ("الأقسام" + Filter Button) ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: rowDirection,
          },
        ]}
      >
        <Text style={styles.topHeaderTitle}>{t('buyer.categories', 'الأقسام')}</Text>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('common.filter')}
          onPress={() => navigation.navigate('Search')}
          style={styles.filterCircleBtn}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="tune-variant" size={20} color={colors.textPrimary} />
          <View style={styles.filterAccentDot} />
        </TouchableOpacity>
      </View>

      {/* ─── 1. Live Category Search Input ─── */}
      <View style={[styles.searchBar, { flexDirection: rowDirection }]}>
        <MaterialCommunityIcons
          name="magnify"
          size={20}
          color={isDark ? colors.primary : colors.textPrimary}
        />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('categoriesScreen.searchPlaceholder', 'ابحث عن قسم أو ماركة...')}
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { textAlign: isRTL ? 'right' : 'left' }]}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* ─── 2. Promo Banner + 2-Column Categories Grid ─── */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <StoreLoader />
        </View>
      ) : (
        <FlatList
          data={filteredCategories}
          numColumns={2}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          keyExtractor={(item) => `cat-grid-${item.id || item.key}`}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: floatingNavClearance },
          ]}
          columnWrapperStyle={styles.columnWrapper}
          ListHeaderComponent={renderListHeader}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadCategories(true)}
              colors={[colors.primary]}
            />
          }
          renderItem={renderCategoryCard}
          ListEmptyComponent={() => (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                {t('categoriesScreen.noCategoriesMatch', 'لا توجد أقسام مطابقة لبحثك')}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  screen: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topHeaderBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  topHeaderTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: c.textPrimary,
  },
  filterCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
        shadowRadius: 5,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  filterAccentDot: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: c.accent,
    borderWidth: 1.5,
    borderColor: c.screenBg,
  },
  searchBar: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    height: 48,
    marginHorizontal: 16,
    marginBottom: 14,
    paddingHorizontal: 14,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.04,
        shadowRadius: 6,
      },
      android: { elevation: 1.5 },
      default: {},
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: c.textPrimary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  listHeader: {
    marginBottom: 16,
  },
  promoCard: {
    backgroundColor: c.promoBg,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 18,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.promoBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#113932',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: isDark ? 0.35 : 0.16,
        shadowRadius: 12,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  promoDecorGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    left: -20,
    top: -30,
  },
  promoTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#F6F4EF',
    marginBottom: 4,
  },
  promoSub: {
    fontSize: 12,
    color: isDark ? c.textSecondary : 'rgba(229, 237, 233, 0.85)',
  },
  promoCtaPill: {
    backgroundColor: c.accent,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  promoCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardWrapper: {
    width: '48.2%',
  },
  categoryCard: {
    width: '100%',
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
    height: 112,
    borderRadius: 15,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardTextBlock: {
    paddingTop: 10,
    paddingHorizontal: 4,
    paddingBottom: 2,
  },
  categoryTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 2,
  },
  categoryCount: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSecondary,
  },
  emptyBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: c.textSecondary,
    fontWeight: '700',
  },
}));
