import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Platform,
  StatusBar,
  I18nManager,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSellerShipments, updateShipmentStatus } from '../../api/shipmentsApi';
import { getSellerReturns, resolveReturn } from '../../api/returnsApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

const formatShortDate = (isoString, isRTL) => {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString(isRTL ? 'ar-EG' : 'en-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

export default function SellerOrdersScreen() {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const startAlign = isRTL !== I18nManager.isRTL ? 'flex-end' : 'flex-start';
  const isFocused = useIsFocused();
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [shipments, setShipments] = useState([]);
  const [returnsList, setReturnsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('Created'); // 'Created' | 'InTransit' | 'Delivered' | 'ReturnRequests'
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [resolvingReturnId, setResolvingReturnId] = useState(null);
  const [selectedShipment, setSelectedShipment] = useState(null);

  const fetchShipments = useCallback(async (isPull = false) => {
    try {
      if (isPull) setRefreshing(true);
      const [shipRes, retRes] = await Promise.allSettled([
        getSellerShipments(),
        getSellerReturns(),
      ]);

      if (shipRes.status === 'fulfilled') {
        setShipments(Array.isArray(shipRes.value?.data) ? shipRes.value.data : []);
      }
      if (retRes.status === 'fulfilled') {
        setReturnsList(Array.isArray(retRes.value?.data) ? retRes.value.data : []);
      }
    } catch (error) {
      console.error('Failed to load seller shipments', error);
      Alert.alert(t('common.error'), t('common.error'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    if (isFocused) {
      Promise.resolve().then(() => fetchShipments(false));
    }
  }, [isFocused, fetchShipments]);

  const counts = useMemo(() => {
    const created = shipments.filter((s) => s.status === 'Created' || s.status === 'Pending').length;
    const inTransit = shipments.filter(
      (s) =>
        s.status === 'HandedToCarrier' ||
        s.status === 'InTransit' ||
        s.status === 'ReadyForPickup'
    ).length;
    const pendingReturns = returnsList.filter((r) => r.status === 'Pending').length;
    return { created, inTransit, pendingReturns };
  }, [shipments, returnsList]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((item) => {
      if (activeFilter === 'Created') {
        if (item.status !== 'Created' && item.status !== 'Pending') return false;
      } else if (activeFilter === 'InTransit') {
        if (
          item.status !== 'InTransit' &&
          item.status !== 'HandedToCarrier' &&
          item.status !== 'ReadyForPickup'
        ) {
          return false;
        }
      } else if (activeFilter === 'Delivered') {
        if (item.status !== 'Delivered') return false;
      }

      if (!q) return true;
      const code = String(item.orderId || item.id || '').toLowerCase();
      const recipient = String(item.recipientFirstName || '').toLowerCase();
      const itemMatch = (item.items || []).some((it) =>
        String(it.productName || '').toLowerCase().includes(q)
      );
      return code.includes(q) || recipient.includes(q) || itemMatch;
    });
  }, [shipments, activeFilter, searchQuery]);

  const handleHandedToCarrier = (shipmentId) => {
    Alert.alert(t('seller.confirmHandedTitle'), t('seller.confirmHandedMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('sellerDashboard.acceptAndPrepare', 'قبول وتجهيز'),
        onPress: async () => {
          try {
            setUpdatingId(shipmentId);
            await updateShipmentStatus(shipmentId, 'HandedToCarrier');
            Alert.alert(t('common.save'), t('seller.handedToCarrierSuccess'));
            await fetchShipments(true);
          } catch (err) {
            Alert.alert(
              t('common.error'),
              err?.response?.data?.error || t('common.error')
            );
          } finally {
            setUpdatingId(null);
          }
        },
      },
    ]);
  };

  const handleResolveReturn = (returnId, status) => {
    const isApprove = status === 'Approved';
    Alert.alert(
      isApprove ? t('seller.approveReturnTitle') : t('seller.rejectReturnTitle'),
      isApprove ? t('seller.approveReturnMsg') : t('seller.rejectReturnMsg'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: isApprove ? t('common.approved') : t('common.rejected'),
          style: isApprove ? 'default' : 'destructive',
          onPress: async () => {
            try {
              setResolvingReturnId(returnId);
              await resolveReturn(returnId, {
                status,
                sellerNote: isApprove
                  ? t('seller.sellerNoteApproved')
                  : t('seller.sellerNoteRejected'),
              });
              await fetchShipments(true);
            } catch (err) {
              Alert.alert(
                t('common.error'),
                err?.response?.data?.error || t('common.error')
              );
            } finally {
              setResolvingReturnId(null);
            }
          },
        },
      ]
    );
  };

  const renderShipmentCard = ({ item }) => {
    const isCreated = item.status === 'Created' || item.status === 'Pending';
    const isDelivered = item.status === 'Delivered';
    const itemsList = Array.isArray(item.items) ? item.items : [];
    const firstItem = itemsList[0] || null;
    const rawImg = firstItem?.productImageUrl || firstItem?.imageUrl || null;
    const imageUrl = rawImg ? getImageUrl(rawImg) : null;
    const orderCode = item.orderId ? `EGY-${item.orderId}` : `${item.id}`;
    const metaLine = [
      item.recipientFirstName || null,
      item.recipientCity || item.recipientGovernorate || null,
    ]
      .filter(Boolean)
      .join(' • ');

    return (
      <View style={styles.orderCard}>
        {/* Top Row: Order # & Status Badge */}
        <View style={[styles.cardTopRow, { flexDirection: rowDirection }]}>
          <View style={{ alignItems: startAlign, flex: 1 }}>
            <Text style={styles.orderCode}>
              {t('orders.orderCodePrefix', { code: orderCode })}
            </Text>
            <Text style={styles.orderDate}>{formatShortDate(item.createdAt, isRTL)}</Text>
          </View>

          <View
            style={[
              styles.statusPill,
              isCreated
                ? styles.statusPillNew
                : isDelivered
                  ? styles.statusPillDone
                  : styles.statusPillPrep,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                isCreated
                  ? styles.statusPillTextNew
                  : isDelivered
                    ? styles.statusPillTextDone
                    : styles.statusPillTextPrep,
              ]}
            >
              {isCreated
                ? t('sellerOrders.newCodBadge', 'جديد • عند الاستلام')
                : t(`shipmentStatus.${item.status}`, { defaultValue: item.status })}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        {/* Middle Product Row */}
        <View style={[styles.productRow, { flexDirection: rowDirection }]}>
          <View style={styles.thumbBox}>
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.thumbImage}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
            ) : (
              <Ionicons name="cube-outline" size={24} color={colors.textMuted} />
            )}
          </View>

          <View style={[styles.infoCol, { alignItems: startAlign }]}>
            <Text numberOfLines={1} style={styles.productTitle}>
              {firstItem?.productName || t('seller.orders')}
            </Text>
            {metaLine ? (
              <Text numberOfLines={1} style={styles.metaSub}>
                {metaLine}
              </Text>
            ) : null}
            <Text style={styles.amountText}>
              {formatCurrency(item.codAmount || item.itemsSubtotal || 0)}
            </Text>
          </View>
        </View>

        {/* Bottom Action Buttons */}
        <View style={[styles.actionsRow, { flexDirection: rowDirection }]}>
          {isCreated ? (
            <>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.85}
                disabled={updatingId === item.id}
                onPress={() => handleHandedToCarrier(item.id)}
                style={styles.primaryBtn}
              >
                {updatingId === item.id ? (
                  <ActivityIndicator size="small" color="#F6F4EF" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {t('sellerDashboard.acceptAndPrepare', 'قبول وتجهيز')}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.82}
                onPress={() => setSelectedShipment(item)}
                style={styles.outlineBtn}
              >
                <Text style={styles.outlineBtnText}>
                  {t('orderTracking.detailsLink', 'التفاصيل')}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => setSelectedShipment(item)}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {t('sellerOrders.readyToShipBtn', 'جاهز للشحن')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.82}
                onPress={() => setSelectedShipment(item)}
                style={[styles.softBtn, { flexDirection: rowDirection }]}
              >
                <MaterialCommunityIcons name="printer-outline" size={16} color={colors.primary} />
                <Text style={styles.softBtnText}>
                  {t('sellerOrders.printWaybillBtn', 'طباعة البوليصة')}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  };

  const renderReturnCard = ({ item }) => {
    const isPending = item.status === 'Pending';
    const isUpdating = resolvingReturnId === item.id;
    return (
      <View style={styles.orderCard}>
        <View style={[styles.cardTopRow, { flexDirection: rowDirection }]}>
          <Text style={styles.orderCode}>
            {t('orders.orderCodePrefix', { code: `EGY-${item.orderId || item.id}` })}
          </Text>
          <View style={[styles.statusPill, styles.statusPillNew]}>
            <Text style={[styles.statusPillText, styles.statusPillTextNew]}>
              {t(`returnStatus.${item.status}`, { defaultValue: item.status })}
            </Text>
          </View>
        </View>

        <Text style={[styles.metaSub, { marginTop: 6, textAlign: isRTL ? 'right' : 'left' }]}>
          {item.productName || ''} {item.reason ? `• ${item.reason}` : ''}
        </Text>

        {isPending && (
          <View style={[styles.actionsRow, { flexDirection: rowDirection }]}>
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              disabled={isUpdating}
              onPress={() => handleResolveReturn(item.id, 'Approved')}
              style={styles.primaryBtn}
            >
              {isUpdating ? (
                <ActivityIndicator size="small" color="#F6F4EF" />
              ) : (
                <Text style={styles.primaryBtnText}>{t('common.approved')}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              disabled={isUpdating}
              onPress={() => handleResolveReturn(item.id, 'Rejected')}
              style={styles.outlineBtn}
            >
              <Text style={[styles.outlineBtnText, { color: colors.danger }]}>
                {t('common.rejected')}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header ("طلبات المتجر" + Count + Filter & Search) ─── */}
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
          <Text style={styles.headerTitle}>{t('sellerOrders.title', 'طلبات المتجر')}</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{shipments.length}</Text>
          </View>
        </View>

        <View style={[styles.headerIconsGroup, { flexDirection: rowDirection }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() =>
              setActiveFilter((prev) => (prev === 'ReturnRequests' ? 'Created' : 'ReturnRequests'))
            }
            style={styles.headerCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="tune-variant" size={19} color={colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchQuery('');
                return !prev;
              });
            }}
            style={styles.headerCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={searchOpen ? 'close' : 'magnify'}
              size={20}
              color={colors.textPrimary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {searchOpen && (
        <View style={[styles.inlineSearchBar, { flexDirection: rowDirection }]}>
          <MaterialCommunityIcons name="magnify" size={19} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('orders.searchOrdersPlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.inlineSearchInput, { textAlign: isRTL ? 'right' : 'left' }]}
            autoFocus
          />
        </View>
      )}

      {/* ─── 1. Horizontal Filter Pills ─── */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filtersRow, { flexDirection: rowDirection }]}
        >
          {[
            { key: 'Created', label: t('sellerOrders.filterNew', { count: counts.created }) },
            {
              key: 'InTransit',
              label: t('sellerOrders.filterInTransit', { count: counts.inTransit }),
            },
            { key: 'Delivered', label: t('sellerOrders.filterCompleted', 'مكتمل') },
            {
              key: 'ReturnRequests',
              label: t('sellerOrders.filterReturns', { count: counts.pendingReturns }),
            },
          ].map((pill) => {
            const isSelected = activeFilter === pill.key;
            return (
              <TouchableOpacity
                key={pill.key}
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.8}
                onPress={() => setActiveFilter(pill.key)}
                style={[styles.filterPill, isSelected && styles.filterPillActive]}
              >
                <Text style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}>
                  {pill.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ─── 2. Shipments / Returns List ─── */}
      {loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <StoreLoader />
        </View>
      ) : (
        <FlatList
          data={activeFilter === 'ReturnRequests' ? returnsList : filteredShipments}
          keyExtractor={(item) => `${activeFilter}-${item.id}`}
          renderItem={activeFilter === 'ReturnRequests' ? renderReturnCard : renderShipmentCard}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: floatingNavClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchShipments(true)}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={() => (
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons
                name="clipboard-check-outline"
                size={42}
                color={colors.primary}
              />
              <Text style={styles.emptyText}>
                {t('sellerOrders.noOrdersMatch', 'لا توجد طلبات في هذا القسم حالياً')}
              </Text>
            </View>
          )}
        />
      )}

      {/* Shipment & Waybill Details Modal */}
      <Modal
        visible={selectedShipment !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedShipment(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
              <Text style={styles.modalTitle}>
                {t('sellerOrders.waybillModalTitle', 'تفاصيل الشحنة والبوليصة')}
              </Text>
              <TouchableOpacity onPress={() => setSelectedShipment(null)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {selectedShipment && (
              <View style={{ gap: 10 }}>
                <View style={[styles.modalRow, { flexDirection: rowDirection }]}>
                  <Text style={styles.modalKey}>{t('orderTracking.title')}</Text>
                  <Text style={styles.modalVal}>
                    #{selectedShipment.trackingNumber || `EGY-${selectedShipment.orderId}`}
                  </Text>
                </View>

                <View style={[styles.modalRow, { flexDirection: rowDirection }]}>
                  <Text style={styles.modalKey}>{t('checkout.city')}</Text>
                  <Text style={styles.modalVal}>
                    {[selectedShipment.recipientGovernorate, selectedShipment.recipientCity]
                      .filter(Boolean)
                      .join('، ') || '—'}
                  </Text>
                </View>

                <View style={[styles.modalRow, { flexDirection: rowDirection }]}>
                  <Text style={styles.modalKey}>{t('cart.total')}</Text>
                  <Text style={[styles.modalVal, { color: colors.primary }]}>
                    {formatCurrency(selectedShipment.codAmount || selectedShipment.itemsSubtotal || 0)}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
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
    minWidth: 28,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 8,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  headerIconsGroup: {
    alignItems: 'center',
    gap: 8,
  },
  headerCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineSearchBar: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.border,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  inlineSearchInput: {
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
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? c.textSecondary : c.textPrimary,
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
    gap: 14,
  },
  orderCard: {
    backgroundColor: c.cardBg,
    borderRadius: 22,
    padding: 16,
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
  cardTopRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderCode: {
    fontSize: 15,
    fontWeight: '900',
    color: c.textPrimary,
  },
  orderDate: {
    fontSize: 12,
    color: c.textMuted,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillNew: {
    backgroundColor: c.accentSoft,
  },
  statusPillPrep: {
    backgroundColor: c.primarySoft,
  },
  statusPillDone: {
    backgroundColor: c.successSoft,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  statusPillTextNew: {
    color: c.accentText,
  },
  statusPillTextPrep: {
    color: c.primary,
  },
  statusPillTextDone: {
    color: c.success,
  },
  cardDivider: {
    height: 1,
    backgroundColor: c.border,
    marginVertical: 12,
    opacity: 0.75,
  },
  productRow: {
    alignItems: 'center',
    gap: 12,
  },
  thumbBox: {
    width: 68,
    height: 68,
    borderRadius: 14,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
    opacity: isDark ? 0.95 : 1,
  },
  infoCol: {
    flex: 1,
  },
  productTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  metaSub: {
    fontSize: 12.5,
    color: c.textSecondary,
    marginTop: 2,
  },
  amountText: {
    fontSize: 15.5,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
    marginTop: 4,
  },
  actionsRow: {
    gap: 10,
    marginTop: 14,
  },
  primaryBtn: {
    flex: 1.1,
    height: 42,
    borderRadius: 12,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#F6F4EF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  outlineBtn: {
    flex: 0.9,
    height: 42,
    borderRadius: 12,
    backgroundColor: isDark ? c.inputBg : c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    color: c.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
  },
  softBtn: {
    flex: 0.95,
    height: 42,
    borderRadius: 12,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  softBtnText: {
    color: c.primary,
    fontSize: 13,
    fontWeight: '800',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: c.elevatedBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
  },
  modalRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  modalKey: {
    fontSize: 13.5,
    color: c.textSecondary,
    fontWeight: '600',
  },
  modalVal: {
    fontSize: 14,
    color: c.textPrimary,
    fontWeight: '800',
  },
}));
