import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  Switch,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCurrency } from '../../utils/currency';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const COLOR_SWATCHES = [
  { key: 'ivory', hex: '#EDEAE0' },
  { key: 'green', hex: '#113932' },
  { key: 'black', hex: '#181A18' },
  { key: 'terracotta', hex: '#D95D39' },
  { key: 'sage', hex: '#DCE7E3' },
];

const PRICE_PRESETS = [
  { key: 'all', min: 0, max: 5000, leftPct: 0, rightPct: 100 },
  { key: 'budget', min: 0, max: 1000, leftPct: 0, rightPct: 30 },
  { key: 'mid', min: 500, max: 3500, leftPct: 18, rightPct: 76 },
  { key: 'premium', min: 2000, max: 5000, leftPct: 45, rightPct: 100 },
];

const RATING_OPTIONS = [4.5, 4.0, 3.5];

export default function FilterSortSheet({
  visible,
  onClose,
  categories = [],
  resultsCount = 0,
  initialFilters = {},
  onApply,
}) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n?.language?.startsWith('ar');

  const [sortBy, setSortBy] = useState(initialFilters.sortBy || 'newest');
  const [categoryKey, setCategoryKey] = useState(initialFilters.categoryKey || 'all');
  const [pricePresetKey, setPricePresetKey] = useState(initialFilters.pricePresetKey || 'all');
  const [selectedColor, setSelectedColor] = useState(initialFilters.color || null);
  const [minRating, setMinRating] = useState(initialFilters.minRating || null);
  const [onlyDiscounted, setOnlyDiscounted] = useState(Boolean(initialFilters.onlyDiscounted));
  const [freeShippingOnly, setFreeShippingOnly] = useState(Boolean(initialFilters.freeShippingOnly));

  useEffect(() => {
    if (!visible) return;
    Promise.resolve().then(() => {
      setSortBy(initialFilters.sortBy || 'newest');
      setCategoryKey(initialFilters.categoryKey || 'all');
      setPricePresetKey(initialFilters.pricePresetKey || 'all');
      setSelectedColor(initialFilters.color || null);
      setMinRating(initialFilters.minRating || null);
      setOnlyDiscounted(Boolean(initialFilters.onlyDiscounted));
      setFreeShippingOnly(Boolean(initialFilters.freeShippingOnly));
    });
  }, [
    visible,
    initialFilters.sortBy,
    initialFilters.categoryKey,
    initialFilters.pricePresetKey,
    initialFilters.color,
    initialFilters.minRating,
    initialFilters.onlyDiscounted,
    initialFilters.freeShippingOnly,
  ]);

  const activePreset = PRICE_PRESETS.find((p) => p.key === pricePresetKey) || PRICE_PRESETS[0];

  const handleReset = () => {
    setSortBy('newest');
    setCategoryKey('all');
    setPricePresetKey('all');
    setSelectedColor(null);
    setMinRating(null);
    setOnlyDiscounted(false);
    setFreeShippingOnly(false);
  };

  const handleApplyPress = () => {
    onApply?.({
      sortBy,
      categoryKey,
      pricePresetKey,
      minPrice: activePreset.min > 0 ? activePreset.min : undefined,
      maxPrice: activePreset.max < 5000 ? activePreset.max : undefined,
      color: selectedColor,
      minRating,
      onlyDiscounted,
      freeShippingOnly,
    });
    onClose?.();
  };

  const sortOptions = [
    { key: 'newest', label: t('buyer.sortNewest', 'الأحدث') },
    { key: 'popular', label: t('filterSheet.sortBestSelling', 'الأكثر مبيعاً') },
    { key: 'price_asc', label: t('buyer.sortPriceAsc', 'الأقل سعراً') },
    { key: 'price_desc', label: t('buyer.sortPriceDesc', 'الأعلى سعراً') },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 4 },
          ]}
        >
          {/* Drag Handle */}
          <View style={styles.handleBar} />

          {/* Header Row */}
          <View style={[styles.headerRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.headerStart, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                onPress={onClose}
                style={styles.closeCircleBtn}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="close" size={19} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.sheetTitle}>{t('filterSheet.title', 'تصفية وترتيب')}</Text>
            </View>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              onPress={handleReset}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.7}
            >
              <Text style={styles.resetLink}>{t('filterSheet.reset', 'إعادة ضبط')}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.bodyScroll}>
            {/* 1. Sort By */}
            <Text style={[styles.sectionLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('filterSheet.sortBy', 'ترتيب حسب')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.pillsRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {sortOptions.map((opt) => {
                const isSelected = sortBy === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    accessible={true}
                    accessibilityRole="button"
                    onPress={() => setSortBy(opt.key)}
                    style={[styles.pill, isSelected && styles.pillActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* 2. Price Range Card */}
            <View style={styles.priceCard}>
              <View style={[styles.priceHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.priceCardTitle}>
                  {t('filterSheet.priceRange', 'نطاق السعر')}
                </Text>
                <Text style={styles.priceRangeValue}>
                  {`${activePreset.min.toLocaleString()} — ${formatCurrency(activePreset.max)}`}
                </Text>
              </View>

              {/* Visual Dual-Thumb Track */}
              <View style={styles.sliderTrackWrap}>
                <View style={styles.sliderTrackBg} />
                <View
                  style={[
                    styles.sliderTrackActive,
                    {
                      left: `${activePreset.leftPct}%`,
                      right: `${100 - activePreset.rightPct}%`,
                    },
                  ]}
                />
                <View style={[styles.sliderThumb, { left: `${activePreset.leftPct}%` }]} />
                <View
                  style={[
                    styles.sliderThumb,
                    { left: `${Math.max(0, activePreset.rightPct - 6)}%` },
                  ]}
                />
              </View>

              {/* Tappable Quick Range Presets */}
              <View style={[styles.priceLimitsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {PRICE_PRESETS.map((preset) => {
                  const isSelected = pricePresetKey === preset.key;
                  const label =
                    preset.key === 'all'
                      ? t('home.allFilter', 'الكل')
                      : `${preset.min}–${preset.max}`;
                  return (
                    <TouchableOpacity
                      key={preset.key}
                      onPress={() => setPricePresetKey(preset.key)}
                      style={[styles.pricePresetChip, isSelected && styles.pricePresetChipActive]}
                    >
                      <Text
                        style={[
                          styles.pricePresetText,
                          isSelected && styles.pricePresetTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 3. Categories */}
            {categories.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {t('filterSheet.category', 'القسم')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.pillsRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {categories.map((cat) => {
                    const isSelected = categoryKey?.toLowerCase() === cat.key?.toLowerCase();
                    const label = isRTL
                      ? cat.nameAr || t(`categories.${cat.key}`, { defaultValue: cat.key })
                      : cat.nameEn || t(`categories.${cat.key}`, { defaultValue: cat.key });
                    return (
                      <TouchableOpacity
                        key={`fs-cat-${cat.id || cat.key}`}
                        accessible={true}
                        accessibilityRole="button"
                        onPress={() => setCategoryKey(isSelected ? 'all' : cat.key)}
                        style={[styles.pill, isSelected && styles.pillActive]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <View style={styles.sectionDivider} />

            {/* 4. Color Swatches */}
            <Text style={[styles.sectionLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('filterSheet.color', 'اللون')}
            </Text>
            <View style={[styles.swatchesRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {COLOR_SWATCHES.map((sw) => {
                const isSelected = selectedColor === sw.key;
                return (
                  <TouchableOpacity
                    key={sw.key}
                    accessible={true}
                    accessibilityRole="button"
                    onPress={() => setSelectedColor(isSelected ? null : sw.key)}
                    style={[styles.swatchRing, isSelected && styles.swatchRingActive]}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.swatchDot, { backgroundColor: sw.hex }]} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.sectionDivider} />

            {/* 5. Rating */}
            <Text style={[styles.sectionLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('filterSheet.rating', 'التقييم')}
            </Text>
            <View style={[styles.ratingPillsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {RATING_OPTIONS.map((r) => {
                const isSelected = minRating === r;
                return (
                  <TouchableOpacity
                    key={`rate-${r}`}
                    accessible={true}
                    accessibilityRole="button"
                    onPress={() => setMinRating(isSelected ? null : r)}
                    style={[
                      styles.pill,
                      styles.ratingPill,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      isSelected && styles.pillActive,
                    ]}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="star" size={14} color={colors.star} />
                    <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                      {t('filterSheet.ratingAndUp', { rating: r.toFixed(1) })}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 6. Toggles Card */}
            <View style={styles.togglesCard}>
              <View style={[styles.toggleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.toggleLabel}>
                  {t('filterSheet.onlyDiscounts', 'عروض وخصومات فقط')}
                </Text>
                <Switch
                  value={onlyDiscounted}
                  onValueChange={setOnlyDiscounted}
                  trackColor={{ false: colors.subtleBorder, true: colors.primaryCta }}
                  thumbColor="#F6F4EF"
                />
              </View>

              <View style={styles.toggleDivider} />

              <View style={[styles.toggleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.toggleLabel}>
                  {t('filterSheet.freeFastDelivery', 'توصيل سريع مجاني')}
                </Text>
                <Switch
                  value={freeShippingOnly}
                  onValueChange={setFreeShippingOnly}
                  trackColor={{ false: colors.subtleBorder, true: colors.primaryCta }}
                  thumbColor="#F6F4EF"
                />
              </View>
            </View>
          </ScrollView>

          {/* Bottom Apply CTA Pill */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.88}
            onPress={handleApplyPress}
            style={[styles.applyBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          >
            <Text style={styles.applyBtnText}>
              {t('filterSheet.showResults', { count: resultsCount })}
            </Text>
            <MaterialCommunityIcons
              name="tune-variant"
              size={18}
              color={isDark ? colors.accent : colors.accent}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  overlay: {
    flex: 1,
    backgroundColor: isDark ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.42)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: isDark ? c.elevatedBg : c.screenBg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '88%',
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: isDark ? '#3A4540' : '#D5D2C9',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerStart: {
    alignItems: 'center',
    gap: 10,
  },
  closeCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: c.textPrimary,
  },
  resetLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
  bodyScroll: {
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 10,
  },
  pillsRow: {
    gap: 8,
    paddingBottom: 14,
  },
  pill: {
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: isDark ? c.subtleBorder : c.border,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
  },
  pillActive: {
    backgroundColor: c.primaryCta,
    borderColor: c.primaryCta,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.textSecondary : c.textPrimary,
  },
  pillTextActive: {
    color: '#F6F4EF',
    fontWeight: '800',
  },
  priceCard: {
    backgroundColor: c.cardBg,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 16,
  },
  priceHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  priceCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  priceRangeValue: {
    fontSize: 14,
    fontWeight: '800',
    color: isDark ? c.primary : c.textPrimary,
  },
  sliderTrackWrap: {
    height: 22,
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 12,
  },
  sliderTrackBg: {
    height: 5,
    borderRadius: 3,
    backgroundColor: isDark ? c.border : c.primarySoft,
  },
  sliderTrackActive: {
    position: 'absolute',
    height: 5,
    borderRadius: 3,
    backgroundColor: c.primary,
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F6F4EF',
    borderWidth: 2.5,
    borderColor: c.primaryCta,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  priceLimitsRow: {
    justifyContent: 'space-between',
    gap: 6,
  },
  pricePresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: isDark ? c.inputBg : c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  pricePresetChipActive: {
    backgroundColor: c.primarySoft,
    borderColor: c.primary,
  },
  pricePresetText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: c.textMuted,
  },
  pricePresetTextActive: {
    color: c.primary,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: c.border,
    marginVertical: 12,
  },
  swatchesRow: {
    gap: 12,
    alignItems: 'center',
    marginBottom: 6,
  },
  swatchRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    padding: 3,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRingActive: {
    borderColor: c.primary,
  },
  swatchDot: {
    width: 25,
    height: 25,
    borderRadius: 12.5,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.14)',
  },
  ratingPillsRow: {
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  ratingPill: {
    alignItems: 'center',
    gap: 5,
  },
  togglesCard: {
    backgroundColor: c.cardBg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  toggleRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  toggleLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textPrimary,
  },
  toggleDivider: {
    height: 1,
    backgroundColor: c.border,
  },
  applyBtn: {
    height: 54,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  applyBtnText: {
    color: '#F6F4EF',
    fontSize: 15,
    fontWeight: '800',
  },
}));
