import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
  I18nManager,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const COLLAGE_IMAGES = {
  sneakers:
    'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=500&auto=format&fit=crop&q=80',
  watch:
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=80',
  headphones:
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=80',
};

export default function OnboardingScreen({ onStartShopping, onSignIn }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language?.startsWith('ar') || I18nManager.isRTL;
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);

  const slides = [
    {
      key: 'curated',
      title: t('onboarding.slide1Title', 'تسوق بذوق مختلف'),
      subtitle: t(
        'onboarding.slide1Sub',
        'منتجات منتقاة بعناية من أفضل المتاجر المصرية في مكان واحد'
      ),
      visual: 'collage',
    },
    {
      key: 'cod',
      title: t('onboarding.slide2Title', 'معاينة قبل الدفع'),
      subtitle: t(
        'onboarding.slide2Sub',
        'توصيل سريع لجميع المحافظات مع الدفع عند الاستلام بكل أمان'
      ),
      visual: 'icon',
      icon: 'truck-fast-outline',
    },
    {
      key: 'returns',
      title: t('onboarding.slide3Title', 'استرجاع مرن 14 يوم'),
      subtitle: t(
        'onboarding.slide3Sub',
        'ضمان كامل لحقوقك وتجربة تسوق مريحة وموثوقة في كل طلب'
      ),
      visual: 'icon',
      icon: 'shield-check-outline',
    },
  ];

  const handleScroll = (e) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (idx >= 0 && idx < slides.length && idx !== activeIndex) {
      setActiveIndex(idx);
    }
  };

  const renderSlide = ({ item }) => (
    <View style={[styles.slideWrap, { width: SCREEN_WIDTH }]}>
      {item.visual === 'collage' ? (
        /* Editorial 3-Card Product Collage matching mockup */
        <View style={styles.collageArea}>
          <View style={styles.accentDot} />

          <View style={[styles.collageRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {/* Start Column: 2 stacked soft-sage product cards + Verified Stores pill */}
            <View style={styles.collageColMain}>
              <View style={styles.collageTile}>
                <Image
                  source={{ uri: COLLAGE_IMAGES.sneakers }}
                  style={styles.collageImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </View>

              <View
                style={[
                  styles.verifiedStoresPill,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Text style={styles.verifiedStoresText}>
                  {t('onboarding.verifiedStores', 'متاجر معتمدة')}
                </Text>
                <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" />
              </View>

              <View style={styles.collageTile}>
                <Image
                  source={{ uri: COLLAGE_IMAGES.headphones }}
                  style={styles.collageImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </View>
            </View>

            {/* End Column: Centered soft-sage watch card */}
            <View style={styles.collageColSide}>
              <View style={[styles.collageTile, styles.collageTileWatch]}>
                <Image
                  source={{ uri: COLLAGE_IMAGES.watch }}
                  style={styles.collageImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </View>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.iconVisualArea}>
          <View style={styles.iconVisualHalo}>
            <View style={styles.iconVisualCircle}>
              <MaterialCommunityIcons name={item.icon} size={56} color={colors.primary} />
            </View>
          </View>
        </View>
      )}

      {/* Headline & Subtitle */}
      <View style={styles.copyBlock}>
        <Text style={styles.slideTitle}>{item.title}</Text>
        <Text style={styles.slideSubtitle}>{item.subtitle}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── Top Bar (Egy-Shop Brand + Skip) ─── */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 8,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={[styles.brandRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={styles.brandIconBox}>
            <MaterialCommunityIcons name="shopping-outline" size={21} color="#FFFFFF" />
          </View>
          <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            <Text style={styles.brandName}>Egy-Shop</Text>
            <Text style={styles.brandSub}>{t('onboarding.brandSub', 'إيجي شوب')}</Text>
          </View>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={onStartShopping}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.7}
        >
          <Text style={styles.skipText}>{t('onboarding.skip', 'تخطي')}</Text>
        </TouchableOpacity>
      </View>

      {/* ─── Swipeable Slides ─── */}
      <FlatList
        ref={flatListRef}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.key}
        renderItem={renderSlide}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      />

      {/* ─── Pagination Dots & Bottom CTA ─── */}
      <View
        style={[
          styles.bottomBlock,
          { paddingBottom: Math.max(insets.bottom, 22) + 8 },
        ]}
      >
        <View style={styles.dotsRow}>
          {slides.map((s, idx) => (
            <View
              key={`ob-dot-${s.key}`}
              style={[
                styles.dot,
                idx === activeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.88}
          onPress={onStartShopping}
          style={[styles.startBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          <View style={{ width: 22 }} />
          <Text style={styles.startBtnText}>
            {t('onboarding.startShopping', 'ابدأ التسوق الآن')}
          </Text>
          <MaterialCommunityIcons
            name={isRTL ? 'arrow-left' : 'arrow-right'}
            size={20}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View style={[styles.signInRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.signInPrompt}>
            {t('onboarding.alreadyHaveAccount', 'لدي حساب بالفعل؟')}
          </Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={onSignIn}
            activeOpacity={0.7}
          >
            <Text style={styles.signInLink}>{t('auth.login', 'تسجيل الدخول')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  root: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  brandRow: {
    alignItems: 'center',
    gap: 10,
  },
  brandIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#113932',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '900',
    color: c.textPrimary,
  },
  brandSub: {
    fontSize: 11.5,
    color: c.textSecondary,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: c.textSecondary,
  },
  slideWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  collageArea: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  accentDot: {
    position: 'absolute',
    top: 48,
    left: '44%',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: c.accent,
  },
  collageRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  collageColMain: {
    alignItems: 'center',
    gap: 10,
  },
  collageColSide: {
    justifyContent: 'center',
  },
  collageTile: {
    width: 132,
    height: 126,
    borderRadius: 22,
    backgroundColor: c.softSurface,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.subtleBorder,
  },
  collageTileWatch: {
    width: 128,
    height: 132,
  },
  collageImage: {
    width: '100%',
    height: '100%',
  },
  verifiedStoresPill: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#113932',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.primaryCta,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  verifiedStoresText: {
    color: '#F6F4EF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  iconVisualArea: {
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  iconVisualHalo: {
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconVisualCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  slideTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: c.textPrimary,
    textAlign: 'center',
    marginBottom: 10,
  },
  slideSubtitle: {
    fontSize: 14.5,
    color: c.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  bottomBlock: {
    paddingHorizontal: 22,
    paddingTop: 8,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginBottom: 22,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 24,
    backgroundColor: c.accent,
  },
  dotInactive: {
    width: 6,
    backgroundColor: isDark ? c.border : '#D8D5CC',
  },
  startBtn: {
    height: 54,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    marginBottom: 16,
  },
  startBtnText: {
    color: '#F6F4EF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  signInRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  signInPrompt: {
    fontSize: 13.5,
    color: c.textSecondary,
    fontWeight: '600',
  },
  signInLink: {
    fontSize: 13.5,
    fontWeight: '800',
    color: c.accent,
  },
}));
