import React from 'react';
import { View, Text, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, createThemedStyles } from '../../theme/colors';

const LOGO_ICON = require('../../../assets/icon.png');

/**
 * Egy-Shop Official Brand Logo Component (Mobile)
 *
 * Features:
 * - Official Egy-Shop shopping bag emblem (assets/icon.png)
 * - Consistent "Egy-Shop" wordmark with brand accent
 * - Optional bilingual tagline subtitle
 * - Supports light & dark surface variants and sm / md / lg sizes
 */
export default function BrandLogo({
  variant = 'light', // 'light' (on white/cream bg) | 'dark' (on dark/brand bg)
  size = 'md',        // 'sm' | 'md' | 'lg'
  showSubtitle = true,
  alignCenter = false,
  iconOnly = false,
}) {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const isDark = variant === 'dark';

  const dimensions = {
    sm: { box: 36, radius: 10, title: 17, sub: 9.5 },
    md: { box: 46, radius: 13, title: 21, sub: 10.5 },
    lg: { box: 56, radius: 16, title: 25, sub: 11.5 },
  }[size] || { box: 46, radius: 13, title: 21, sub: 10.5 };

  const titleColor = isDark ? colors.white : colors.textPrimary;
  const accentColor = isDark ? '#F3F1ED' : colors.primary;
  const dashColor = colors.accent;
  const subColor = isDark ? '#E4E1D8' : colors.textSecondary;

  return (
    <View
      style={[
        styles.container,
        alignCenter && styles.centerContainer,
      ]}
    >
      {/* Official Egy-Shop Emblem */}
      <View
        style={[
          styles.iconBox,
          {
            width: dimensions.box,
            height: dimensions.box,
            borderRadius: dimensions.radius,
            borderColor: isDark ? 'rgba(243, 241, 237, 0.22)' : 'rgba(18, 56, 48, 0.12)',
          },
        ]}
      >
        <Image
          source={LOGO_ICON}
          style={{
            width: dimensions.box,
            height: dimensions.box,
            borderRadius: dimensions.radius,
          }}
          resizeMode="cover"
          accessibilityLabel="Egy-Shop"
        />
      </View>

      {!iconOnly && (
        <View style={[styles.textColumn, alignCenter && styles.centerTextColumn]}>
          <Text
            numberOfLines={1}
            style={[
              styles.titleText,
              {
                fontSize: dimensions.title,
                color: titleColor,
                textAlign: alignCenter ? 'center' : isRTL ? 'right' : 'left',
              },
            ]}
          >
            Egy
            <Text style={{ color: dashColor }}>-</Text>
            <Text style={{ color: accentColor }}>Shop</Text>
          </Text>

          {showSubtitle && (
            <Text
              numberOfLines={1}
              style={[
                styles.subtitleText,
                {
                  fontSize: dimensions.sub,
                  color: subColor,
                  textAlign: alignCenter ? 'center' : isRTL ? 'right' : 'left',
                },
              ]}
            >
              {t('brand.tagline')}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = createThemedStyles(() => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  centerContainer: {
    justifyContent: 'center',
  },
  iconBox: {
    overflow: 'hidden',
    backgroundColor: '#123830',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#123830',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 3,
  },
  textColumn: {
    justifyContent: 'center',
  },
  centerTextColumn: {
    alignItems: 'center',
  },
  titleText: {
    fontWeight: '900',
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  subtitleText: {
    fontWeight: '700',
    letterSpacing: 0.3,
    marginTop: 2,
    includeFontPadding: false,
  },
}));
