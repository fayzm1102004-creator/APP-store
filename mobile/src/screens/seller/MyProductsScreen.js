import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  RefreshControl,
  Platform,
  StatusBar,
  I18nManager,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMyProducts, deleteProduct, quickUpdateProductStock } from '../../api/productsApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

export default function MyProductsScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const startAlign = isRTL !== I18nManager.isRTL ? 'flex-end' : 'flex-start';
  const isFocused = useIsFocused();
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'active' | 'lowStock' | 'outOfStock'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const fetchData = useCallback(async (isPull = false) => {
    try {
      if (isPull) setRefreshing(true);
      const res = await getMyProducts();
      setProducts(Array.isArray(res?.data) ? res.data : []);
    } catch (error) {
      console.error('Failed to load seller products', error);
      Alert.alert(t('common.error'), t('common.error'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    if (isFocused) {
      Promise.resolve().then(() => fetchData(false));
    }
  }, [isFocused, fetchData]);

  const lowStockCount = useMemo(
    () => products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const stock = Number(p.stock) || 0;
      if (activeFilter === 'active' && stock <= 0) return false;
      if (activeFilter === 'lowStock' && !(stock > 0 && stock <= 5)) return false;
      if (activeFilter === 'outOfStock' && stock > 0) return false;
      if (!q) return true;
      const name = String(p.name || p.nameAr || p.nameEn || '').toLowerCase();
      const sku = String(p.sku || '').toLowerCase();
      const cat = String(p.categoryKey || '').toLowerCase();
      return name.includes(q) || sku.includes(q) || cat.includes(q);
    });
  }, [products, activeFilter, searchQuery]);

  const handleToggleStock = async (product, nextActive) => {
    if (togglingId) return;
    try {
      setTogglingId(product.id);
      const nextStock = nextActive ? Math.max(1, Number(product.stock) || 10) : 0;
      await quickUpdateProductStock(product.id, { stock: nextStock });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p))
      );
    } catch {
      Alert.alert(t('common.error'), t('common.error'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = (id) => {
    Alert.alert(t('common.delete'), t('common.areYouSure'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProduct(id);
            fetchData(true);
          } catch {
            Alert.alert(t('common.error'), t('common.error'));
          }
        },
      },
    ]);
  };

  const renderProductRow = ({ item }) => {
    const stock = Number(item.stock) || 0;
    const isActive = stock > 0;
    const isLow = stock > 0 && stock <= 5;
    const rawImg =
      (Array.isArray(item.imageUrls) && item.imageUrls[0]) || item.imageUrl || item.thumbnail || null;
    const imageUrl = rawImg ? getImageUrl(rawImg) : null;
    const name = isRTL ? item.nameAr || item.name : item.nameEn || item.name;

    return (
      <View style={[styles.productCard, { flexDirection: rowDirection }]}>
        {/* Product Thumbnail */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => navigation.navigate('AddEditProduct', { product: item })}
          style={styles.thumbBox}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.thumbImage}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
          ) : (
            <MaterialCommunityIcons name="package-variant" size={28} color={colors.textMuted} />
          )}
        </TouchableOpacity>

        {/* Product Info */}
        <View style={[styles.infoCol, { alignItems: startAlign }]}>
          <Text numberOfLines={1} style={styles.productName}>
            {name}
          </Text>
          <Text style={styles.productPrice}>{formatCurrency(item.price || 0)}</Text>

          {/* Stock Badge Pill */}
          <View
            style={[
              styles.stockPill,
              !isActive
                ? styles.stockPillOut
                : isLow
                  ? styles.stockPillLow
                  : styles.stockPillGood,
            ]}
          >
            <Text
              style={[
                styles.stockPillText,
                !isActive
                  ? styles.stockPillTextOut
                  : isLow
                    ? styles.stockPillTextLow
                    : styles.stockPillTextGood,
              ]}
            >
              {!isActive
                ? t('sellerProducts.outOfStock', 'نفد المخزون')
                : isLow
                  ? t('sellerProducts.lowStockOnly', { count: stock })
                  : t('sellerProducts.inStockCount', { count: stock })}
            </Text>
          </View>
        </View>

        {/* Controls Column: Toggle Switch + Edit Pencil */}
        <View style={styles.controlsCol}>
          <Switch
            value={isActive}
            disabled={togglingId === item.id}
            onValueChange={(val) => handleToggleStock(item, val)}
            trackColor={{ false: colors.subtleBorder, true: colors.primaryCta }}
            thumbColor="#F6F4EF"
          />

          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('common.edit')}
            onPress={() => navigation.navigate('AddEditProduct', { product: item })}
            onLongPress={() => handleDelete(item.id)}
            style={styles.editIconBtn}
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name="pencil-outline" size={17} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header ("منتجاتي" + Count + "+ منتج جديد") ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: rowDirection,
          },
        ]}
      >
        <View style={[styles.headerStart, { flexDirection: rowDirection }]}>
          <Text style={styles.headerTitle}>{t('seller.myProducts', 'منتجاتي')}</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{products.length}</Text>
          </View>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => navigation.navigate('AddEditProduct')}
          style={[styles.newProductBtn, { flexDirection: rowDirection }]}
        >
          <MaterialCommunityIcons name="plus" size={17} color="#F6F4EF" />
          <Text style={styles.newProductBtnText}>
            {t('sellerProducts.newProductBtn', 'منتج جديد')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── 1. Search Bar ─── */}
      <View style={[styles.searchBar, { flexDirection: rowDirection }]}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textPrimary} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('sellerProducts.searchPlaceholder', 'ابحث باسم المنتج أو كود SKU...')}
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { textAlign: isRTL ? 'right' : 'left' }]}
          returnKeyType="search"
        />
        <MaterialCommunityIcons name="tune-variant" size={19} color={colors.textSecondary} />
      </View>

      {/* ─── 2. Horizontal Filter Pills ─── */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filtersRow, { flexDirection: rowDirection }]}
        >
          {[
            {
              key: 'all',
              label: t('sellerProducts.filterAll', { count: products.length }),
              tone: 'default',
            },
            {
              key: 'active',
              label: t('sellerProducts.filterActive', 'نشط'),
              tone: 'default',
            },
            {
              key: 'lowStock',
              label: t('sellerProducts.filterLowStock', { count: lowStockCount }),
              tone: 'accent',
            },
            {
              key: 'outOfStock',
              label: t('sellerProducts.filterOutOfStock', 'نفد المخزون'),
              tone: 'default',
            },
          ].map((pill) => {
            const isSelected = activeFilter === pill.key;
            const isAccent = pill.tone === 'accent';
            return (
              <TouchableOpacity
                key={pill.key}
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.8}
                onPress={() => setActiveFilter(pill.key)}
                style={[
                  styles.filterPill,
                  isAccent && !isSelected && styles.filterPillAccentSoft,
                  isSelected && (isAccent ? styles.filterPillAccentActive : styles.filterPillActive),
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    isAccent && !isSelected && styles.filterPillTextAccentSoft,
                    isSelected && styles.filterPillTextActive,
                  ]}
                >
                  {pill.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ─── 3. Products List ─── */}
      {loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <StoreLoader />
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => `sp-${item.id}`}
          renderItem={renderProductRow}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: floatingNavClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchData(true)}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={() => (
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons
                name="package-variant-closed"
                size={42}
                color={colors.primary}
              />
              <Text style={styles.emptyText}>
                {t('sellerProducts.noProductsMatch', 'لا توجد منتجات مطابقة لهذا الفلتر')}
              </Text>
            </View>
          )}
        />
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
  headerStart: {
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: c.textPrimary,
  },
  countPill: {
    minWidth: 32,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 9,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  newProductBtn: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.primaryCta,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  newProductBtnText: {
    color: '#F6F4EF',
    fontSize: 13,
    fontWeight: '800',
  },
  searchBar: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    height: 48,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: c.textPrimary,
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterPillActive: {
    backgroundColor: c.primaryCta,
    borderColor: c.primaryCta,
  },
  filterPillAccentSoft: {
    backgroundColor: c.accentSoft,
    borderColor: c.accentBorder,
  },
  filterPillAccentActive: {
    backgroundColor: c.accent,
    borderColor: c.accent,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? c.textSecondary : c.textPrimary,
  },
  filterPillTextAccentSoft: {
    color: c.accentText,
    fontWeight: '800',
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
  listContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  productCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    gap: 12,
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
  thumbBox: {
    width: 78,
    height: 78,
    borderRadius: 15,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
    opacity: isDark ? 0.95 : 1,
  },
  infoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  productName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 3,
  },
  productPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
    marginBottom: 6,
  },
  stockPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stockPillGood: {
    backgroundColor: c.primarySoft,
  },
  stockPillLow: {
    backgroundColor: c.accentSoft,
  },
  stockPillOut: {
    backgroundColor: c.softSurface,
  },
  stockPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  stockPillTextGood: {
    color: c.primary,
  },
  stockPillTextLow: {
    color: c.accentText,
  },
  stockPillTextOut: {
    color: c.textSecondary,
  },
  controlsCol: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  editIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: isDark ? c.inputBg : c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '700',
    color: c.textSecondary,
  },
}));
