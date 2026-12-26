import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Dimensions,
  FlatList,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { getActiveCampaigns } from '../../api/campaignsApi';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_HORIZONTAL_MARGIN = 16;
const SLIDE_WIDTH = SCREEN_WIDTH;
const CARD_WIDTH = SCREEN_WIDTH - CARD_HORIZONTAL_MARGIN * 2;

const FALLBACK_CAMPAIGNS = [
  {
    id: 1,
    titleAr: 'أناقة هادئة\nوبساطة عصرية',
    titleEn: 'Quiet Luxury &\nModern Simplicity',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Shop Now',
    badgeAr: 'تشكيلة حصرية',
    badgeEn: 'Exclusive Edit',
    imageUrlMobile:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=700&auto=format&fit=crop&q=85',
    targetUrl: 'category:clothing',
    priority: 1,
  },
  {
    id: 2,
    titleAr: 'مجموعة الموسم\nالجديد المختارة',
    titleEn: 'New Season\nCurated Picks',
    ctaAr: 'تسوق الآن',
    ctaEn: 'Explore Now',
    badgeAr: 'وصل حديثاً',
    badgeEn: 'New Arrivals',
    imageUrlMobile:
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=700&auto=format&fit=crop&q=85',
    targetUrl: 'category:clothing',
    priority: 2,
  },
  {
    id: 3,
    titleAr: 'عروض حصرية\nعلى الأزياء والأحذية',
    titleEn: 'Exclusive Deals\nFashion & Sneakers',
    ctaAr: 'تصفح العروض',
    ctaEn: 'View Deals',
    badgeAr: 'الأكثر طلباً',
    badgeEn: 'Trending',
    imageUrlMobile:
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=700&auto=format&fit=crop&q=85',
    targetUrl: 'deals',
    priority: 3,
  },
];

