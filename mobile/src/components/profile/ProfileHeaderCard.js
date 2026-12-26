import React from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import ProfileAvatar from './ProfileAvatar';
import VerificationBadge from './VerificationBadge';

export default function ProfileHeaderCard({
  profile,
  sellerDashboard,
  navigation,
  onEditProfile,
  ordersCount = 0,
  wishlistCount = 0,
  addressesCount = 0,
  couponsEnabled = false,
  couponsCount = 0,
  onAddressesPress,
}) {
  const { t, i18n } = useTranslation();
  const { isDark } = useTheme();
  const isRTL = i18n.language?.startsWith('ar');

  const role = profile?.role || 'Buyer';
  const isSeller = role === 'Seller';

  const storeName = isSeller && (sellerDashboard?.storeName || profile?.storeName);
  const sellerId = isSeller && (sellerDashboard?.sellerId || profile?.id);
  const dispatchCity = isSeller && (profile?.dispatchCity || sellerDashboard?.dispatchCity);

  return (
    <View style={styles.cardContainer}>
      {/* Top Identity Row */}
      <View style={[styles.mainRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {/* Avatar */}
        <ProfileAvatar
          name={profile?.name}
          imageUrl={profile?.imageUrl || profile?.avatarUrl}
          size={56}
          role={role}
        />

        {/* User Info */}
        <View style={[styles.infoCol, isRTL ? styles.infoColRtl : styles.infoColLtr]}>
          <View style={[styles.nameRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text
              style={[styles.nameText, { textAlign: isRTL ? 'right' : 'left' }]}
              numberOfLines={1}
            >
              {profile?.name || (isRTL ? 'مرحباً بك' : 'Welcome')}
            </Text>
            <VerificationBadge profile={profile} role={role} />
          </View>

          {/* Store Name (for Seller) */}
          {isSeller && storeName && (
            <View style={[styles.storeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <MaterialCommunityIcons name="store" size={13} color={colors.gold} />
              <Text
                style={[
                  styles.storeMetaText,
                  isRTL ? { marginEnd: 0, marginRight: 5 } : { marginLeft: 5 },
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
                numberOfLines={1}
              >
                {storeName}
              </Text>
            </View>
          )}

          {/* Email / Dispatch City */}
          <Text
            style={[styles.subText, { textAlign: isRTL ? 'right' : 'left' }]}
            numberOfLines={1}
          >
            {isSeller && dispatchCity
              ? `${profile?.email || ''} • ${dispatchCity}`
              : profile?.email || ''}
          </Text>

          {/* Seller Storefront Link Button */}
          {isSeller && sellerId && navigation && (
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              onPress={() => navigation.navigate('SellerStore', { sellerId })}
              style={[
                styles.storefrontChip,
                {
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignSelf: isRTL ? 'flex-end' : 'flex-start',
                },
              ]}
              activeOpacity={0.75}
            >
              <MaterialCommunityIcons name="storefront-outline" size={12} color={colors.primary} />
              <Text style={styles.storefrontChipText}>
                {t('profile.viewPublicStore', 'معاينة متجري في السوق')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Soft Sage Edit Pill Button */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('profile.editName', 'تعديل الاسم')}
          onPress={onEditProfile}
          style={[styles.editPillBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          activeOpacity={0.75}
        >
          <MaterialCommunityIcons name="pencil-outline" size={15} color={colors.primary} />
          <Text style={styles.editPillText}>{t('profile.editShort', 'تعديل')}</Text>
        </TouchableOpacity>
      </View>

      {/* Inline Quick Stats Footer (Buyer) */}
      {!isSeller && (
        <>
          <View style={styles.statsDivider} />
          <View style={[styles.statsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {/* Orders */}
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              style={[styles.statItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              onPress={() => navigation?.navigate('MyOrders', { filterStatus: 'All' })}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="shopping-outline"
                size={17}
                color={isDark ? colors.primary : colors.textPrimary}
              />
              <Text style={styles.statNumber}>{ordersCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t('profile.statsOrdersShort', 'الطلبات')}
              </Text>
            </TouchableOpacity>

            <View style={styles.verticalDivider} />

            {/* Favorites / Wishlist */}
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              style={[styles.statItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              onPress={() => navigation?.navigate('Wishlist')}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="heart-outline"
                size={17}
                color={isDark ? colors.primary : colors.textPrimary}
              />
              <Text style={styles.statNumber}>{wishlistCount}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t('profile.statsFavoritesShort', 'المفضلة')}
              </Text>
            </TouchableOpacity>

            <View style={styles.verticalDivider} />

            {/* Coupons (when feature flag enabled) or Saved Addresses */}
            {couponsEnabled ? (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                style={[styles.statItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                onPress={() => navigation?.navigate('Cart')}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="ticket-percent-outline"
                  size={17}
                  color={isDark ? colors.primary : colors.textPrimary}
                />
                <Text style={styles.statNumber}>{couponsCount}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {t('profile.statsCouponsShort', 'القسائم')}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                style={[styles.statItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                onPress={onAddressesPress}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={17}
                  color={isDark ? colors.primary : colors.textPrimary}
                />
                <Text style={styles.statNumber}>{addressesCount}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {t('profile.addressesCountLabel', 'العناوين')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  cardContainer: {
    backgroundColor: c.cardBg,
    borderRadius: 24,
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    borderWidth: 1,
    borderColor: c.border,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isDark ? 0.25 : 0.06,
        shadowRadius: 12,
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  mainRow: {
    alignItems: 'center',
  },
  infoCol: {
    flex: 1,
  },
  infoColRtl: {
    marginRight: 12,
    marginLeft: 8,
  },
  infoColLtr: {
    marginLeft: 12,
    marginRight: 8,
  },
  nameRow: {
    alignItems: 'center',
    gap: 6,
  },
  nameText: {
    fontSize: 18,
    fontWeight: '800',
    color: c.textPrimary,
    flexShrink: 1,
  },
  storeRow: {
    alignItems: 'center',
    marginTop: 2,
  },
  storeMetaText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.goldText,
    flex: 1,
  },
  subText: {
    fontSize: 12.5,
    color: c.textSecondary,
    marginTop: 2,
  },
  storefrontChip: {
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    backgroundColor: c.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  storefrontChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: c.primary,
  },
  editPillBtn: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  editPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.primary,
  },
  statsDivider: {
    height: 1,
    backgroundColor: c.border,
    marginTop: 16,
    marginBottom: 12,
    opacity: 0.75,
  },
  statsRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  statNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  statLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: c.textSecondary,
  },
  verticalDivider: {
    width: 1,
    height: 18,
    backgroundColor: c.border,
  },
}));
