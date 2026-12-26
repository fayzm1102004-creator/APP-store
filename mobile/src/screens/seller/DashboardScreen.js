import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar,
  Modal,
  TextInput,
  Alert,
  I18nManager,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthContext } from '../../context/AuthContext';
import { getSellerDashboard } from '../../api/usersApi';
import { fetchSafeAppConfig } from '../../api/configApi';
import { getMyProducts, quickUpdateProductStock } from '../../api/productsApi';
import { getUnreadCount } from '../../api/notificationsApi';
import { updateShipmentStatus } from '../../api/shipmentsApi';
import { formatCurrency } from '../../utils/currency';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

const SPARKLINE_BARS = [24, 38, 30, 52, 74, 48, 62];

export default function DashboardScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { userName } = useContext(AuthContext);
  const isFocused = useIsFocused();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const startAlign = isRTL !== I18nManager.isRTL ? 'flex-end' : 'flex-start';

  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState('month'); // 'month' | 'today'
  const [features, setFeatures] = useState({ wallet: false, coupons: false });
  const [activeProductsCount, setActiveProductsCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dispatchingId, setDispatchingId] = useState(null);

  const [dashboard, setDashboard] = useState({
    storeName: '',
    dispatchCity: '',
    todayRevenue: 0,
    monthRevenue: 0,
    pendingClearanceAmount: 0,
    deliveredOrdersCount: 0,
    returnedShipmentsCount: 0,
    deliverySuccessRate: 100,
    pendingHandoverCount: 0,
    lowStockProductsCount: 0,
    outOfStockProductsCount: 0,
    topSellingProducts: [],
    lowStockAlerts: [],
    recentShipments: [],
  });

  // Quick Restock Modal State
  const [restockModalVisible, setRestockModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [newStockInput, setNewStockInput] = useState('');
  const [updatingStock, setUpdatingStock] = useState(false);

  const fetchDashboardData = useCallback(async (isPull = false) => {
    try {
      if (isPull) setRefreshing(true);
      else setLoading(true);

      const [dashRes, cfgRes, productsRes, unreadRes] = await Promise.allSettled([
        getSellerDashboard(),
        fetchSafeAppConfig(),
        getMyProducts(),
        getUnreadCount(),
      ]);

      if (cfgRes.status === 'fulfilled' && cfgRes.value) {
        setFeatures({
          wallet: Boolean(cfgRes.value.walletEnabled || cfgRes.value.vendorPayoutsEnabled),
          coupons: Boolean(cfgRes.value.couponsEnabled),
        });
      }

      if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
        setDashboard(dashRes.value.data);
      }

      if (productsRes.status === 'fulfilled' && Array.isArray(productsRes.value?.data)) {
        setActiveProductsCount(productsRes.value.data.length);
      }

      if (unreadRes.status === 'fulfilled') {
        const raw = unreadRes.value?.data?.unreadCount ?? unreadRes.value?.data?.count ?? unreadRes.value?.data ?? 0;
        setUnreadCount(Number(raw) || 0);
      }
    } catch (err) {
      console.error('Failed to load seller dashboard', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) {
      const id = setTimeout(() => {
        fetchDashboardData(false);
      }, 0);
      return () => clearTimeout(id);
    }
  }, [isFocused, fetchDashboardData]);

  const handleAcceptAndPrepare = async (shipment) => {
    if (!shipment?.id || dispatchingId) return;
    try {
      setDispatchingId(shipment.id);
      await updateShipmentStatus(shipment.id, 'HandedToCarrier');
      Alert.alert(t('common.save'), t('seller.handedToCarrierSuccess'));
      await fetchDashboardData(true);
    } catch (err) {
      Alert.alert(
        t('common.error'),
        err?.response?.data?.error || err?.message || t('common.error')
      );
    } finally {
      setDispatchingId(null);
    }
  };

  const handleSaveRestock = async () => {
    if (!selectedProduct) return;
    const stockVal = parseInt(newStockInput, 10);
    if (Number.isNaN(stockVal) || stockVal < 0) {
      Alert.alert(t('common.error'), t('common.fillAllFields'));
      return;
    }
    try {
      setUpdatingStock(true);
      await quickUpdateProductStock(selectedProduct.productId, { stock: stockVal });
      setRestockModalVisible(false);
      await fetchDashboardData(true);
    } catch {
      Alert.alert(t('common.error'), isRTL ? 'تعذر تحديث المخزون' : 'Failed to update stock');
    } finally {
      setUpdatingStock(false);
    }
  };

  const activeRevenue =
    period === 'month' ? dashboard.monthRevenue || 0 : dashboard.todayRevenue || 0;
  const successRate =
    dashboard.deliverySuccessRate != null ? Math.round(dashboard.deliverySuccessRate) : 100;
  const actionShipments = Array.isArray(dashboard.recentShipments)
    ? dashboard.recentShipments.slice(0, 3)
    : [];
  const lowStockAlerts = Array.isArray(dashboard.lowStockAlerts)
    ? dashboard.lowStockAlerts.slice(0, 3)
    : [];

  if (loading && !refreshing && !dashboard.storeName) {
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

      {/* ─── 0. Top Integrated Seller Header ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: rowDirection,
          },
        ]}
      >
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={() => navigation.navigate('StoreSettings')}
          style={[styles.storeIdentityGroup, { flexDirection: rowDirection }]}
        >
          <View style={styles.storeLogoTile}>
            <MaterialCommunityIcons name="storefront-outline" size={22} color={colors.primary} />
          </View>

          <View style={{ alignItems: startAlign, flex: 1 }}>
            <Text style={styles.storeNameText} numberOfLines={1}>
              {dashboard.storeName || userName || (isRTL ? 'متجر التاجر' : 'Seller Store')}
            </Text>
            <View style={[styles.storeStatusRow, { flexDirection: rowDirection }]}>
              <Text style={styles.sellerModeText}>
                {t('sellerDashboard.sellerMode', 'وضع التاجر')}
              </Text>
              <View style={[styles.openStatusPill, { flexDirection: rowDirection }]}>
                <View style={styles.openDot} />
                <Text style={styles.openStatusText}>
                  {t('sellerDashboard.storeOpen', 'مفتوح')}
                </Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>

        <View style={[styles.headerActionsGroup, { flexDirection: rowDirection }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('profile.notificationsAction')}
            onPress={() => navigation.navigate('Notifications')}
            style={styles.headerCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="bell-outline" size={20} color={colors.textPrimary} />
            {unreadCount > 0 && <View style={styles.notifDot} />}
          </TouchableOpacity>

          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('seller.myProducts')}
            onPress={() => navigation.navigate('MyProducts')}
            style={styles.headerCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="eye-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: floatingNavClearance },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchDashboardData(true)}
            colors={[colors.primary]}
          />
        }
      >
        {/* ─── 1. Hero Revenue & Balance Card ─── */}
        <View style={styles.heroCard}>
          <View style={[styles.heroTopRow, { flexDirection: rowDirection }]}>
            <View style={{ alignItems: startAlign, flex: 1 }}>
              <Text style={styles.heroLabel}>
                {period === 'month'
                  ? t('sellerDashboard.monthSales', 'مبيعات هذا الشهر')
                  : t('sellerDashboard.todaySales', 'مبيعات اليوم')}
              </Text>
              <View style={[styles.heroRevenueRow, { flexDirection: rowDirection }]}>
                <Text style={styles.heroRevenueValue}>{formatCurrency(activeRevenue)}</Text>
                <View style={styles.growthPill}>
                  <Text style={styles.growthPillText}>{`${successRate}%`}</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.8}
              onPress={() => setPeriod((p) => (p === 'month' ? 'today' : 'month'))}
              style={[styles.periodSelectPill, { flexDirection: rowDirection }]}
            >
              <Text style={styles.periodSelectText}>
                {period === 'month'
                  ? t('sellerDashboard.periodMonth', 'هذا الشهر')
                  : t('sellerDashboard.periodToday', 'اليوم')}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={15} color="#F6F4EF" />
            </TouchableOpacity>
          </View>

          {/* Stylized Sales Trend Bars */}
          <View style={styles.sparklineRow}>
            {SPARKLINE_BARS.map((h, idx) => {
              const isPeak = idx === 4;
              return (
                <View key={`bar-${idx}`} style={styles.sparkCol}>
                  {isPeak && <View style={styles.peakDot} />}
                  <View
                    style={[
                      styles.sparkBar,
                      { height: h },
                      isPeak && styles.sparkBarPeak,
                    ]}
                  />
                </View>
              );
            })}
          </View>

          <View style={styles.heroDivider} />

          {/* Bottom Balance & Action Row */}
          <View style={[styles.heroBottomRow, { flexDirection: rowDirection }]}>
            <Text style={styles.balanceText} numberOfLines={1}>
              {features.wallet
                ? t('sellerDashboard.availableBalance', 'الرصيد المتاح:')
                : t('sellerDashboard.pendingBalance', 'قيد التحصيل:')}{' '}
              <Text style={styles.balanceAmount}>
                {formatCurrency(dashboard.pendingClearanceAmount || 0)}
              </Text>
            </Text>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate(features.wallet ? 'SellerWallet' : 'SellerOrders')
              }
              style={styles.heroCtaPill}
            >
              <Text style={styles.heroCtaText}>
                {features.wallet
                  ? t('sellerDashboard.withdrawBtn', 'سحب')
                  : t('sellerDashboard.ordersBtn', 'الطلبات')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── 2. 2×2 Executive KPI Grid ─── */}
        <View style={[styles.kpiGridRow, { flexDirection: rowDirection }]}>
          {/* KPI 1: New / Pending Orders */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => navigation.navigate('SellerOrders')}
            style={styles.kpiCard}
          >
            <View style={[styles.kpiTopRow, { flexDirection: rowDirection }]}>
              <View style={styles.kpiIconCircle}>
                <MaterialCommunityIcons
                  name="package-variant-closed"
                  size={18}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.kpiNumber}>{dashboard.pendingHandoverCount ?? 0}</Text>
            </View>
            <View style={[styles.kpiLabelRow, { flexDirection: rowDirection }]}>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                {t('sellerDashboard.newOrders', 'طلبات جديدة')}
              </Text>
              {(dashboard.pendingHandoverCount ?? 0) > 0 && (
                <View style={[styles.urgentTag, { flexDirection: rowDirection }]}>
                  <View style={styles.urgentDot} />
                  <Text style={styles.urgentText}>{t('sellerDashboard.urgent', 'عاجل')}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* KPI 2: Active Products */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => navigation.navigate('MyProducts')}
            style={styles.kpiCard}
          >
            <View style={{ alignItems: startAlign }}>
              <Text style={styles.kpiNumber}>{activeProductsCount}</Text>
              <Text style={[styles.kpiLabel, { marginTop: 6 }]} numberOfLines={1}>
                {t('sellerDashboard.activeProducts', 'منتج نشط')}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={[styles.kpiGridRow, { flexDirection: rowDirection }]}>
          {/* KPI 3: Completed Orders */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => navigation.navigate('SellerOrders')}
            style={styles.kpiCard}
          >
            <View style={{ alignItems: startAlign }}>
              <Text style={styles.kpiNumber}>{dashboard.deliveredOrdersCount ?? 0}</Text>
              <Text style={[styles.kpiLabel, { marginTop: 6 }]} numberOfLines={1}>
                {t('sellerDashboard.completedOrders', 'طلبات مكتملة')}
              </Text>
            </View>
          </TouchableOpacity>

          {/* KPI 4: Delivery Success Rate */}
          <View style={styles.kpiCard}>
            <View style={{ alignItems: startAlign }}>
              <View style={[styles.ratingValueRow, { flexDirection: rowDirection }]}>
                <Text style={styles.kpiNumber}>{`${successRate}%`}</Text>
                <MaterialCommunityIcons name="star" size={18} color={colors.star} />
              </View>
              <Text style={[styles.kpiLabel, { marginTop: 6 }]} numberOfLines={1}>
                {t('sellerDashboard.deliveryRate', 'نسبة التوصيل')}
              </Text>
            </View>
          </View>
        </View>

        {/* ─── 3. Orders Needing Action Section ─── */}
        <View style={[styles.sectionHeaderRow, { flexDirection: rowDirection }]}>
          <Text style={styles.sectionTitle}>
            {t('sellerDashboard.ordersNeedAction', 'طلبات تحتاج إجراء')}
          </Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => navigation.navigate('SellerOrders')}
            activeOpacity={0.7}
          >
            <Text style={styles.viewAllLink}>{t('profile.viewAllShort', 'عرض الكل')}</Text>
          </TouchableOpacity>
        </View>

        {actionShipments.length === 0 ? (
          <View style={styles.emptyOrdersCard}>
            <MaterialCommunityIcons
              name="check-circle-outline"
              size={28}
              color={colors.primary}
            />
            <Text style={styles.emptyOrdersText}>
              {t('sellerDashboard.noPendingOrders', 'لا توجد طلبات معلّقة تحتاج إجراء حالياً')}
            </Text>
          </View>
        ) : (
          actionShipments.map((shipment, idx) => {
            const isCreated = shipment.status === 'Created' || shipment.status === 'Pending';
            const orderCode = shipment.orderId ? `EGY-${shipment.orderId}` : `#${shipment.id}`;
            const firstItemName =
              shipment.firstProductName ||
              shipment.items?.[0]?.productName ||
              t('seller.orders');

            return (
              <View key={`act-ship-${shipment.id || idx}`} style={styles.orderActionCard}>
                <View style={[styles.orderCardTop, { flexDirection: rowDirection }]}>
                  <Text style={styles.orderCodeTitle}>
                    {t('orders.orderCodePrefix', { code: orderCode })}
                  </Text>
                  <View style={styles.newOrderBadge}>
                    <Text style={styles.newOrderBadgeText}>
                      {isCreated
                        ? t('sellerDashboard.newBadge', 'جديد')
                        : t(`shipmentStatus.${shipment.status}`, {
                            defaultValue: shipment.status,
                          })}
                    </Text>
                  </View>
                </View>

                <Text
                  numberOfLines={1}
                  style={[styles.orderItemSub, { textAlign: isRTL ? 'right' : 'left' }]}
                >
                  {`${firstItemName}  •  ${formatCurrency(
                    shipment.codAmount ?? shipment.itemsSubtotal ?? 0
                  )}`}
                </Text>

                <View style={[styles.orderBtnsRow, { flexDirection: rowDirection }]}>
                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    activeOpacity={0.85}
                    disabled={dispatchingId === shipment.id}
                    onPress={() =>
                      isCreated
                        ? handleAcceptAndPrepare(shipment)
                        : navigation.navigate('SellerOrders')
                    }
                    style={styles.acceptBtn}
                  >
                    {dispatchingId === shipment.id ? (
                      <ActivityIndicator size="small" color="#F6F4EF" />
                    ) : (
                      <Text style={styles.acceptBtnText}>
                        {t('sellerDashboard.acceptAndPrepare', 'قبول وتجهيز')}
                      </Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    activeOpacity={0.82}
                    onPress={() => navigation.navigate('SellerOrders')}
                    style={styles.detailsBtn}
                  >
                    <Text style={styles.detailsBtnText}>
                      {t('orderTracking.detailsLink', 'التفاصيل')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        {/* ─── 4. Low Stock Alerts (when present) ─── */}
        {lowStockAlerts.length > 0 && (
          <>
            <View style={[styles.sectionHeaderRow, { flexDirection: rowDirection }]}>
              <Text style={styles.sectionTitle}>
                {t('sellerDashboard.lowStockTitle', 'تنبيهات المخزون المنخفض')}
              </Text>
            </View>

            <View style={styles.alertsCard}>
              {lowStockAlerts.map((prod, idx) => (
                <View
                  key={`low-${prod.productId || idx}`}
                  style={[
                    styles.alertRow,
                    { flexDirection: rowDirection },
                    idx < lowStockAlerts.length - 1 && styles.alertDivider,
                  ]}
                >
                  <View style={{ flex: 1, alignItems: startAlign }}>
                    <Text style={styles.alertProdName} numberOfLines={1}>
                      {prod.productName}
                    </Text>
                    <Text style={styles.alertStockText}>
                      {t('product.lowStock', { count: prod.currentStock ?? 0 })}
                    </Text>
                  </View>

                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    onPress={() => {
                      setSelectedProduct(prod);
                      setNewStockInput(String((prod.currentStock || 0) + 10));
                      setRestockModalVisible(true);
                    }}
                    style={styles.restockPill}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.restockPillText}>
                      {t('sellerDashboard.restockBtn', 'تزويد')}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Quick Restock Modal */}
      <Modal
        visible={restockModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRestockModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {selectedProduct?.productName || t('sellerDashboard.restockBtn')}
            </Text>
            <TextInput
              value={newStockInput}
              onChangeText={setNewStockInput}
              keyboardType="numeric"
              style={styles.modalInput}
              placeholder="10"
              placeholderTextColor={colors.textMuted}
            />
            <View style={[styles.modalBtnsRow, { flexDirection: rowDirection }]}>
              <TouchableOpacity
                onPress={() => setRestockModalVisible(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveRestock}
                disabled={updatingStock}
                style={styles.modalSaveBtn}
              >
                {updatingStock ? (
                  <ActivityIndicator size="small" color="#F6F4EF" />
                ) : (
                  <Text style={styles.modalSaveText}>{t('common.save')}</Text>
                )}
              </TouchableOpacity>
            </View>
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
    gap: 10,
  },
  storeIdentityGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  storeLogoTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: isDark ? 1 : 0,
    borderColor: c.border,
  },
  storeNameText: {
    fontSize: 18,
    fontWeight: '900',
    color: c.textPrimary,
  },
  storeStatusRow: {
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  sellerModeText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSecondary,
  },
  openStatusPill: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  openDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: isDark ? '#34B387' : c.primary,
  },
  openStatusText: {
    fontSize: 11,
    fontWeight: '800',
    color: isDark ? '#34B387' : c.primary,
  },
  headerActionsGroup: {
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
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: c.accent,
    borderWidth: 1.5,
    borderColor: c.cardBg,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  heroCard: {
    backgroundColor: c.promoBg,
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: isDark ? 1 : 0,
    borderColor: c.promoBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#113932',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isDark ? 0.4 : 0.18,
        shadowRadius: 14,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  heroTopRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLabel: {
    fontSize: 12.5,
    color: 'rgba(246, 244, 239, 0.78)',
    fontWeight: '600',
    marginBottom: 4,
  },
  heroRevenueRow: {
    alignItems: 'center',
    gap: 8,
  },
  heroRevenueValue: {
    fontSize: 25,
    fontWeight: '900',
    color: '#F6F4EF',
  },
  growthPill: {
    backgroundColor: 'rgba(72, 169, 150, 0.24)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  growthPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#7CE3CE',
  },
  periodSelectPill: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(246, 244, 239, 0.14)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  periodSelectText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#F6F4EF',
  },
  sparklineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 88,
    paddingTop: 14,
    paddingHorizontal: 8,
    gap: 10,
  },
  sparkCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  peakDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: c.accent,
    borderWidth: 2,
    borderColor: '#F6F4EF',
    marginBottom: 4,
  },
  sparkBar: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: 'rgba(246, 244, 239, 0.16)',
  },
  sparkBarPeak: {
    backgroundColor: 'rgba(72, 169, 150, 0.45)',
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(246, 244, 239, 0.14)',
    marginVertical: 14,
  },
  heroBottomRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  balanceText: {
    fontSize: 13.5,
    color: 'rgba(246, 244, 239, 0.82)',
    fontWeight: '600',
    flex: 1,
  },
  balanceAmount: {
    color: '#F6F4EF',
    fontWeight: '900',
  },
  heroCtaPill: {
    backgroundColor: c.accent,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 999,
  },
  heroCtaText: {
    color: '#F6F4EF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  kpiGridRow: {
    gap: 12,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: c.border,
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
  kpiTopRow: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  kpiIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiNumber: {
    fontSize: 22,
    fontWeight: '900',
    color: c.textPrimary,
  },
  kpiLabelRow: {
    alignItems: 'center',
    gap: 6,
  },
  kpiLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  urgentTag: {
    alignItems: 'center',
    gap: 4,
  },
  urgentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: c.accent,
  },
  urgentText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: isDark ? c.accent : c.accentText,
  },
  ratingValueRow: {
    alignItems: 'center',
    gap: 6,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: c.textPrimary,
  },
  viewAllLink: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
  emptyOrdersCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  emptyOrdersText: {
    fontSize: 13,
    color: c.textSecondary,
    fontWeight: '700',
    textAlign: 'center',
  },
  orderActionCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 12,
  },
  orderCardTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  orderCodeTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: c.textPrimary,
  },
  newOrderBadge: {
    backgroundColor: c.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  newOrderBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: c.accentText,
  },
  orderItemSub: {
    fontSize: 13,
    color: c.textSecondary,
    marginBottom: 14,
  },
  orderBtnsRow: {
    gap: 10,
  },
  acceptBtn: {
    flex: 1.15,
    height: 42,
    borderRadius: 12,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: {
    color: '#F6F4EF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  detailsBtn: {
    flex: 0.9,
    height: 42,
    borderRadius: 12,
    backgroundColor: isDark ? c.inputBg : c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsBtnText: {
    color: c.textPrimary,
    fontSize: 13.5,
    fontWeight: '800',
  },
  alertsCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: c.border,
  },
  alertRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 10,
  },
  alertDivider: {
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  alertProdName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  alertStockText: {
    fontSize: 12,
    color: c.danger,
    fontWeight: '700',
    marginTop: 2,
  },
  restockPill: {
    backgroundColor: c.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  restockPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.primary,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalBox: {
    backgroundColor: c.elevatedBg,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: c.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalInput: {
    backgroundColor: isDark ? c.inputBg : c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: c.textPrimary,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalBtnsRow: {
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: c.textSecondary,
    fontWeight: '800',
  },
  modalSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: {
    color: '#F6F4EF',
    fontWeight: '800',
  },
}));
