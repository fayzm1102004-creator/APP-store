import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Linking,
  Alert,
  Platform,
  StatusBar,
  I18nManager,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getOrderById } from '../../api/ordersApi';
import OrderDetailsModal from '../../components/buyer/OrderDetailsModal';
import StoreLoader from '../../components/common/StoreLoader';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl } from '../../utils/imageUrl';
import { openWhatsApp } from '../../utils/whatsapp';
import { getSupportPhone } from '../../utils/appLinks';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const SUPPORT_PHONE = getSupportPhone();

const formatShortTime = (dateStr, isRTL) => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(isRTL ? 'ar-EG' : 'en-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

// Hybrid Tracking Step Resolver:
// Phase 1 (Steps 1-2): Seller-controlled (Created / Pending / Processing / Packed)
// Phase 2 (Steps 3-5): Bosta carrier-controlled (HandedToCarrier -> InTransit/ReadyForPickup -> Delivered)
const resolveHybridTracking = (order, shipment) => {
  const sStatus = (shipment?.status || '').toLowerCase();
  const oStatus = (order?.status || '').toLowerCase();

  const isReturned = sStatus === 'returned' || oStatus === 'returned';
  const isCancelled = sStatus === 'cancelled' || oStatus === 'cancelled';
  const isReadyForPickup = sStatus === 'readyforpickup';

  let step = 1;
  if (sStatus === 'delivered' || oStatus === 'delivered' || oStatus === 'completed') {
    step = 5;
  } else if (
    sStatus === 'intransit' ||
    sStatus === 'outfordelivery' ||
    isReadyForPickup
  ) {
    step = 4;
  } else if (sStatus === 'handedtocarrier' || oStatus === 'shipped') {
    step = 3;
  } else if (
    sStatus === 'processing' ||
    sStatus === 'packed' ||
    sStatus === 'created' ||
    oStatus === 'processing' ||
    oStatus === 'confirmed'
  ) {
    step = 2;
  }

  const isCarrierControlled =
    step >= 3 || isReturned || Boolean(shipment?.courierName || shipment?.courierPhone);

  return {
    step,
    isCarrierControlled,
    isReturned,
    isCancelled,
    isReadyForPickup,
  };
};

export default function OrderTrackingScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const startAlign = isRTL !== I18nManager.isRTL ? 'flex-end' : 'flex-start';
  const insets = useSafeAreaInsets();

  const initialOrder = route?.params?.order || null;
  const orderId = route?.params?.orderId || initialOrder?.id;

  const [order, setOrder] = useState(initialOrder);
  const [selectedShipmentIndex, setSelectedShipmentIndex] = useState(0);
  const [loading, setLoading] = useState(!initialOrder && Boolean(orderId));
  const [refreshing, setRefreshing] = useState(false);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);

  const loadOrder = useCallback(
    async (isPull = false) => {
      if (!orderId) return;
      try {
        if (isPull) setRefreshing(true);
        else if (!initialOrder) setLoading(true);
        const res = await getOrderById(orderId);
        if (res?.data) {
          setOrder(res.data);
        }
      } catch (err) {
        console.warn('Failed to load order for tracking:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderId, initialOrder]
  );

  useEffect(() => {
    Promise.resolve().then(() => {
      loadOrder(false);
    });
  }, [loadOrder]);

  const shipmentsList = useMemo(
    () => (Array.isArray(order?.shipments) ? order.shipments : []),
    [order]
  );

  const activeShipment =
    shipmentsList[selectedShipmentIndex] || shipmentsList[0] || null;

  const itemsList = useMemo(
    () => (Array.isArray(order?.items) ? order.items : []),
    [order]
  );

  // Filter items belonging to the selected seller shipment when multi-vendor
  const sellerItems = useMemo(() => {
    if (!activeShipment) return itemsList;
    const byShipment = itemsList.filter(
      (it) =>
        (activeShipment.id && it.shipmentId === activeShipment.id) ||
        (activeShipment.sellerId && it.sellerId === activeShipment.sellerId)
    );
    return byShipment.length > 0 ? byShipment : itemsList;
  }, [itemsList, activeShipment]);

  const totalQty =
    sellerItems.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0) || sellerItems.length;
  const {
    step: currentStep,
    isCarrierControlled,
    isReturned,
    isCancelled,
    isReadyForPickup,
  } = resolveHybridTracking(order, activeShipment);

  const displayOrderNumber = order?.orderNumber || (order?.id ? `EGY-${order.id}` : 'EGY');
  const sellerId = activeShipment?.sellerId || sellerItems[0]?.sellerId || null;
  const sellerName =
    activeShipment?.sellerName ||
    sellerItems[0]?.sellerName ||
    t('orderTracking.sellerDefaultName', 'التاجر المعتمد');
  const sellerDispatchCity =
    activeShipment?.dispatchCity || activeShipment?.originCity || null;
  const sellerPhone =
    activeShipment?.sellerPhone ||
    activeShipment?.contactPhone ||
    order?.sellerPhone ||
    SUPPORT_PHONE;

  // Bosta carrier fields from BuyerShipmentResponse
  const trackingNumber = activeShipment?.trackingNumber || null;
  const courierName = activeShipment?.courierName || null;
  const courierPhone = activeShipment?.courierPhone || null;
  const hasAssignedCourier = Boolean(courierName || courierPhone);
  const etaDisplay = activeShipment?.estimatedDeliveryAt
    ? formatShortTime(activeShipment.estimatedDeliveryAt, isRTL)
    : activeShipment?.etaMinDays && activeShipment?.etaMaxDays
      ? t('orderTracking.etaDaysRange', {
          min: activeShipment.etaMinDays,
          max: activeShipment.etaMaxDays,
        })
      : t('orderTracking.expectedToday', 'متوقع خلال 1–2 يوم');

  const statusHeadline = isCancelled
    ? t('orderTracking.statusCancelled', 'تم إلغاء الطلب')
    : isReturned
      ? t('orderTracking.statusReturned', 'شحنة مرتجعة')
      : currentStep >= 5
        ? t('orderTracking.statusDelivered', 'تم التوصيل')
        : isReadyForPickup
          ? t('orderTracking.stepReadyForPickup', 'جاهزة للاستلام من فرع بوسطة')
          : currentStep === 4
            ? t('orderTracking.statusOnTheWay', 'في الطريق إليك')
            : currentStep === 3
              ? t('orderTracking.stepHandedToCarrier', 'تم التسليم لشركة الشحن (بوسطة)')
              : currentStep === 2
                ? t('orderTracking.statusPreparing', 'قيد التجهيز')
                : t('orderTracking.statusConfirmed', 'تم تأكيد الطلب');

  const statusBadgeText = isCancelled
    ? t('orderTracking.badgeCancelled', 'ملغي')
    : isReturned
      ? t('orderTracking.badgeReturned', 'مرتجع')
      : currentStep >= 5
        ? t('orderTracking.badgeDelivered', 'مكتمل')
        : currentStep >= 3
          ? t('orderTracking.badgeOutForDelivery', 'خارج للتوصيل')
          : t('orderTracking.badgePreparing', 'جاري التجهيز');

  const destinationLabel = [
    order?.shippingCity || order?.city,
    order?.shippingArea || order?.area || order?.shippingGovernorate || order?.governorate,
  ]
    .filter(Boolean)
    .join('، ');

  const timelineSteps = [
    {
      step: 1,
      title: t('orderTracking.stepConfirmed', 'تم استلام الطلب لدى التاجر'),
      stageTag: t('orderTracking.stageSellerTag'),
      time: formatShortTime(order?.createdAt, isRTL),
    },
    {
      step: 2,
      title: t('orderTracking.stepPrepared', 'جاري تجهيز الطلب بواسطة التاجر'),
      subtitle: sellerDispatchCity
        ? t('orderTracking.sellerDispatchFrom', { city: sellerDispatchCity })
        : sellerName,
      stageTag: t('orderTracking.stageSellerTag'),
      time:
        currentStep >= 2
          ? formatShortTime(activeShipment?.createdAt || order?.updatedAt, isRTL)
          : '',
    },
    {
      step: 3,
      title: t('orderTracking.stepHandedToCarrier', 'تم التسليم لشركة الشحن (بوسطة)'),
      subtitle: trackingNumber
        ? t('orderTracking.waybillLabel', { number: trackingNumber })
        : null,
      stageTag: t('orderTracking.stageCarrierTag'),
      time:
        currentStep >= 3
          ? formatShortTime(activeShipment?.shippedAt || activeShipment?.updatedAt, isRTL)
          : '',
    },
    {
      step: 4,
      title: isReadyForPickup
        ? t('orderTracking.stepReadyForPickup', 'جاهزة للاستلام من فرع بوسطة')
        : t('orderTracking.stepOnTheWay', 'في الطريق إليك مع المندوب'),
      subtitle: courierName
        ? t('orderTracking.courierAssigned', { name: courierName })
        : destinationLabel || null,
      stageTag: t('orderTracking.stageCarrierTag'),
      time:
        currentStep >= 4 && activeShipment?.estimatedDeliveryAt
          ? formatShortTime(activeShipment.estimatedDeliveryAt, isRTL)
          : '',
    },
    {
      step: 5,
      title: isReturned
        ? t('orderTracking.statusReturned', 'شحنة مرتجعة')
        : t('orderTracking.stepDelivered', 'تم التوصيل'),
      subtitle:
        isReturned && activeShipment?.returnReason
          ? t(`returnReason.${activeShipment.returnReason}`, {
              defaultValue: activeShipment.returnReason,
            })
          : null,
      stageTag: t('orderTracking.stageCarrierTag'),
      time:
        currentStep >= 5
          ? formatShortTime(activeShipment?.deliveredAt || order?.completedAt, isRTL)
          : etaDisplay,
    },
  ];

  // Active contact target switches automatically: Bosta Courier in Phase 2 (when assigned), Seller in Phase 1
  const activeContactPhone = isCarrierControlled && courierPhone ? courierPhone : sellerPhone;
  const activeContactName =
    isCarrierControlled && hasAssignedCourier
      ? courierName || t('orderTracking.bostaCarrierTitle')
      : isCarrierControlled
        ? t('orderTracking.bostaCarrierTitle')
        : sellerName;

  const handleCallContact = async () => {
    try {
      const url = `tel:${activeContactPhone}`;
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t('helpCenter.callUs', 'اتصل بنا'), activeContactPhone);
      }
    } catch {
      Alert.alert(t('helpCenter.callUs', 'اتصل بنا'), activeContactPhone);
    }
  };

  const handleChatContact = async () => {
    const msg = isRTL
      ? `مرحباً ${activeContactName}، أستفسر عن الطلب رقم #${displayOrderNumber}${trackingNumber ? ` (بوليصة #${trackingNumber})` : ''}`
      : `Hello ${activeContactName}, I have an inquiry regarding order #${displayOrderNumber}${trackingNumber ? ` (Waybill #${trackingNumber})` : ''}`;
    const opened = await openWhatsApp(activeContactPhone, msg);
    if (!opened) {
      Alert.alert(t('helpCenter.whatsapp', 'واتساب'), activeContactPhone);
    }
  };

  const handleOpenSellerStore = () => {
    if (!sellerId) return;
    navigation.navigate('SellerStore', { sellerId, sellerName });
  };

  if (loading && !order) {
    return (
      <View style={styles.loadingRoot}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.screenBg}
        />
        <StoreLoader />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: rowDirection,
          },
        ]}
      >
        <View style={[styles.topHeaderStart, { flexDirection: rowDirection }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('common.back', 'رجوع')}
            onPress={() => navigation.goBack()}
            style={styles.backCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={isRTL ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.textPrimary}
            />
          </TouchableOpacity>

          <View style={{ alignItems: startAlign }}>
            <Text style={styles.topHeaderTitle}>{t('orderTracking.title', 'تتبع الطلب')}</Text>
            <Text style={styles.topHeaderSub}>
              {t('orderTracking.orderNumber', { id: displayOrderNumber })}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={() => navigation.navigate('HelpCenter')}
          style={[styles.helpPillBtn, { flexDirection: rowDirection }]}
        >
          <MaterialCommunityIcons name="help-circle-outline" size={16} color={colors.primary} />
          <Text style={styles.helpPillText}>{t('orderTracking.helpBtn', 'مساعدة')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadOrder(true)}
            colors={[colors.primary]}
          />
        }
      >
        {/* Multi-Seller Tabs (when order contains items from multiple sellers) */}
        {shipmentsList.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.sellerTabsRow,
              { flexDirection: rowDirection },
            ]}
          >
            {shipmentsList.map((ship, idx) => {
              const isSelected = idx === selectedShipmentIndex;
              return (
                <TouchableOpacity
                  key={`ship-tab-${ship.id || idx}`}
                  accessible={true}
                  accessibilityRole="button"
                  onPress={() => setSelectedShipmentIndex(idx)}
                  style={[styles.sellerTabChip, isSelected && styles.sellerTabChipActive]}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="storefront-outline"
                    size={15}
                    color={isSelected ? '#FFFFFF' : colors.primary}
                  />
                  <Text
                    style={[styles.sellerTabText, isSelected && styles.sellerTabTextActive]}
                    numberOfLines={1}
                  >
                    {ship.sellerName || `${t('orderTracking.sellerDefaultName')} ${idx + 1}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* ─── 1. Hero Route Map & Seller Status Card ─── */}
        <View style={styles.mapStatusCard}>
          {/* Stylized Route Map Canvas: Seller Store → Buyer Home */}
          <View style={styles.mapCanvas}>
            <View style={[styles.mapRoadH, { top: 44 }]} />
            <View style={[styles.mapRoadH, { top: 108 }]} />
            <View style={[styles.mapRoadH, { top: 158 }]} />
            <View style={[styles.mapRoadV, { left: '28%' }]} />
            <View style={[styles.mapRoadV, { left: '66%' }]} />

            <View style={[styles.mapParkBlock, { top: 18, left: 20, width: 64, height: 34 }]} />
            <View style={[styles.mapParkBlock, { bottom: 18, right: 24, width: 78, height: 42 }]} />

            <View style={styles.routeArc} />

            {/* Destination Home Pin */}
            <View style={[styles.homePinWrap, isRTL ? { right: '26%' } : { left: '26%' }]}>
              <View style={styles.homePinCircle}>
                <MaterialCommunityIcons name="home" size={15} color="#FFFFFF" />
              </View>
              <View style={styles.homePinPointer} />
            </View>

            {/* Origin / Live Carrier Marker */}
            <View style={[styles.sellerPinHalo, isRTL ? { left: '24%' } : { right: '24%' }]}>
              <View style={styles.sellerPinCircle}>
                <MaterialCommunityIcons
                  name={isCarrierControlled ? 'truck-delivery' : 'storefront'}
                  size={17}
                  color="#FFFFFF"
                />
              </View>
            </View>

            {/* Floating Live Stage Pill (Seller vs Bosta) */}
            <View
              style={[
                styles.etaFloatingPill,
                isRTL ? { left: 12 } : { right: 12 },
                { flexDirection: rowDirection },
              ]}
            >
              <MaterialCommunityIcons
                name={isCarrierControlled ? 'truck-fast-outline' : 'storefront-outline'}
                size={15}
                color={colors.primary}
              />
              <Text style={styles.etaFloatingText} numberOfLines={1}>
                {isCarrierControlled
                  ? trackingNumber
                    ? `${t('orderTracking.etaMinutes')} • #${trackingNumber}`
                    : t('orderTracking.updatedByBosta')
                  : sellerDispatchCity
                    ? t('orderTracking.sellerDispatchFrom', { city: sellerDispatchCity })
                    : t('orderTracking.updatedBySeller', 'تحديث التاجر')}
              </Text>
            </View>
          </View>

          {/* Status Summary Footer inside Map Card */}
          <View style={[styles.statusSummaryRow, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1, alignItems: startAlign }}>
              <Text style={styles.statusHeadline}>{statusHeadline}</Text>
              <Text style={styles.statusEtaSub}>
                {t('orderTracking.expectedArrival', { eta: etaDisplay })}
              </Text>
            </View>

            <View style={styles.statusBadgePill}>
              <Text style={styles.statusBadgeText}>{statusBadgeText}</Text>
            </View>
          </View>
        </View>

        {/* ─── 2. Hybrid Contact Card (Bosta Courier in Phase 2 / Seller in Phase 1) ─── */}
        <View style={[styles.sellerCard, { flexDirection: rowDirection }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={!isCarrierControlled && sellerId ? 0.8 : 1}
            disabled={isCarrierControlled || !sellerId}
            onPress={handleOpenSellerStore}
            style={[styles.sellerStartGroup, { flexDirection: rowDirection }]}
          >
            <View style={styles.sellerAvatar}>
              <MaterialCommunityIcons
                name={isCarrierControlled ? 'truck-delivery-outline' : 'storefront-outline'}
                size={23}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1, alignItems: startAlign }}>
              <Text style={styles.sellerName} numberOfLines={1}>
                {activeContactName}
              </Text>
              <Text style={styles.sellerRole} numberOfLines={1}>
                {isCarrierControlled
                  ? hasAssignedCourier
                    ? t('orderTracking.courierRole')
                    : trackingNumber
                      ? `${t('orderTracking.bostaCarrierRole')} • #${trackingNumber}`
                      : t('orderTracking.bostaCarrierRole')
                  : t('orderTracking.sellerRole', 'متجر موثق • تحديث مباشر من التاجر')}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={[styles.sellerActions, { flexDirection: rowDirection }]}>
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('helpCenter.whatsapp', 'واتساب')}
              onPress={handleChatContact}
              style={styles.sellerChatBtn}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="chat-processing-outline" size={19} color={colors.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('helpCenter.callUs', 'اتصل بنا')}
              onPress={handleCallContact}
              style={styles.sellerCallBtn}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="phone-outline" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── 3. Vertical 5-Step Hybrid Timeline Card (Seller -> Bosta) ─── */}
        <View style={styles.timelineCard}>
          {timelineSteps.map((item, idx) => {
            const isCompleted = currentStep > item.step || (item.step === 5 && currentStep === 5);
            const isActive = currentStep === item.step && item.step < 5;
            const isLast = idx === timelineSteps.length - 1;

            return (
              <View
                key={`step-${item.step}`}
                style={[styles.timelineRow, { flexDirection: rowDirection }]}
              >
                <View style={styles.timelineIndicatorCol}>
                  {isCompleted ? (
                    <View style={styles.stepCircleDone}>
                      <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" />
                    </View>
                  ) : isActive ? (
                    <View style={styles.stepCircleActiveHalo}>
                      <View style={styles.stepCircleActiveDot} />
                    </View>
                  ) : (
                    <View style={styles.stepCirclePending} />
                  )}

                  {!isLast && (
                    <View
                      style={[
                        styles.stepVerticalLine,
                        isCompleted && styles.stepVerticalLineDone,
                      ]}
                    />
                  )}
                </View>

                <View
                  style={[
                    styles.timelineContent,
                    isRTL ? styles.timelineContentRtl : styles.timelineContentLtr,
                    { flexDirection: rowDirection },
                  ]}
                >
                  <View style={{ flex: 1, alignItems: startAlign }}>
                    <Text
                      style={[
                        styles.timelineTitle,
                        !isCompleted && !isActive && styles.timelineTitlePending,
                      ]}
                    >
                      {item.title}
                    </Text>
                    {item.subtitle ? (
                      <Text style={styles.timelineSubtitle}>{item.subtitle}</Text>
                    ) : null}
                  </View>

                  {item.time ? (
                    <Text style={styles.timelineTime} numberOfLines={1}>
                      {item.time}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        {/* ─── 4. Bottom Order Summary & Details Card ─── */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => setDetailsModalVisible(true)}
          style={[styles.orderSummaryCard, { flexDirection: rowDirection }]}
        >
          <View style={[styles.summaryStartGroup, { flexDirection: rowDirection }]}>
            <View style={[styles.miniThumbsRow, { flexDirection: rowDirection }]}>
              {sellerItems.slice(0, 2).map((it, idx) => {
                const rawImg = it.productImageUrl || it.imageUrl || null;
                const uri = rawImg ? getImageUrl(rawImg) : null;
                return (
                  <View key={`track-thumb-${it.id || idx}`} style={styles.miniThumbBox}>
                    {uri ? (
                      <Image source={{ uri }} style={styles.miniThumbImg} contentFit="contain" />
                    ) : (
                      <Ionicons name="cube-outline" size={16} color={colors.textMuted} />
                    )}
                  </View>
                );
              })}
            </View>

            <View style={{ flex: 1, alignItems: startAlign }}>
              <Text style={styles.summaryTitle} numberOfLines={1}>
                {t('checkout.itemsSummaryCount', { count: totalQty || 1 })} •{' '}
                {formatCurrency(order?.totalAmount ?? order?.total ?? 0)}
              </Text>
              <Text style={styles.summaryAddress} numberOfLines={1}>
                {destinationLabel || order?.shippingAddress || t('profile.defaultDelivery')}
              </Text>
            </View>
          </View>

          <View style={[styles.detailsLinkRow, { flexDirection: rowDirection }]}>
            <Text style={styles.detailsLinkText}>{t('orderTracking.detailsLink', 'التفاصيل')}</Text>
            <MaterialCommunityIcons
              name={isRTL ? 'chevron-left' : 'chevron-right'}
              size={18}
              color={colors.accentText}
            />
          </View>
        </TouchableOpacity>
      </ScrollView>

      <OrderDetailsModal
        visible={detailsModalVisible}
        order={order}
        onClose={() => setDetailsModalVisible(false)}
      />
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  root: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  loadingRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.screenBg,
  },
  topHeaderBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: c.screenBg,
  },
  topHeaderStart: {
    alignItems: 'center',
    gap: 12,
  },
  backCircleBtn: {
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
  topHeaderTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: c.textPrimary,
  },
  topHeaderSub: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 1,
  },
  helpPillBtn: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: c.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  helpPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 12,
  },
  sellerTabsRow: {
    gap: 8,
    paddingBottom: 2,
  },
  sellerTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  sellerTabChipActive: {
    backgroundColor: c.primary,
    borderColor: c.primary,
  },
  sellerTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.textPrimary,
    maxWidth: 150,
  },
  sellerTabTextActive: {
    color: '#FFFFFF',
  },
  mapStatusCard: {
    backgroundColor: c.cardBg,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    overflow: 'hidden',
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
  mapCanvas: {
    height: 185,
    backgroundColor: isDark ? '#171E1C' : '#EFEFE8',
    position: 'relative',
    overflow: 'hidden',
  },
  mapRoadH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 7,
    backgroundColor: isDark ? '#232D2A' : '#FFFFFF',
  },
  mapRoadV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 7,
    backgroundColor: isDark ? '#232D2A' : '#FFFFFF',
  },
  mapParkBlock: {
    position: 'absolute',
    borderRadius: 10,
    backgroundColor: isDark ? 'rgba(72, 169, 150, 0.10)' : 'rgba(220, 231, 227, 0.85)',
  },
  routeArc: {
    position: 'absolute',
    top: 66,
    left: '31%',
    right: '31%',
    height: 54,
    borderTopWidth: 2.5,
    borderColor: c.primary,
    borderStyle: 'dashed',
    borderRadius: 40,
  },
  homePinWrap: {
    position: 'absolute',
    top: 38,
    alignItems: 'center',
  },
  homePinCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#F6F4EF',
  },
  homePinPointer: {
    width: 8,
    height: 8,
    backgroundColor: c.primaryCta,
    transform: [{ rotate: '45deg' }],
    marginTop: -4,
  },
  sellerPinHalo: {
    position: 'absolute',
    bottom: 28,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(217, 93, 57, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerPinCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  etaFloatingPill: {
    position: 'absolute',
    top: 12,
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.elevatedBg,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.border,
    maxWidth: '72%',
  },
  etaFloatingText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  statusSummaryRow: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusHeadline: {
    fontSize: 17,
    fontWeight: '900',
    color: c.textPrimary,
  },
  statusEtaSub: {
    fontSize: 12.5,
    color: c.textSecondary,
    marginTop: 3,
  },
  statusBadgePill: {
    backgroundColor: c.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: c.accentText,
  },
  sellerCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sellerStartGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  sellerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  sellerRole: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 2,
  },
  sellerActions: {
    alignItems: 'center',
    gap: 8,
  },
  sellerChatBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerCallBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineCard: {
    backgroundColor: c.cardBg,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: c.border,
  },
  timelineRow: {
    alignItems: 'flex-start',
  },
  timelineIndicatorCol: {
    width: 24,
    alignItems: 'center',
  },
  stepCircleDone: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActiveHalo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: c.accent,
  },
  stepCircleActiveDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: c.accent,
  },
  stepCirclePending: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.cardBg,
    borderWidth: 1.5,
    borderColor: c.border,
  },
  stepVerticalLine: {
    width: 2,
    height: 30,
    backgroundColor: c.border,
    marginVertical: 3,
  },
  stepVerticalLineDone: {
    backgroundColor: c.primary,
  },
  timelineContent: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 20,
    gap: 8,
  },
  timelineContentRtl: {
    marginRight: 12,
  },
  timelineContentLtr: {
    marginLeft: 12,
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  timelineTitlePending: {
    color: c.textMuted,
    fontWeight: '700',
  },
  timelineSubtitle: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 2,
  },
  timelineTime: {
    fontSize: 11.5,
    color: c.textMuted,
    fontWeight: '600',
  },
  orderSummaryCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryStartGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  miniThumbsRow: {
    gap: 6,
  },
  miniThumbBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    overflow: 'hidden',
  },
  miniThumbImg: {
    width: '100%',
    height: '100%',
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  summaryAddress: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 2,
  },
  detailsLinkRow: {
    alignItems: 'center',
    gap: 2,
  },
  detailsLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: isDark ? c.accent : c.accentText,
  },
}));
