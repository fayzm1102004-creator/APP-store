import React, { useState, useEffect, useCallback, useContext, useMemo } from 'react';
import { AuthContext } from '../../context/AuthContext';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Platform,
  I18nManager,
  Alert,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMyOrders, getOrderById, cancelOrder, confirmOrder } from '../../api/ordersApi';
import { getBuyerReturns } from '../../api/returnsApi';
import ReviewModal from '../../components/ReviewModal';
import ReturnRequestModal from '../../components/buyer/ReturnRequestModal';
import OrderDetailsModal from '../../components/buyer/OrderDetailsModal';
import StoreLoader from '../../components/common/StoreLoader';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const formatOrderDate = (isoString, isRTL) => {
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

const isWithin14Days = (deliveredAt, orderCreatedAt) => {
  const ref = deliveredAt || orderCreatedAt;
  if (!ref) return true;
  const diff = Date.now() - new Date(ref).getTime();
  return diff <= 14 * 24 * 60 * 60 * 1000;
};

const mapIncomingFilterToTab = (filterStatus) => {
  if (!filterStatus || filterStatus === 'All') return 'active';
  if (filterStatus === 'Delivered' || filterStatus === 'Completed') return 'completed';
  if (filterStatus === 'Returned' || filterStatus === 'Cancelled') return 'returned';
  return 'active';
};

const classifyOrder = (order) => {
  const ships = Array.isArray(order?.shipments) ? order.shipments : [];
  const oStatus = (order?.status || '').toLowerCase();

  if (
    oStatus === 'cancelled' ||
    oStatus === 'returned' ||
    (ships.length > 0 && ships.every((s) => s.status === 'Returned' || s.status === 'Cancelled'))
  ) {
    return 'returned';
  }

  if (
    oStatus === 'delivered' ||
    oStatus === 'completed' ||
    (ships.length > 0 && ships.every((s) => s.status === 'Delivered'))
  ) {
    return 'completed';
  }

  return 'active';
};

const isOrderInTransit = (order) => {
  const ships = Array.isArray(order?.shipments) ? order.shipments : [];
  const oStatus = (order?.status || '').toLowerCase();
  return (
    oStatus === 'shipped' ||
    ships.some(
      (s) =>
        s.status === 'InTransit' ||
        s.status === 'HandedToCarrier' ||
        s.status === 'OutForDelivery' ||
        s.status === 'ReadyForPickup'
    )
  );
};

export default function MyOrdersScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar') || I18nManager.isRTL;
  const { userId } = useContext(AuthContext);
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState(() =>
    mapIncomingFilterToTab(route?.params?.filterStatus)
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedReviewProduct, setSelectedReviewProduct] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [selectedReturnItem, setSelectedReturnItem] = useState(null);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [confirmingOrderId, setConfirmingOrderId] = useState(null);

  useEffect(() => {
    if (route?.params?.filterStatus) {
      const nextTab = mapIncomingFilterToTab(route.params.filterStatus);
      const id = setTimeout(() => {
        setActiveTab(nextTab);
      }, 0);
      return () => clearTimeout(id);
    }
  }, [route?.params?.filterStatus]);

  // Focused Order Deep-Linking by orderId
  useEffect(() => {
    const targetOrderId = route?.params?.orderId;
    if (!targetOrderId) return;
    const numId = parseInt(targetOrderId, 10);
    if (!numId) return;

    const existing = orders.find((o) => o.id === numId);
    if (existing) {
      const id = setTimeout(() => {
        setInvoiceOrder(existing);
      }, 0);
      return () => clearTimeout(id);
    } else if (!loading) {
      getOrderById(numId)
        .then((res) => {
          if (res?.data) {
            setInvoiceOrder(res.data);
          }
        })
        .catch(() => {});
    }
  }, [route?.params?.orderId, orders, loading]);

  const fetchOrders = useCallback(
    async (isRefresh = false) => {
      if (!userId) {
        setOrders([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        const [ordersRes] = await Promise.allSettled([
          getMyOrders(),
          getBuyerReturns(),
        ]);

        if (ordersRes.status === 'fulfilled') {
          const list = Array.isArray(ordersRes.value?.data) ? ordersRes.value.data : [];
          setOrders(list);
        }
      } catch (err) {
        console.error('Failed to fetch orders', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId]
  );

  useFocusEffect(
    useCallback(() => {
      fetchOrders(false);
    }, [fetchOrders])
  );

  const handleCancelOrder = (orderId) => {
    Alert.alert(
      t('orders.cancelOrderConfirmTitle'),
      t('orders.cancelOrderConfirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('orders.cancelOrder'),
          style: 'destructive',
          onPress: async () => {
            try {
              setCancellingOrderId(orderId);
              await cancelOrder(orderId);
              Alert.alert(t('common.success'), t('orders.cancelOrderSuccess'));
              fetchOrders(true);
            } catch (err) {
              Alert.alert(
                t('common.error'),
                err?.response?.data?.error || err?.message || t('common.error')
              );
            } finally {
              setCancellingOrderId(null);
            }
          },
        },
      ]
    );
  };

  const handleConfirmOrder = async (orderId) => {
    try {
      setConfirmingOrderId(orderId);
      await confirmOrder(orderId);
      fetchOrders(true);
    } catch (err) {
      Alert.alert(
        t('common.error'),
        err?.response?.data?.error || err?.message || t('common.error')
      );
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const activeOrdersCount = useMemo(
    () => orders.filter((o) => classifyOrder(o) === 'active').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (classifyOrder(order) !== activeTab) return false;
      if (!q) return true;
      const code = String(order.orderNumber || `EGY-${order.id}`).toLowerCase();
      const items = Array.isArray(order.items) ? order.items : [];
      const matchesProduct = items.some((it) =>
        String(it.productName || it.name || '')
          .toLowerCase()
          .includes(q)
      );
      return code.includes(q) || matchesProduct;
    });
  }, [orders, activeTab, searchQuery]);

  // Guest State
  if (!userId) {
    return (
      <View style={styles.root}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.screenBg}
        />
        <View style={[styles.guestContainer, { paddingBottom: floatingNavClearance }]}>
          <View style={styles.guestIconCircle}>
            <MaterialCommunityIcons name="clipboard-list-outline" size={42} color={colors.primary} />
          </View>
          <Text style={styles.guestTitle}>{t('buyer.myOrders')}</Text>
          <Text style={styles.guestSub}>
            {isRTL
              ? 'سجّل الدخول بحسابك لمتابعة طلباتك وشحناتك بكل سهولة.'
              : 'Sign in to track your orders and shipments effortlessly.'}
          </Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => navigation.navigate('Login')}
            style={styles.guestSignInBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.guestSignInText}>{t('auth.login')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const renderOrderCard = ({ item: order }) => {
    const itemsList = Array.isArray(order.items) ? order.items : [];
    const shipmentsList = Array.isArray(order.shipments) ? order.shipments : [];
    const primaryShipment = shipmentsList[0] || null;

    const category = classifyOrder(order);
    const inTransit = category === 'active' && isOrderInTransit(order);
    const isCompleted = category === 'completed';
    const isReturned = category === 'returned';

    const orderCode = order.orderNumber || `EGY-${order.id}`;
    const totalQty =
      itemsList.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0) || itemsList.length || 1;
    const firstItem = itemsList[0] || null;
    const firstItemName = firstItem?.productName || firstItem?.name || t('buyer.myOrders');
    const titleSummary =
      itemsList.length > 1
        ? `${firstItemName} ${t('orders.plusMoreItems', { count: itemsList.length - 1 })}`
        : firstItemName;

    const sellerName = primaryShipment?.sellerName || firstItem?.sellerName || null;
    const subSummary =
      totalQty > 1
        ? t('checkout.itemsSummaryCount', { count: totalQty })
        : [sellerName, t('orders.singleItemLabel', 'قطعة واحدة')].filter(Boolean).join(' • ');

    const canCancel =
      category === 'active' &&
      !inTransit &&
      (shipmentsList.length === 0 ||
        shipmentsList.every((s) => s.status === 'Created' || s.status === 'Pending'));

    const statusBadge = inTransit
      ? {
          text: t('orderTracking.badgeOutForDelivery', 'خارج للتوصيل'),
          bg: colors.accentSoft,
          fg: colors.accentText,
        }
      : isCompleted
        ? {
            text: t('orderTracking.statusDelivered', 'تم التوصيل'),
            bg: colors.successSoft,
            fg: colors.success,
          }
        : isReturned
          ? {
              text:
                order.status === 'Cancelled'
                  ? t('orders.orderCancelledBadge', 'ملغي')
                  : t('profile.statusReturned', 'المرتجعات'),
              bg: colors.dangerSoft,
              fg: colors.danger,
            }
          : {
              text: t('profile.statusProcessing', 'قيد التجهيز'),
              bg: colors.primarySoft,
              fg: colors.primary,
            };

    return (
      <View style={styles.orderCard}>
        {/* Top Header Row: Order Number + Status Pill */}
        <View style={[styles.cardTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', flex: 1 }}>
            <Text style={styles.orderCodeText}>
              {t('orders.orderCodePrefix', { code: orderCode })}
            </Text>
            <Text style={styles.orderDateText}>{formatOrderDate(order.createdAt, isRTL)}</Text>
          </View>

          <View style={[styles.statusPill, { backgroundColor: statusBadge.bg }]}>
            <Text style={[styles.statusPillText, { color: statusBadge.fg }]}>
              {statusBadge.text}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        {/* Middle Product Summary Row: Thumbnails + Title/Qty/Price */}
        <View style={[styles.productRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={[styles.thumbsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {itemsList.slice(0, 2).map((it, idx) => {
              const rawImg = it.productImageUrl || it.imageUrl || null;
              const uri = rawImg ? getImageUrl(rawImg) : null;
              return (
                <View key={`ord-thumb-${it.id || idx}`} style={styles.thumbBox}>
                  {uri ? (
                    <Image source={{ uri }} style={styles.thumbImage} contentFit="contain" />
                  ) : (
                    <Ionicons name="cube-outline" size={20} color={colors.textMuted} />
                  )}
                </View>
              );
            })}
          </View>

          <View style={[styles.productInfoCol, isRTL ? styles.infoRtl : styles.infoLtr]}>
            <Text
              numberOfLines={1}
              style={[styles.productTitle, { textAlign: isRTL ? 'right' : 'left' }]}
            >
              {titleSummary}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.productSub, { textAlign: isRTL ? 'right' : 'left' }]}
            >
              {subSummary}
            </Text>
            <Text style={[styles.orderPrice, { textAlign: isRTL ? 'right' : 'left' }]}>
              {formatCurrency(order.totalAmount ?? order.total ?? 0)}
            </Text>
          </View>
        </View>

        {/* Progress Bar & ETA (for active in-transit orders) */}
        {inTransit && (
          <View style={styles.progressSection}>
            <View style={styles.progressTrack}>
              <View style={styles.progressFill} />
            </View>
            <Text style={[styles.etaText, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('orderTracking.expectedArrival', {
                eta: t('orderTracking.expectedToday', 'متوقع خلال 1–2 يوم'),
              })}
            </Text>
          </View>
        )}

        {/* Bottom Twin Action Buttons */}
        <View style={[styles.actionsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {category === 'active' ? (
            <>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('OrderTracking', {
                    orderId: order.id,
                    order,
                  })
                }
                style={[
                  styles.actionBtn,
                  inTransit ? styles.actionBtnPrimary : styles.actionBtnSoft,
                ]}
              >
                <Text
                  style={[
                    styles.actionBtnText,
                    inTransit ? styles.actionBtnTextPrimary : styles.actionBtnTextSoft,
                  ]}
                >
                  {t('orderTracking.trackOrderBtn', 'تتبع الطلب')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.82}
                onPress={() => setInvoiceOrder(order)}
                style={[
                  styles.actionBtn,
                  inTransit ? styles.actionBtnSoft : styles.actionBtnOutline,
                ]}
              >
                <Text
                  style={[
                    styles.actionBtnText,
                    inTransit ? styles.actionBtnTextSoft : styles.actionBtnTextOutline,
                  ]}
                >
                  {t('orderTracking.detailsLink', 'التفاصيل')}
                </Text>
              </TouchableOpacity>
            </>
          ) : isCompleted ? (
            <>
              {firstItem && (
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  activeOpacity={0.85}
                  onPress={() => {
                    setSelectedReviewProduct({
                      id: firstItem.productId,
                      name: firstItemName,
                    });
                    setShowReviewModal(true);
                  }}
                  style={[styles.actionBtn, styles.actionBtnPrimary]}
                >
                  <Text style={[styles.actionBtnText, styles.actionBtnTextPrimary]}>
                    {t('product.writeReview')}
                  </Text>
                </TouchableOpacity>
              )}

              {firstItem && isWithin14Days(primaryShipment?.deliveredAt, order.createdAt) ? (
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  activeOpacity={0.82}
                  onPress={() => {
                    setSelectedReturnItem({
                      orderId: order.id,
                      shipmentId: primaryShipment?.id || null,
                      productId: firstItem.productId,
                      productName: firstItemName,
                    });
                    setReturnModalVisible(true);
                  }}
                  style={[styles.actionBtn, styles.actionBtnSoft]}
                >
                  <Text style={[styles.actionBtnText, styles.actionBtnTextSoft]}>
                    {t('returns.title')}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  accessible={true}
                  accessibilityRole="button"
                  activeOpacity={0.82}
                  onPress={() => setInvoiceOrder(order)}
                  style={[styles.actionBtn, styles.actionBtnOutline]}
                >
                  <Text style={[styles.actionBtnText, styles.actionBtnTextOutline]}>
                    {t('orderTracking.detailsLink', 'التفاصيل')}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.82}
              onPress={() => setInvoiceOrder(order)}
              style={[styles.actionBtn, styles.actionBtnOutline]}
            >
              <Text style={[styles.actionBtnText, styles.actionBtnTextOutline]}>
                {t('orderTracking.detailsLink', 'التفاصيل')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Secondary Inline Actions (Cancel / Buyer Confirm when applicable) */}
        {(canCancel || (category === 'active' && !order.isBuyerConfirmed)) && (
          <View style={[styles.secondaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {category === 'active' && !order.isBuyerConfirmed && (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                disabled={confirmingOrderId === order.id}
                onPress={() => handleConfirmOrder(order.id)}
                activeOpacity={0.75}
              >
                {confirmingOrderId === order.id ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={styles.confirmInlineText}>{t('orders.confirmOrder')}</Text>
                )}
              </TouchableOpacity>
            )}

            {canCancel && (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                disabled={cancellingOrderId === order.id}
                onPress={() => handleCancelOrder(order.id)}
                activeOpacity={0.75}
              >
                {cancellingOrderId === order.id ? (
                  <ActivityIndicator size="small" color={colors.danger} />
                ) : (
                  <Text style={styles.cancelInlineText}>{t('orders.cancelOrder')}</Text>
                )}
              </TouchableOpacity>
            )}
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

      {/* ─── 0. Top Integrated Header ("طلباتي" + Count Pill + Search Button) ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={[styles.topHeaderStart, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.topHeaderTitle}>{t('buyer.myOrders', 'طلباتي')}</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>
              {activeTab === 'active' ? activeOrdersCount : filteredOrders.length}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('common.search')}
          onPress={() => {
            setSearchOpen((prev) => {
              if (prev) setSearchQuery('');
              return !prev;
            });
          }}
          style={styles.searchCircleBtn}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={searchOpen ? 'close' : 'magnify'}
            size={20}
            color={colors.textPrimary}
          />
        </TouchableOpacity>
      </View>

      {/* Collapsible Inline Search Bar */}
      {searchOpen && (
        <View style={[styles.inlineSearchBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <MaterialCommunityIcons name="magnify" size={19} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('orders.searchOrdersPlaceholder', 'ابحث برقم الطلب أو اسم المنتج...')}
            placeholderTextColor={colors.textMuted}
            style={[styles.inlineSearchInput, { textAlign: isRTL ? 'right' : 'left' }]}
            autoFocus
          />
        </View>
      )}

      {/* ─── 1. 3-Tab Segmented Switcher (الجارية | المكتملة | المرتجعة) ─── */}
      <View style={[styles.segmentTrack, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {[
          { key: 'active', label: t('orders.tabActive', 'الجارية') },
          { key: 'completed', label: t('orders.tabCompleted', 'المكتملة') },
          { key: 'returned', label: t('orders.tabReturned', 'المرتجعة') },
        ].map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.8}
              onPress={() => setActiveTab(tab.key)}
              style={[styles.segmentBtn, isSelected && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, isSelected && styles.segmentTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ─── 2. Orders List ─── */}
      {loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <StoreLoader />
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => `order-${item.id}`}
          renderItem={renderOrderCard}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: floatingNavClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchOrders(true)}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={() => (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <MaterialCommunityIcons
                  name="clipboard-text-outline"
                  size={38}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab === 'active'
                  ? t('orders.emptyActiveTitle', 'لا توجد طلبات جارية حالياً')
                  : activeTab === 'completed'
                    ? t('orders.emptyCompletedTitle', 'لا توجد طلبات مكتملة بعد')
                    : t('orders.emptyReturnedTitle', 'لا توجد طلبات مرتجعة')}
              </Text>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => navigation.navigate('Catalog')}
                style={styles.browseBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.browseBtnText}>{t('cart.browseCatalog')}</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      {/* Modals */}
      <ReviewModal
        visible={showReviewModal}
        productId={selectedReviewProduct?.id}
        productName={selectedReviewProduct?.name}
        onClose={() => {
          setShowReviewModal(false);
          setSelectedReviewProduct(null);
        }}
        onReviewSubmitted={() => {
          setShowReviewModal(false);
          setSelectedReviewProduct(null);
          fetchOrders(true);
        }}
      />

      <ReturnRequestModal
        visible={returnModalVisible}
        item={selectedReturnItem}
        onClose={() => {
          setReturnModalVisible(false);
          setSelectedReturnItem(null);
        }}
        onSuccess={() => {
          setReturnModalVisible(false);
          setSelectedReturnItem(null);
          fetchOrders(true);
        }}
      />

      <OrderDetailsModal
        visible={invoiceOrder !== null}
        order={invoiceOrder}
        onClose={() => setInvoiceOrder(null)}
      />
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
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  topHeaderStart: {
    alignItems: 'center',
    gap: 10,
  },
  topHeaderTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: c.textPrimary,
  },
  countPill: {
    minWidth: 26,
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
  searchCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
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
  segmentTrack: {
    backgroundColor: isDark ? c.cardBg : c.primarySoft,
    borderWidth: isDark ? 1 : 0,
    borderColor: c.border,
    borderRadius: 999,
    padding: 4,
    marginHorizontal: 16,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: isDark ? c.softSurface : c.cardBg,
    borderWidth: isDark ? 1 : 0,
    borderColor: c.subtleBorder,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.25 : 0.06,
        shadowRadius: 5,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: c.textSecondary,
  },
  segmentTextActive: {
    color: isDark ? c.primary : c.textPrimary,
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
  orderCodeText: {
    fontSize: 15,
    fontWeight: '900',
    color: c.textPrimary,
  },
  orderDateText: {
    fontSize: 12,
    color: c.textMuted,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  cardDivider: {
    height: 1,
    backgroundColor: c.border,
    marginVertical: 12,
    opacity: 0.75,
  },
  productRow: {
    alignItems: 'center',
  },
  thumbsGroup: {
    gap: 8,
  },
  thumbBox: {
    width: 56,
    height: 56,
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
  },
  productInfoCol: {
    flex: 1,
  },
  infoRtl: {
    marginRight: 12,
  },
  infoLtr: {
    marginLeft: 12,
  },
  productTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  productSub: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 2,
  },
  orderPrice: {
    fontSize: 15.5,
    fontWeight: '900',
    color: c.textPrimary,
    marginTop: 4,
  },
  progressSection: {
    marginTop: 14,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: isDark ? c.border : c.primarySoft,
    overflow: 'hidden',
  },
  progressFill: {
    width: '72%',
    height: '100%',
    borderRadius: 3,
    backgroundColor: c.primary,
  },
  etaText: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 6,
  },
  actionsRow: {
    gap: 10,
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnPrimary: {
    backgroundColor: c.primaryCta,
  },
  actionBtnSoft: {
    backgroundColor: c.primarySoft,
  },
  actionBtnOutline: {
    backgroundColor: isDark ? c.inputBg : c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  actionBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  actionBtnTextPrimary: {
    color: '#FFFFFF',
  },
  actionBtnTextSoft: {
    color: c.primary,
  },
  actionBtnTextOutline: {
    color: c.textPrimary,
  },
  secondaryRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  confirmInlineText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  cancelInlineText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.danger,
  },
  // Empty & Guest states
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 54,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: c.textPrimary,
    textAlign: 'center',
    marginBottom: 16,
  },
  browseBtn: {
    backgroundColor: c.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  guestContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  guestIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  guestTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 6,
  },
  guestSub: {
    fontSize: 13.5,
    color: c.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  guestSignInBtn: {
    backgroundColor: c.primary,
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 999,
  },
  guestSignInText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
}));
