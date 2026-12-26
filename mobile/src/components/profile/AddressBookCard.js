import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

export default function AddressBookCard({
  addresses = [],
  onAddNewAddress,
  onEditAddress,
  onDeleteAddress,
  onSetDefault,
  onLocateOnMap,
}) {
  const { t, i18n } = useTranslation();
  useTheme();
  const isRTL = i18n.language?.startsWith('ar');
  const [showAll, setShowAll] = useState(false);

  const displayedAddresses = showAll ? addresses : addresses.slice(0, 2);

  return (
    <View style={styles.cardContainer}>
      {addresses.length === 0 ? (
        <View style={styles.emptyContainer}>
          {/* Top Row: Location Pin Circle + Title & Subtitle */}
          <View style={[styles.emptyHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons name="map-marker-plus-outline" size={26} color={colors.primary} />
            </View>
            <View style={[styles.emptyTextCol, isRTL ? styles.emptyTextRtl : styles.emptyTextLtr]}>
              <Text style={[styles.emptyTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('profile.noSavedAddressesTitle', 'لا توجد عناوين محفوظة بعد')}
              </Text>
              <Text style={[styles.emptySubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('profile.noSavedAddressesSub', 'أضف عنوانك لسرعة التوصيل')}
              </Text>
            </View>
          </View>

          {/* Bottom Side-by-Side Buttons */}
          <View style={[styles.emptyActionRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              style={styles.emptyCtaBtn}
              onPress={onAddNewAddress}
              activeOpacity={0.85}
            >
              <Text style={styles.emptyCtaText} numberOfLines={1}>
                {t('profile.addAddress', 'إضافة عنوان جديد')}
              </Text>
            </TouchableOpacity>

            {onLocateOnMap && (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                style={styles.mapPinCtaBtn}
                onPress={onLocateOnMap}
                activeOpacity={0.85}
              >
                <Text style={styles.mapPinCtaText} numberOfLines={1}>
                  {t('profile.locateOnMap', 'تحديد على الخريطة')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.listContainer}>
          {displayedAddresses.map((addr) => (
            <View key={`address-${addr.id}`} style={styles.addressItem}>
              <View style={[styles.itemHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={[styles.labelGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.pinMiniWrap, isRTL ? { marginLeft: 8 } : { marginRight: 8 }]}>
                    <MaterialCommunityIcons name="map-marker-outline" size={16} color={colors.primary} />
                  </View>
                  <Text style={styles.addressLabel}>
                    {addr.label || t('profile.defaultDelivery', 'عنوان التوصيل')}
                  </Text>
                  {addr.isDefault ? (
                    <View style={[styles.defaultBadge, isRTL ? { marginRight: 6 } : { marginLeft: 6 }]}>
                      <Text style={styles.defaultBadgeText}>{t('profile.defaultBadge', 'افتراضي')}</Text>
                    </View>
                  ) : onSetDefault ? (
                    <TouchableOpacity
                      accessible={true}
                      accessibilityRole="button"
                      onPress={() => onSetDefault(addr)}
                      style={[styles.setDefaultBtn, isRTL ? { marginRight: 6 } : { marginLeft: 6 }]}
                    >
                      <Text style={styles.setDefaultText}>{t('profile.setDefault', 'تعيين كافتراضي')}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Edit & Delete Action Icons */}
                <View style={[styles.actionsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.edit')}
                    onPress={() => onEditAddress(addr)}
                    style={styles.actionIconBtn}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.primary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.delete')}
                    onPress={() => onDeleteAddress(addr.id)}
                    style={[styles.actionIconBtn, isRTL ? { marginRight: 6 } : { marginLeft: 6 }]}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Recipient & Location Details */}
              <Text
                style={[styles.recipientText, { textAlign: isRTL ? 'right' : 'left' }]}
                numberOfLines={1}
              >
                {addr.recipientName} • {addr.recipientPhone}
              </Text>

              <Text
                style={[styles.addressDetailText, { textAlign: isRTL ? 'right' : 'left' }]}
                numberOfLines={2}
              >
                {addr.governorate}، {addr.city}، {addr.area}، {addr.streetBuilding}
              </Text>
            </View>
          ))}

          {/* Show More / Show Less Toggle */}
          {addresses.length > 2 && (
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              onPress={() => setShowAll((p) => !p)}
              style={styles.showMoreBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.showMoreText}>
                {showAll
                  ? isRTL
                    ? 'عرض أقل'
                    : 'Show Less'
                  : isRTL
                  ? `عرض كل العناوين (${addresses.length})`
                  : `View All Addresses (${addresses.length})`}
              </Text>
              <MaterialCommunityIcons
                name={showAll ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.primary}
              />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  cardContainer: {
    backgroundColor: c.cardBg,
    borderRadius: 24,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: c.border,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isDark ? 0.25 : 0.05,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
  emptyContainer: {
    paddingVertical: 2,
  },
  emptyHeaderRow: {
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: c.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTextCol: {
    flex: 1,
  },
  emptyTextRtl: {
    marginRight: 14,
  },
  emptyTextLtr: {
    marginLeft: 14,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 3,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: c.textSecondary,
  },
  emptyActionRow: {
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  emptyCtaBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.primaryCta,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 14,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  mapPinCtaBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 14,
  },
  mapPinCtaText: {
    color: c.primary,
    fontSize: 13.5,
    fontWeight: '800',
  },
  listContainer: {
    gap: 10,
  },
  addressItem: {
    backgroundColor: c.screenBg,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
  },
  itemHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  labelGroup: {
    alignItems: 'center',
    flex: 1,
  },
  pinMiniWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
  },
  defaultBadge: {
    backgroundColor: c.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  defaultBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: c.primary,
  },
  setDefaultBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  setDefaultText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: c.accentText,
  },
  actionsGroup: {
    alignItems: 'center',
  },
  actionIconBtn: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  recipientText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSecondary,
    marginBottom: 2,
  },
  addressDetailText: {
    fontSize: 12,
    color: c.textPrimary,
    lineHeight: 18,
  },
  showMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 4,
  },
  showMoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.primary,
  },
}));