export default function HeroCampaignBanner({ onNavigateTarget }) {
  const { t, i18n } = useTranslation();
  useTheme();
  const navigation = useNavigation();
  const isRTL = i18n.language?.startsWith('ar');

  const [campaigns, setCampaigns] = useState(FALLBACK_CAMPAIGNS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);

  const flatListRef = useRef(null);
  const autoPlayTimerRef = useRef(null);

  // Fetch campaigns dynamically from backend API
  useEffect(() => {
    let isMounted = true;
    getActiveCampaigns()
      .then((res) => {
        if (isMounted && Array.isArray(res?.data) && res.data.length > 0) {
          setCampaigns(res.data);
        }
      })
      .catch(() => {
        // Retain fallback campaigns silently on error
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Auto-play timer rotation (paused during user touch or drag)
  useEffect(() => {
    if (campaigns.length <= 1 || isInteracting) {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
      return;
    }

    autoPlayTimerRef.current = setInterval(() => {
      setActiveIndex((prev) => {
        const nextIndex = (prev + 1) % campaigns.length;
        if (flatListRef.current) {
          try {
            flatListRef.current.scrollToIndex({
              index: nextIndex,
              animated: true,
            });
          } catch {
            // Safe fallback
          }
        }
        return nextIndex;
      });
    }, 5500);

    return () => {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
      }
    };
  }, [campaigns.length, isInteracting]);

  const handleScroll = useCallback(
    (e) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / SLIDE_WIDTH);
      if (index >= 0 && index < campaigns.length && index !== activeIndex) {
        setActiveIndex(index);
      }
    },
    [campaigns.length, activeIndex]
  );

  const handleActionPress = (campaign) => {
    if (onNavigateTarget) {
      onNavigateTarget(campaign.targetUrl);
      return;
    }

    const target = campaign.targetUrl || '';
    if (target.startsWith('category:')) {
      const catKey = target.replace('category:', '').trim();
      navigation.navigate('Catalog', { categoryKey: catKey });
    } else if (target === 'deals') {
      navigation.navigate('Catalog', { onlyDiscounted: true });
    } else {
      navigation.navigate('Categories');
    }
  };

  const renderItem = ({ item }) => {
    const title = isRTL ? item.titleAr : item.titleEn;
    const cta = isRTL ? item.ctaAr : item.ctaEn;
    const badge = isRTL ? item.badgeAr : item.badgeEn;

    return (
      <View style={styles.slideOuter}>
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.92}
          onPress={() => handleActionPress(item)}
          style={[styles.bannerCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          {/* Text & CTA Column (Start) */}
          <View
            style={[
              styles.contentCol,
              {
                alignItems: isRTL ? 'flex-end' : 'flex-start',
                paddingStart: isRTL ? 12 : 0,
                paddingEnd: isRTL ? 0 : 12,
              },
            ]}
          >
            {/* Subtle Translucent Badge Pill */}
            <View style={styles.badgePill}>
              <Text style={styles.badgeText} numberOfLines={1}>
                {badge || (isRTL ? 'تشكيلة حصرية' : 'Exclusive')}
              </Text>
            </View>

            {/* Bold Editorial Headline */}
            <Text
              style={[styles.campaignTitle, { textAlign: isRTL ? 'right' : 'left' }]}
              numberOfLines={2}
            >
              {title}
            </Text>

            {/* Matte Terracotta Pill CTA */}
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.85}
              onPress={() => handleActionPress(item)}
              style={[styles.ctaButton, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
            >
              <Text style={styles.ctaButtonText} numberOfLines={1}>
                {cta || t('home.shopNow', 'تسوق الآن')}
              </Text>
              <MaterialCommunityIcons
                name={isRTL ? 'arrow-left' : 'arrow-right'}
                size={15}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>

          {/* Framed Editorial Image (End) */}
          <View style={styles.imageFrame}>
            <Image
              source={{ uri: item.imageUrlMobile }}
              style={styles.bannerImage}
              contentFit="cover"
              transition={250}
              cachePolicy="memory-disk"
            />
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View
      style={styles.wrapper}
      onTouchStart={() => setIsInteracting(true)}
      onTouchEnd={() => setIsInteracting(false)}
      onTouchCancel={() => setIsInteracting(false)}
    >
      <FlatList
        ref={flatListRef}
        data={campaigns}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => `hero-${item.id}`}
        renderItem={renderItem}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => setIsInteracting(true)}
        onScrollEndDrag={() => setIsInteracting(false)}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        getItemLayout={(_data, index) => ({
          length: SLIDE_WIDTH,
          offset: SLIDE_WIDTH * index,
          index,
        })}
      />

      {/* Minimalist Pagination Dots Below Card */}
      {campaigns.length > 1 && (
        <View style={styles.paginationRow} pointerEvents="none">
          {campaigns.map((c, idx) => {
            const isCurrent = activeIndex === idx;
            return (
              <View
                key={`dot-${c.id}`}
                style={[
                  styles.paginationDot,
                  isCurrent ? styles.paginationDotActive : styles.paginationDotInactive,
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  wrapper: {
    width: SLIDE_WIDTH,
    marginTop: 6,
    marginBottom: 8,
  },
  slideOuter: {
    width: SLIDE_WIDTH,
    paddingHorizontal: CARD_HORIZONTAL_MARGIN,
  },
  bannerCard: {
    width: CARD_WIDTH,
    minHeight: 168,
    backgroundColor: c.promoBg,
    borderRadius: 24,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.promoBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#113932',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isDark ? 0.35 : 0.16,
        shadowRadius: 14,
      },
      android: {
        elevation: 4,
      },
      default: {},
    }),
  },
  contentCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  badgePill: {
    backgroundColor: 'rgba(246, 244, 239, 0.12)',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  badgeText: {
    color: '#F6F4EF',
    fontSize: 11,
    fontWeight: '700',
  },
  campaignTitle: {
    color: '#F6F4EF',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 27,
    marginBottom: 14,
  },
  ctaButton: {
    backgroundColor: c.accent,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  imageFrame: {
    width: 124,
    height: 136,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  paginationDot: {
    height: 6,
    borderRadius: 3,
  },
  paginationDotActive: {
    width: 22,
    backgroundColor: c.accent,
  },
  paginationDotInactive: {
    width: 6,
    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.22)' : '#D5D2C9',
  },
}));
