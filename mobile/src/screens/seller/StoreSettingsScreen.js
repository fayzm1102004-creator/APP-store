import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  I18nManager,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getMyProfile,
  getMySellerProfile,
  updateMySellerProfile,
} from '../../api/usersApi';
import { getMyCoupons } from '../../api/couponsApi';
import { fetchSafeAppConfig } from '../../api/configApi';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

const ACCEPTING_ORDERS_KEY = '@egyshop_store_accepting_orders';
const WORKING_HOURS_KEY = '@egyshop_store_working_hours';

export default function StoreSettingsScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';
  const chevronName = isRTL ? 'chevron-left' : 'chevron-right';
  const currency = isRTL ? 'ج.م' : 'EGP';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [storeName, setStoreName] = useState('');
  const [dispatchCity, setDispatchCity] = useState('');
  const [dispatchAddress, setDispatchAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [acceptingOrders, setAcceptingOrders] = useState(true);
  const [workingHours, setWorkingHours] = useState('');

  // Feature flags (strictly off by default per governance)
  const [couponsEnabled, setCouponsEnabled] = useState(false);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [coupons, setCoupons] = useState([]);

  // Modals
  const [editStoreModal, setEditStoreModal] = useState(false);
  const [editCityInput, setEditCityInput] = useState('');
  const [editAddressInput, setEditAddressInput] = useState('');
  const [editPhoneInput, setEditPhoneInput] = useState('');
  const [savingStore, setSavingStore] = useState(false);

  const [editHoursModal, setEditHoursModal] = useState(false);
  const [hoursInput, setHoursInput] = useState('');
  const [previewModal, setPreviewModal] = useState(false);
  const [policyModal, setPolicyModal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [config, profileRes, sellerRes, savedAccepting, savedHours] = await Promise.all([
        fetchSafeAppConfig().catch(() => ({})),
        getMyProfile().catch(() => ({ data: null })),
        getMySellerProfile().catch(() => ({ data: null })),
        AsyncStorage.getItem(ACCEPTING_ORDERS_KEY).catch(() => null),
        AsyncStorage.getItem(WORKING_HOURS_KEY).catch(() => null),
      ]);

      const canCoupons = Boolean(config?.couponsEnabled);
      const canWallet = Boolean(config?.walletEnabled || config?.vendorPayoutsEnabled);
      setCouponsEnabled(canCoupons);
      setWalletEnabled(canWallet);

      if (profileRes?.data?.fullName) {
        setStoreName(profileRes.data.fullName);
      }
      if (sellerRes?.data) {
        setDispatchCity(sellerRes.data.dispatchCity || '');
        setDispatchAddress(sellerRes.data.dispatchAddress || '');
        setContactPhone(sellerRes.data.contactPhone || '');
      }
      if (savedAccepting !== null) {
        setAcceptingOrders(savedAccepting === 'true');
      }
      if (savedHours) {
        setWorkingHours(savedHours);
      }

      if (canCoupons) {
        const couponsRes = await getMyCoupons().catch(() => ({ data: [] }));
        if (Array.isArray(couponsRes?.data)) {
          setCoupons(couponsRes.data);
        }
      } else {
        setCoupons([]);
      }
    } catch (err) {
      console.error('StoreSettings load error', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleToggleAccepting = async (nextVal) => {
    setAcceptingOrders(nextVal);
    await AsyncStorage.setItem(ACCEPTING_ORDERS_KEY, String(nextVal)).catch(() => {});
  };

  const openEditStore = () => {
    setEditCityInput(dispatchCity);
    setEditAddressInput(dispatchAddress);
    setEditPhoneInput(contactPhone);
    setEditStoreModal(true);
  };

  const handleSaveStoreDetails = async () => {
    if (!editCityInput.trim() || !editAddressInput.trim() || !editPhoneInput.trim()) {
      Alert.alert(t('common.error'), t('common.fillAllFields'));
      return;
    }
    setSavingStore(true);
    try {
      await updateMySellerProfile({
        dispatchCity: editCityInput.trim(),
        dispatchAddress: editAddressInput.trim(),
        contactPhone: editPhoneInput.trim(),
      });
      setDispatchCity(editCityInput.trim());
      setDispatchAddress(editAddressInput.trim());
      setContactPhone(editPhoneInput.trim());
      setEditStoreModal(false);
      Alert.alert(t('common.success'), t('profile.sellerProfileSaved'));
    } catch (err) {
      Alert.alert(t('common.error'), err?.response?.data?.error || t('common.error'));
    } finally {
      setSavingStore(false);
    }
  };

  const openEditHours = () => {
    setHoursInput(workingHours || t('storeSettings.workingHoursDefault'));
    setEditHoursModal(true);
  };

  const handleSaveHours = async () => {
    const trimmed = hoursInput.trim();
    setWorkingHours(trimmed);
    await AsyncStorage.setItem(WORKING_HOURS_KEY, trimmed).catch(() => {});
    setEditHoursModal(false);
  };

  // Theme tokens
  const canvasBg = colors.screenBg;
  const cardBg = colors.cardBg;
  const elevatedBg = isDark ? colors.elevatedBg : '#FFFFFF';
  const inputBg = isDark ? colors.inputBg : '#F5F3EE';
  const primaryCtaBg = isDark ? colors.primaryCta : '#113932';
  const primaryInk = isDark ? colors.primaryLight : '#113932';
  const softPrimaryBg = isDark ? colors.primarySoft : '#DCE7E3';
  const accentColor = isDark ? '#E56B47' : '#C85A38';
  const accentSoftBg = isDark ? colors.accentSoft : '#FBECE7';
  const accentSoftInk = isDark ? '#F28C6E' : '#C85A38';

  const displayStoreName = storeName || t('seller.dashboard');
  const displayCity = dispatchCity || (isRTL ? 'القاهرة' : 'Cairo');
  const displayHours = workingHours || t('storeSettings.workingHoursDefault');

  if (loading) {
    return (
      <View style={[styles.centerState, { backgroundColor: canvasBg }]}>
        <StoreLoader />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: canvasBg }}>
      {/* Integrated Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            flexDirection: rowDirection,
            backgroundColor: canvasBg,
          },
        ]}
      >
        <View style={[styles.headerStartGroup, { flexDirection: rowDirection }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => navigation.goBack()}
            style={[
              styles.circleBtn,
              { backgroundColor: cardBg, borderColor: colors.border },
              !isDark && shadows.soft,
            ]}
          >
            <MaterialCommunityIcons
              name={isRTL ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.textPrimary}
            />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            {t('storeSettings.title')}
          </Text>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={() => setPreviewModal(true)}
          style={[
            styles.previewPillBtn,
            { flexDirection: rowDirection, backgroundColor: softPrimaryBg },
          ]}
        >
          <MaterialCommunityIcons name="eye-outline" size={16} color={primaryInk} />
          <Text style={[styles.previewPillText, { color: primaryInk }]}>
            {t('storeSettings.previewBtn')}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 16) + 28,
          gap: 14,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[primaryInk]} />
        }
      >
        {/* CARD 1: Store Identity + Accepting Orders Switch */}
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          <View style={[styles.storeTopRow, { flexDirection: rowDirection }]}>
            <View style={[styles.storeLogoBox, { backgroundColor: '#113932' }]}>
              <MaterialCommunityIcons name="storefront-outline" size={26} color="#F6F4EF" />
            </View>

            <View style={{ flex: 1 }}>
              <View style={[styles.storeNameRow, { flexDirection: rowDirection }]}>
                <Text
                  numberOfLines={1}
                  style={[styles.storeNameText, { color: colors.textPrimary }]}
                >
                  {displayStoreName}
                </Text>
                <MaterialCommunityIcons name="check-decagram" size={17} color={primaryInk} />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.storeMetaText, { color: colors.textSecondary, textAlign }]}
              >
                {t('storeSettings.verifiedStore')} • {displayCity}
              </Text>
            </View>

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              onPress={openEditStore}
              style={[styles.editPillBtn, { backgroundColor: accentSoftBg }]}
            >
              <Text style={[styles.editPillText, { color: accentSoftInk }]}>
                {t('storeSettings.editBtn')}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={[styles.toggleRow, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary, textAlign }]}>
                {t('storeSettings.acceptingOrdersTitle')}
              </Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary, textAlign }]}>
                {acceptingOrders
                  ? t('storeSettings.storeOpenSubtitle')
                  : t('storeSettings.storePausedSubtitle')}
              </Text>
            </View>

            <Switch
              value={acceptingOrders}
              onValueChange={handleToggleAccepting}
              trackColor={{
                false: isDark ? '#2E3834' : '#DCE3E0',
                true: primaryCtaBg,
              }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* SECTION 2: Discount Coupons (Strictly gated by EnableCoupons flag) */}
        {couponsEnabled && (
          <View style={{ gap: 10 }}>
            <View style={[styles.sectionHeaderRow, { flexDirection: rowDirection }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                {t('storeSettings.couponsSection')}
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('SellerCoupons')}
                style={[styles.newCouponLink, { flexDirection: rowDirection }]}
              >
                <MaterialCommunityIcons name="plus" size={16} color={accentColor} />
                <Text style={[styles.newCouponLinkText, { color: accentColor }]}>
                  {t('storeSettings.newCouponBtn')}
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: cardBg, borderColor: colors.border, padding: 0, overflow: 'hidden' },
                !isDark && shadows.soft,
              ]}
            >
              {coupons.length === 0 ? (
                <TouchableOpacity
                  onPress={() => navigation.navigate('SellerCoupons')}
                  style={styles.emptyCouponsBox}
                >
                  <MaterialCommunityIcons
                    name="ticket-percent-outline"
                    size={26}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.emptyCouponsText, { color: colors.textSecondary }]}>
                    {t('storeSettings.noCouponsYet')}
                  </Text>
                </TouchableOpacity>
              ) : (
                coupons.slice(0, 4).map((c, idx) => {
                  const isActive =
                    c.isActive !== false &&
                    (!c.expiresAt || new Date(c.expiresAt) > new Date());
                  const isPercent = c.discountType === 'Percentage';
                  const pillBg = idx % 2 === 0 ? accentSoftBg : softPrimaryBg;
                  const pillInk = idx % 2 === 0 ? accentSoftInk : primaryInk;
                  const pillBorder = idx % 2 === 0 ? accentColor : primaryInk;

                  return (
                    <TouchableOpacity
                      key={c.id || c.code || idx}
                      onPress={() => navigation.navigate('SellerCoupons')}
                      style={[
                        styles.couponRow,
                        {
                          flexDirection: rowDirection,
                          borderTopWidth: idx === 0 ? 0 : 1,
                          borderTopColor: colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.couponCodePill,
                          { backgroundColor: pillBg, borderColor: pillBorder },
                        ]}
                      >
                        <Text style={[styles.couponCodeText, { color: pillInk }]}>{c.code}</Text>
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={[styles.couponTitle, { color: colors.textPrimary, textAlign }]}
                        >
                          {isPercent
                            ? `${c.discountValue}%`
                            : `${c.discountValue} ${currency}`}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.couponSub, { color: colors.textSecondary, textAlign }]}
                        >
                          {isActive
                            ? t('storeSettings.usedCountActive', { count: c.currentUsage || 0 })
                            : t('storeSettings.usedCountInactive', { count: c.currentUsage || 0 })}
                        </Text>
                      </View>

                      <Switch
                        value={isActive}
                        disabled
                        trackColor={{
                          false: isDark ? '#2E3834' : '#DCE3E0',
                          true: primaryCtaBg,
                        }}
                        thumbColor="#FFFFFF"
                      />
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>
        )}

        {/* SECTION 3: Operations List Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: colors.border, padding: 0, overflow: 'hidden' },
            !isDark && shadows.soft,
          ]}
        >
          {/* Shipping & Pickup */}
          <TouchableOpacity
            onPress={openEditStore}
            style={[styles.menuRow, { flexDirection: rowDirection }]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: softPrimaryBg }]}>
              <MaterialCommunityIcons name="truck-outline" size={20} color={primaryInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary, textAlign }]}>
                {t('storeSettings.shippingTitle')}
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary, textAlign }]}>
                {dispatchCity
                  ? t('storeSettings.shippingSubtitle', { city: dispatchCity })
                  : t('storeSettings.shippingDefault')}
              </Text>
            </View>
            <MaterialCommunityIcons name={chevronName} size={20} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Working & Prep Hours */}
          <TouchableOpacity
            onPress={openEditHours}
            style={[
              styles.menuRow,
              {
                flexDirection: rowDirection,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              },
            ]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: softPrimaryBg }]}>
              <MaterialCommunityIcons name="clock-outline" size={20} color={primaryInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary, textAlign }]}>
                {t('storeSettings.workingHoursTitle')}
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary, textAlign }]}>
                {displayHours}
              </Text>
            </View>
            <MaterialCommunityIcons name={chevronName} size={20} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Payout Accounts (Gated by wallet/payout feature flag) */}
          {walletEnabled && (
            <TouchableOpacity
              onPress={() => navigation.navigate('SellerWallet')}
              style={[
                styles.menuRow,
                {
                  flexDirection: rowDirection,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                },
              ]}
            >
              <View style={[styles.menuIconBox, { backgroundColor: softPrimaryBg }]}>
                <MaterialCommunityIcons name="credit-card-outline" size={20} color={primaryInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.textPrimary, textAlign }]}>
                  {t('storeSettings.payoutAccountsTitle')}
                </Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary, textAlign }]}>
                  {t('storeSettings.payoutAccountsSubtitle')}
                </Text>
              </View>
              <MaterialCommunityIcons name={chevronName} size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}

          {/* Return Policy */}
          <TouchableOpacity
            onPress={() => setPolicyModal(true)}
            style={[
              styles.menuRow,
              {
                flexDirection: rowDirection,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              },
            ]}
          >
            <View style={[styles.menuIconBox, { backgroundColor: softPrimaryBg }]}>
              <MaterialCommunityIcons name="shield-check-outline" size={20} color={primaryInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: colors.textPrimary, textAlign }]}>
                {t('storeSettings.returnPolicyTitle')}
              </Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary, textAlign }]}>
                {t('storeSettings.returnPolicySubtitle')}
              </Text>
            </View>
            <MaterialCommunityIcons name={chevronName} size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Bottom Action Pill: Personal Account Settings */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={() => navigation.navigate('SellerRoot', { screen: 'Profile' })}
          style={[
            styles.bottomActionBtn,
            {
              flexDirection: rowDirection,
              backgroundColor: cardBg,
              borderColor: colors.border,
            },
            !isDark && shadows.soft,
          ]}
        >
          <MaterialCommunityIcons
            name="swap-horizontal"
            size={20}
            color={isDark ? '#48A996' : colors.textPrimary}
          />
          <Text
            style={[
              styles.bottomActionText,
              { color: isDark ? '#48A996' : colors.textPrimary },
            ]}
          >
            {t('storeSettings.switchToAccount')}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Store & Dispatch Modal */}
      <Modal
        visible={editStoreModal}
        transparent
        animationType="slide"
        onRequestClose={() => !savingStore && setEditStoreModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: elevatedBg, borderColor: colors.border },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {t('storeSettings.editStoreModalTitle')}
              </Text>
              <TouchableOpacity onPress={() => !savingStore && setEditStoreModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign }]}>
              {t('profile.dispatchCity')} *
            </Text>
            <TextInput
              value={editCityInput}
              onChangeText={setEditCityInput}
              placeholder={isRTL ? 'مثال: القاهرة' : 'e.g., Cairo'}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.inputBox,
                {
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  textAlign,
                },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign, marginTop: 12 }]}>
              {t('profile.dispatchAddress')} *
            </Text>
            <TextInput
              value={editAddressInput}
              onChangeText={setEditAddressInput}
              placeholder={t('profile.dispatchAddress')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.inputBox,
                {
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  textAlign,
                },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign, marginTop: 12 }]}>
              {t('profile.contactPhone')} *
            </Text>
            <TextInput
              value={editPhoneInput}
              onChangeText={setEditPhoneInput}
              keyboardType="phone-pad"
              placeholder="010XXXXXXXX"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.inputBox,
                {
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  textAlign,
                },
              ]}
            />

            <TouchableOpacity
              onPress={handleSaveStoreDetails}
              disabled={savingStore}
              style={[
                styles.primaryModalBtn,
                { backgroundColor: savingStore ? colors.disabledBg : primaryCtaBg },
              ]}
            >
              {savingStore ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryModalBtnText}>{t('common.save')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Working Hours Modal */}
      <Modal
        visible={editHoursModal}
        transparent
        animationType="fade"
        onRequestClose={() => setEditHoursModal(false)}
      >
        <View style={styles.centerModalBackdrop}>
          <View
            style={[
              styles.centerModalCard,
              { backgroundColor: elevatedBg, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary, textAlign, marginBottom: 12 }]}>
              {t('storeSettings.editHoursModalTitle')}
            </Text>
            <TextInput
              value={hoursInput}
              onChangeText={setHoursInput}
              placeholder={t('storeSettings.workingHoursDefault')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.inputBox,
                {
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  textAlign,
                },
              ]}
              autoFocus
            />
            <View style={[styles.twoBtnRow, { flexDirection: rowDirection }]}>
              <TouchableOpacity
                onPress={handleSaveHours}
                style={[styles.primaryModalBtn, { flex: 1, marginTop: 0, backgroundColor: primaryCtaBg }]}
              >
                <Text style={styles.primaryModalBtnText}>{t('common.save')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEditHoursModal(false)}
                style={[
                  styles.primaryModalBtn,
                  {
                    flex: 1,
                    marginTop: 0,
                    backgroundColor: inputBg,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.primaryModalBtnText, { color: colors.textPrimary }]}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Storefront Preview Modal */}
      <Modal
        visible={previewModal}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: elevatedBg, borderColor: colors.border },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {t('storeSettings.previewModalTitle')}
              </Text>
              <TouchableOpacity onPress={() => setPreviewModal(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: cardBg, borderColor: colors.border, gap: 8 },
              ]}
            >
              <View style={[styles.storeTopRow, { flexDirection: rowDirection }]}>
                <View style={[styles.storeLogoBox, { backgroundColor: '#113932' }]}>
                  <MaterialCommunityIcons name="storefront-outline" size={26} color="#F6F4EF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.storeNameText, { color: colors.textPrimary, textAlign }]}>
                    {displayStoreName}
                  </Text>
                  <Text style={[styles.storeMetaText, { color: colors.textSecondary, textAlign }]}>
                    {displayCity} • {displayHours}
                  </Text>
                </View>
              </View>
              <Text style={[styles.menuSub, { color: primaryInk, textAlign }]}>
                {acceptingOrders
                  ? t('storeSettings.storeOpenSubtitle')
                  : t('storeSettings.storePausedSubtitle')}
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* Return Policy Modal */}
      <Modal
        visible={policyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setPolicyModal(false)}
      >
        <View style={styles.centerModalBackdrop}>
          <View
            style={[
              styles.centerModalCard,
              { backgroundColor: elevatedBg, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary, textAlign, marginBottom: 8 }]}>
              {t('storeSettings.returnPolicyTitle')}
            </Text>
            <Text style={[styles.policyBody, { color: colors.textSecondary, textAlign }]}>
              {t('storeSettings.returnPolicyDetails')}
            </Text>
            <TouchableOpacity
              onPress={() => setPolicyModal(false)}
              style={[styles.primaryModalBtn, { backgroundColor: primaryCtaBg }]}
            >
              <Text style={styles.primaryModalBtnText}>{t('common.ok')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerStartGroup: {
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  previewPillBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  previewPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  storeTopRow: {
    alignItems: 'center',
    gap: 12,
  },
  storeLogoBox: {
    width: 50,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeNameRow: {
    alignItems: 'center',
    gap: 6,
  },
  storeNameText: {
    fontSize: 16,
    fontWeight: '900',
  },
  storeMetaText: {
    fontSize: 12,
    marginTop: 2,
  },
  editPillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    marginVertical: 14,
    opacity: 0.75,
  },
  toggleRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  toggleSub: {
    fontSize: 12,
    marginTop: 2,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  newCouponLink: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  newCouponLinkText: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptyCouponsBox: {
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyCouponsText: {
    fontSize: 12,
    fontWeight: '700',
  },
  couponRow: {
    padding: 14,
    alignItems: 'center',
    gap: 12,
  },
  couponCodePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  couponCodeText: {
    fontSize: 11,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  couponTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  couponSub: {
    fontSize: 11,
    marginTop: 2,
  },
  menuRow: {
    padding: 14,
    alignItems: 'center',
    gap: 12,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  menuSub: {
    fontSize: 12,
    marginTop: 2,
  },
  bottomActionBtn: {
    height: 50,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  bottomActionText: {
    fontSize: 14,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  primaryModalBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  primaryModalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  centerModalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.58)',
    paddingHorizontal: 24,
  },
  centerModalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  twoBtnRow: {
    gap: 10,
    marginTop: 14,
  },
  policyBody: {
    fontSize: 13,
    lineHeight: 20,
  },
});
