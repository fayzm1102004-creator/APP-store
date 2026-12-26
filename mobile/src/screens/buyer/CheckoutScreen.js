import React, { useState, useEffect, useMemo, useContext, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  I18nManager,
  Switch,
  KeyboardAvoidingView,
  Modal,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartContext } from '../../context/CartContext';
import { createOrder } from '../../api/ordersApi';
import { getDeliveryCities, getPickupPoints, calculateDeliveryQuote } from '../../api/deliveryApi';
import { getMyAddresses, getMyWallet } from '../../api/usersApi';
import { getAppConfig } from '../../api/configApi';
import { validateCoupon } from '../../api/couponsApi';
import { formatCurrency } from '../../utils/currency';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../../utils/egyptianPhone';
import { getImageUrl } from '../../utils/imageUrl';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

export default function CheckoutScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { removeItems } = useContext(CartContext);
  const isRTL = i18n.language?.startsWith('ar') || I18nManager.isRTL;

  const buyNowItem = route?.params?.buyNowItem;
  const initialCartItems = route?.params?.cartItems;
  const initialCouponCode = route?.params?.couponCode || '';
  const isBuyNow = Boolean(buyNowItem);

  const [checkoutItems] = useState(
    buyNowItem
      ? [
          {
            productId: buyNowItem.product.id,
            variantId: buyNowItem.selectedVariant?.id || null,
            selectedVariant: buyNowItem.selectedVariant || null,
            quantity: buyNowItem.quantity,
            product: buyNowItem.product,
          },
        ]
      : initialCartItems || []
  );

  // Delivery Method: 'Courier' (Home Delivery) or 'Pickup' (Bosta PVZ Branch)
  const [deliveryMethod, setDeliveryMethod] = useState('Courier');

  // Coupon Engine State (Feature-Gated)
  const [couponCodeInput, setCouponCodeInput] = useState(initialCouponCode);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Buyer Wallet (Store Credit) State (Feature-Gated)
  const [walletBalance, setWalletBalance] = useState(0);
  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [couponsEnabled, setCouponsEnabled] = useState(false);

  // Saved addresses & Address Modal
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [addressModalVisible, setAddressModalVisible] = useState(false);

  // Customer & Address Fields
  const [addressLabel, setAddressLabel] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [governorate, setGovernorate] = useState(isRTL ? 'القاهرة' : 'Cairo');
  const [city, setCity] = useState(isRTL ? 'مدينة نصر' : 'Nasr City');
  const [area, setArea] = useState(isRTL ? 'الحي السابع' : '7th District');
  const [streetBuilding, setStreetBuilding] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  // Pickup Branch State
  const [availableCities, setAvailableCities] = useState([]);
  const [pickupCity, setPickupCity] = useState(isRTL ? 'القاهرة' : 'Cairo');
  const [pickupPoints, setPickupPoints] = useState([]);
  const [selectedPickupPointId, setSelectedPickupPointId] = useState('');

  // Delivery Quote State
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteData, setQuoteData] = useState(null);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef(null);

  // Calculate items total & savings
  const itemsSubtotal = useMemo(() => {
    return checkoutItems.reduce((acc, it) => {
      const price =
        it?.selectedVariant?.priceOverride != null
          ? Number(it.selectedVariant.priceOverride)
          : Number(it?.product?.price) || 0;
      const qty = Number(it?.quantity) || 1;
      return acc + price * qty;
    }, 0);
  }, [checkoutItems]);

  const itemsSavings = useMemo(() => {
    return checkoutItems.reduce((acc, it) => {
      const price =
        it?.selectedVariant?.priceOverride != null
          ? Number(it.selectedVariant.priceOverride)
          : Number(it?.product?.price) || 0;
      const oldPrice = Number(it?.product?.oldPrice) || 0;
      if (oldPrice > price && price > 0) {
        return acc + (oldPrice - price) * (Number(it?.quantity) || 1);
      }
      return acc;
    }, 0);
  }, [checkoutItems]);

  const totalCount = useMemo(() => {
    return checkoutItems.reduce((acc, it) => acc + (Number(it?.quantity) || 1), 0);
  }, [checkoutItems]);

  const loadPickupPoints = useCallback(async (cityName) => {
    try {
      const res = await getPickupPoints(cityName);
      if (Array.isArray(res?.data)) {
        setPickupPoints(res.data);
        if (res.data.length > 0) {
          setSelectedPickupPointId(res.data[0].id);
        } else {
          setSelectedPickupPointId('');
        }
      }
    } catch (e) {
      console.warn('Failed to load pickup points:', e);
    }
  }, []);

  // Load addresses, delivery cities, and config/wallet on mount
  useEffect(() => {
    const initData = async () => {
      try {
        const addrRes = await getMyAddresses();
        if (Array.isArray(addrRes?.data) && addrRes.data.length > 0) {
          setSavedAddresses(addrRes.data);
          const def = addrRes.data.find((a) => a.isDefault) || addrRes.data[0];
          setSelectedAddressId(def.id);
          setAddressLabel(def.label || '');
          setRecipientName(def.recipientName || '');
          setRecipientPhone(def.recipientPhone || '');
          setGovernorate(def.governorate || (isRTL ? 'القاهرة' : 'Cairo'));
          setCity(def.city || (isRTL ? 'مدينة نصر' : 'Nasr City'));
          setArea(def.area || '');
          setStreetBuilding(def.streetBuilding || '');
        }
      } catch (e) {
        console.warn('Failed to load user addresses:', e);
      }

      try {
        const citiesRes = await getDeliveryCities();
        if (Array.isArray(citiesRes?.data) && citiesRes.data.length > 0) {
          setAvailableCities(citiesRes.data);
          const defaultCity = citiesRes.data[0].name;
          setPickupCity(defaultCity);
          loadPickupPoints(defaultCity);
        }
      } catch (e) {
        console.warn('Failed to load delivery cities:', e);
      }

      try {
        const configRes = await getAppConfig();
        if (configRes?.data) {
          setCouponsEnabled(Boolean(configRes.data.couponsEnabled));
          setWalletEnabled(Boolean(configRes.data.walletEnabled));
          if (configRes.data.walletEnabled) {
            const walletRes = await getMyWallet();
            if (walletRes?.data?.balance != null) {
              setWalletBalance(Number(walletRes.data.balance));
            }
          }
        }
      } catch (e) {
        console.warn('Failed to load config/wallet:', e);
      }
    };

    initData();
  }, [loadPickupPoints, isRTL]);

  // Fetch Delivery Quote whenever destination or items change
  const fetchQuote = useCallback(async () => {
    if (!checkoutItems || checkoutItems.length === 0) return;

    try {
      setQuoteLoading(true);
      const targetCity =
        deliveryMethod === 'Courier'
          ? governorate || city || (isRTL ? 'القاهرة' : 'Cairo')
          : pickupCity || (isRTL ? 'القاهرة' : 'Cairo');

      const payload = {
        items: checkoutItems.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || it.selectedVariant?.id || null,
          quantity: it.quantity,
        })),
        deliveryMethod,
        city: targetCity,
        destinationCity: targetCity,
        pickupPointId:
          deliveryMethod === 'Pickup' && selectedPickupPointId ? selectedPickupPointId : null,
      };

      const res = await calculateDeliveryQuote(payload);
      if (res?.data) {
        setQuoteData(res.data);
      }
    } catch (e) {
      console.warn('Failed to calculate delivery quote:', e);
    } finally {
      setQuoteLoading(false);
    }
  }, [checkoutItems, deliveryMethod, governorate, city, pickupCity, selectedPickupPointId, isRTL]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchQuote();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchQuote]);

  // Handle Coupon Validation
  const handleApplyCoupon = async () => {
    if (!couponCodeInput.trim() || validatingCoupon) return;
    try {
      setValidatingCoupon(true);
      const payload = {
        code: couponCodeInput.trim(),
        items: checkoutItems.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || it.selectedVariant?.id || null,
          quantity: it.quantity,
        })),
      };
      const res = await validateCoupon(payload);
      if (res?.data?.isValid) {
        setAppliedCoupon(res.data);
        Alert.alert(
          isRTL ? 'تم تفعيل الكوبون' : 'Coupon Applied',
          res.data.message || (isRTL ? 'تم احتساب الخصم بنجاح!' : 'Discount applied successfully!')
        );
      } else {
        Alert.alert(
          isRTL ? 'كوبون غير صالح' : 'Invalid Coupon',
          res?.data?.message ||
            (isRTL ? 'كود الكوبون غير صحيح أو منتهي الصلاحية.' : 'Coupon code is invalid or expired.')
        );
      }
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        (isRTL ? 'تعذر التحقق من الكوبون' : 'Failed to validate coupon');
      Alert.alert(isRTL ? 'خطأ بالكوبون' : 'Coupon Error', msg);
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleSelectSavedAddress = (addr) => {
    setSelectedAddressId(addr.id);
    setAddressLabel(addr.label || '');
    setRecipientName(addr.recipientName || '');
    setRecipientPhone(addr.recipientPhone || '');
    setGovernorate(addr.governorate || '');
    setCity(addr.city || '');
    setArea(addr.area || '');
    setStreetBuilding(addr.streetBuilding || '');
  };

  const handleCityChangeForPickup = (newCity) => {
    setPickupCity(newCity);
    loadPickupPoints(newCity);
  };

  // Price calculations
  const freeShippingThreshold = quoteData?.freeShippingThreshold || 1000;
  const isFreeShipping =
    quoteData?.isFreeShippingApplied === true || itemsSubtotal >= freeShippingThreshold;
  const couponDiscount =
    couponsEnabled && appliedCoupon ? Number(appliedCoupon.discountAmount) || 0 : 0;
  const rawDeliveryCost =
    Number(quoteData?.totalDeliveryCost) || (deliveryMethod === 'Pickup' ? 35 : 50);
  const deliveryCostTotal = isFreeShipping ? 0 : rawDeliveryCost;
  const subtotalAfterCoupon = Math.max(0, itemsSubtotal - couponDiscount);
  const totalBeforeWallet = subtotalAfterCoupon + deliveryCostTotal;
  const walletDeduction =
    walletEnabled && useWalletBalance ? Math.min(walletBalance, totalBeforeWallet) : 0;
  const grandTotal = Math.max(0, totalBeforeWallet - walletDeduction);
  const displayTotalDiscount = itemsSavings + couponDiscount + walletDeduction;

  const selectedSavedAddress = useMemo(
    () => savedAddresses.find((a) => a.id === selectedAddressId) || null,
    [savedAddresses, selectedAddressId]
  );

  const hasCompleteAddress = Boolean(
    recipientName.trim() &&
      isValidEgyptianPhone(recipientPhone) &&
      (deliveryMethod === 'Pickup' ||
        (governorate.trim() && city.trim() && area.trim() && streetBuilding.trim()))
  );

  const handleConfirmOrder = async () => {
    if (checkoutItems.length === 0 || submitting) return;

    if (!recipientName.trim() || !isValidEgyptianPhone(recipientPhone)) {
      setAddressModalVisible(true);
      Alert.alert(
        t('common.error'),
        !recipientName.trim()
          ? isRTL
            ? 'يرجى إدخال اسم المستلم بالكامل'
            : 'Please enter full recipient name'
          : t('common.invalidPhone')
      );
      return;
    }

    if (deliveryMethod === 'Courier') {
      if (!governorate.trim() || !city.trim() || !area.trim() || !streetBuilding.trim()) {
        setAddressModalVisible(true);
        Alert.alert(
          t('common.error'),
          isRTL
            ? 'يرجى استكمال بيانات العنوان (المحافظة، المدينة، الحي، الشارع والعمارة)'
            : 'Please complete all address fields (governorate, city, area, street & building)'
        );
        return;
      }
    } else if (!selectedPickupPointId) {
      Alert.alert(
        t('common.error'),
        isRTL
          ? 'يرجى اختيار فرع أو نقطة استلام بوسطة'
          : 'Please select a Bosta branch or pickup point'
      );
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        'ord_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
    }

    setSubmitting(true);

    const payload = {
      items: checkoutItems.map((it) => ({
        productId: it.productId,
        variantId: it.variantId || it.selectedVariant?.id || null,
        quantity: it.quantity,
      })),
      deliveryMethod,
      pickupPointId: deliveryMethod === 'Pickup' ? selectedPickupPointId : null,
      recipientName: recipientName.trim(),
      recipientPhone: normalizeEgyptianPhone(recipientPhone),
      governorate: deliveryMethod === 'Courier' ? governorate.trim() : pickupCity,
      city: deliveryMethod === 'Courier' ? city.trim() : pickupCity,
      area:
        deliveryMethod === 'Courier'
          ? area.trim()
          : isRTL
            ? 'نقطة استلام'
            : 'Pickup Point',
      streetBuilding:
        deliveryMethod === 'Courier'
          ? streetBuilding.trim()
          : isRTL
            ? 'استلام من الفرع'
            : 'Branch Pickup',
      deliveryNotes: deliveryNotes.trim() || null,
      landmark: deliveryNotes.trim() || null,
      addressId: selectedAddressId || null,
      paymentMethod: 'OnReceipt',
      idempotencyKey: idempotencyKeyRef.current,
      couponCode: couponsEnabled && appliedCoupon?.code ? appliedCoupon.code : null,
      useWalletBalance: walletEnabled ? useWalletBalance : false,
    };

    try {
      await createOrder(payload, idempotencyKeyRef.current);
      idempotencyKeyRef.current = null;

      if (!isBuyNow) {
        const orderedIds = checkoutItems.map((it) => it.productId);
        removeItems(orderedIds);
      }

      Alert.alert(
        t('checkout.orderSuccessTitle'),
        t('checkout.orderSuccessMessage'),
        [
          {
            text: t('nav.orders'),
            onPress: () => {
              navigation.navigate('BuyerRoot', {
                screen: 'MyOrders',
                params: { refreshTimestamp: Date.now() },
              });
            },
          },
        ]
      );
    } catch (err) {
      console.error('Order creation failed', err);
      const serverMsg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        t('common.error');

      if (err?.response?.status === 400 && serverMsg.includes('الدفع عند الاستلام')) {
        Alert.alert(
          isRTL ? 'تنبيه الدفع عند الاستلام' : 'Cash on Delivery Notice',
          t('checkout.codBlocked')
        );
      } else {
        Alert.alert(t('common.error'), serverMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (checkoutItems.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.screenBg}
        />
        <MaterialCommunityIcons name="cart-off" size={60} color={colors.textSecondary} />
        <Text style={styles.emptyTitle}>{t('cart.emptyTitle')}</Text>
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.emptyCancelButton}
        >
          <Text style={styles.emptyCancelText}>{t('common.cancel')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header Bar ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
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

        <Text style={styles.topHeaderTitle}>{t('checkout.title', 'إتمام الطلب')}</Text>
      </View>

      {/* ─── 1. 3-Step Progress Stepper ─── */}
      <View style={[styles.stepperBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {/* Step 1: Cart (Completed) */}
        <View style={[styles.stepItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={styles.stepDoneCircle}>
            <MaterialCommunityIcons name="check" size={11} color="#FFFFFF" />
          </View>
          <Text style={styles.stepDoneText}>{t('checkout.stepCart', 'السلة')}</Text>
        </View>

        <View style={styles.stepLineDone} />

        {/* Step 2: Payment & Delivery (Active) */}
        <View style={[styles.stepItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={styles.stepActiveDot} />
          <Text style={styles.stepActiveText}>
            {t('checkout.stepPaymentDelivery', 'الدفع والتوصيل')}
          </Text>
        </View>

        <View style={styles.stepLinePending} />

        {/* Step 3: Confirmation (Pending) */}
        <Text style={styles.stepPendingText}>{t('checkout.stepConfirm', 'التأكيد')}</Text>
      </View>

      <ScrollView
        style={styles.scrollWrapper}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ─── 2. Delivery Address Card ─── */}
        <View style={[styles.sectionHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.sectionTitle}>{t('checkout.deliveryAddress', 'عنوان التوصيل')}</Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => setAddressModalVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.changeLinkText}>{t('checkout.changeAction', 'تغيير')}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => setAddressModalVisible(true)}
          style={[styles.addressSummaryCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          <View style={styles.addressPinCircle}>
            <MaterialCommunityIcons name="map-marker-outline" size={21} color={colors.primary} />
          </View>

          <View style={[styles.addressInfoCol, isRTL ? styles.infoColRtl : styles.infoColLtr]}>
            <View style={[styles.addressLabelRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.addressTitle} numberOfLines={1}>
                {hasCompleteAddress
                  ? addressLabel || recipientName || t('profile.defaultDelivery', 'عنوان التوصيل')
                  : t('checkout.tapToAddAddress', 'أضف عنوان التوصيل وبيانات المستلم')}
              </Text>
              {selectedSavedAddress?.isDefault && (
                <View style={styles.defaultPill}>
                  <Text style={styles.defaultPillText}>{t('profile.defaultBadge', 'افتراضي')}</Text>
                </View>
              )}
            </View>

            <Text
              style={[styles.addressSubText, { textAlign: isRTL ? 'right' : 'left' }]}
              numberOfLines={2}
            >
              {hasCompleteAddress
                ? [governorate, city, area, streetBuilding].filter(Boolean).join('، ')
                : isRTL
                  ? 'اضغط هنا لاختيار عنوان محفوظ أو إدخال بيانات المستلم'
                  : 'Tap here to choose a saved address or enter recipient info'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* ─── 3. Delivery Method Twin Cards ─── */}
        <View style={[styles.deliveryTwinRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {/* Courier Home Delivery */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => setDeliveryMethod('Courier')}
            style={[
              styles.deliveryTwinCard,
              deliveryMethod === 'Courier' && styles.deliveryTwinCardActive,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <MaterialCommunityIcons
              name="truck-fast-outline"
              size={22}
              color={deliveryMethod === 'Courier' ? colors.primary : colors.textSecondary}
            />
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.deliveryTwinTitle} numberOfLines={1}>
                {t('checkout.fastDeliveryShort', 'توصيل سريع')}
              </Text>
              <Text style={styles.deliveryTwinSub} numberOfLines={1}>
                {t('checkout.etaExpress', '1–2 يوم')} •{' '}
                {isFreeShipping
                  ? t('checkout.freeLabel', 'مجاني')
                  : formatCurrency(rawDeliveryCost)}
              </Text>
            </View>
            {deliveryMethod === 'Courier' && (
              <View style={styles.twinCheckCircle}>
                <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
              </View>
            )}
          </TouchableOpacity>

          {/* Bosta Branch Pickup */}
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => setDeliveryMethod('Pickup')}
            style={[
              styles.deliveryTwinCard,
              deliveryMethod === 'Pickup' && styles.deliveryTwinCardActive,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <MaterialCommunityIcons
              name="package-variant-closed"
              size={22}
              color={deliveryMethod === 'Pickup' ? colors.primary : colors.textSecondary}
            />
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.deliveryTwinTitle} numberOfLines={1}>
                {t('checkout.standardPickupShort', 'فرع بوسطة')}
              </Text>
              <Text style={styles.deliveryTwinSub} numberOfLines={1}>
                {t('checkout.etaPickup', '2–3 أيام')}
              </Text>
            </View>
            {deliveryMethod === 'Pickup' && (
              <View style={styles.twinCheckCircle}>
                <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Bosta Branch Picker (Only when Pickup is selected) */}
        {deliveryMethod === 'Pickup' && (
          <View style={styles.pickupPickerCard}>
            <Text style={[styles.pickupLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('checkout.pickupPoint')}
            </Text>

            {availableCities.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.cityChipsRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {availableCities.map((cObj) => {
                  const isActive = pickupCity === cObj.name;
                  return (
                    <TouchableOpacity
                      key={`city-${cObj.name}`}
                      onPress={() => handleCityChangeForPickup(cObj.name)}
                      style={[styles.cityChip, isActive && styles.cityChipActive]}
                    >
                      <Text style={[styles.cityChipText, isActive && styles.cityChipTextActive]}>
                        {cObj.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {pickupPoints.map((pt) => {
              const isSelected = selectedPickupPointId === pt.id;
              return (
                <TouchableOpacity
                  key={`pt-${pt.id}`}
                  onPress={() => setSelectedPickupPointId(pt.id)}
                  style={[
                    styles.pickupBranchRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    isSelected && styles.pickupBranchRowActive,
                  ]}
                >
                  <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text style={styles.pickupBranchName}>{pt.name}</Text>
                    {pt.address ? (
                      <Text style={styles.pickupBranchAddr} numberOfLines={1}>
                        {pt.address}
                      </Text>
                    ) : null}
                  </View>
                  <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                    {isSelected && <View style={styles.radioInner} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ─── 4. Payment Method Section ─── */}
        <View style={[styles.sectionHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.sectionTitle}>
            {t('checkout.paymentMethodSection', 'طريقة الدفع')}
          </Text>
        </View>

        <View style={styles.paymentCard}>
          {/* Cash on Delivery (Primary Active Method) */}
          <View style={[styles.paymentRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <MaterialCommunityIcons name="cash-multiple" size={22} color={colors.textPrimary} />
            <View style={[styles.paymentInfoCol, isRTL ? styles.infoColRtl : styles.infoColLtr]}>
              <Text style={[styles.paymentRowTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.codShort', 'الدفع عند الاستلام')}
              </Text>
              <Text style={[styles.paymentRowSub, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.codSubShort', 'الدفع نقداً بعد معاينة الطلب')}
              </Text>
            </View>
            <View style={[styles.radioOuter, styles.radioOuterActive]}>
              <View style={styles.radioInner} />
            </View>
          </View>

          {/* Buyer Wallet Toggle (Strictly Feature-Gated by Features:EnableWallet) */}
          {walletEnabled && walletBalance > 0 && (
            <>
              <View style={styles.paymentDivider} />
              <View style={[styles.paymentRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <MaterialCommunityIcons name="wallet-outline" size={22} color={colors.primary} />
                <View style={[styles.paymentInfoCol, isRTL ? styles.infoColRtl : styles.infoColLtr]}>
                  <Text style={[styles.paymentRowTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('profile.buyerWalletTitle', 'محفظة المشتري')}
                  </Text>
                  <Text style={[styles.paymentRowSub, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('profile.availableBalanceLabel')} {formatCurrency(walletBalance)}
                  </Text>
                </View>
                <Switch
                  value={useWalletBalance}
                  onValueChange={setUseWalletBalance}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </>
          )}
        </View>

        {/* Feature-Gated Coupon Input (Only when Features:EnableCoupons is enabled) */}
        {couponsEnabled && (
          <View style={[styles.couponCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <MaterialCommunityIcons name="ticket-percent-outline" size={20} color={colors.textSecondary} />
            <TextInput
              value={couponCodeInput}
              onChangeText={setCouponCodeInput}
              placeholder={t('cart.couponPlaceholder', 'أدخل كود الخصم...')}
              placeholderTextColor={colors.textMuted}
              style={[styles.couponInput, { textAlign: isRTL ? 'right' : 'left' }]}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              onPress={handleApplyCoupon}
              disabled={validatingCoupon || !couponCodeInput.trim()}
              style={styles.couponApplyBtn}
            >
              {validatingCoupon ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.couponApplyText}>{t('cart.applyCoupon', 'تطبيق')}</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ─── 5. Order Summary Card with Item Thumbnails ─── */}
        <View style={styles.summaryCard}>
          {/* Items Count + Mini Thumbnails + Subtotal */}
          <View style={[styles.summaryTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.summaryItemsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.summaryItemsCountText}>
                {t('checkout.itemsSummaryCount', { count: totalCount })}
              </Text>
              <View style={[styles.miniThumbsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {checkoutItems.slice(0, 3).map((it, idx) => {
                  const rawImg =
                    it?.selectedVariant?.imageUrl ||
                    (Array.isArray(it?.product?.imageUrls) && it.product.imageUrls[0]) ||
                    it?.product?.imageUrl ||
                    null;
                  const uri = rawImg ? getImageUrl(rawImg) : null;
                  return (
                    <View key={`mini-${it.productId}-${idx}`} style={styles.miniThumbBox}>
                      {uri ? (
                        <Image source={{ uri }} style={styles.miniThumbImg} contentFit="contain" />
                      ) : (
                        <Ionicons name="cube-outline" size={14} color={colors.textMuted} />
                      )}
                    </View>
                  );
                })}
              </View>
            </View>

            <Text style={styles.summaryValue}>
              {formatCurrency(itemsSubtotal + itemsSavings)}
            </Text>
          </View>

          {/* Shipping */}
          <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.summaryLabel}>{t('cart.expressShippingLabel', 'الشحن السريع')}</Text>
            {quoteLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={styles.summaryShippingVal}>
                {isFreeShipping ? t('checkout.freeLabel', 'مجاني') : formatCurrency(deliveryCostTotal)}
              </Text>
            )}
          </View>

          {/* Discounts */}
          {displayTotalDiscount > 0 && (
            <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.summaryLabel}>{t('cart.offersDiscountLabel', 'خصم العروض')}</Text>
              <Text style={styles.summaryDiscountVal}>- {formatCurrency(displayTotalDiscount)}</Text>
            </View>
          )}

          <View style={styles.summaryDivider} />

          {/* Grand Total */}
          <View style={[styles.summaryTotalRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.summaryTotalLabel}>{t('cart.total', 'الإجمالي')}</Text>
            <Text style={styles.summaryTotalAmount}>{formatCurrency(grandTotal)}</Text>
          </View>
        </View>
      </ScrollView>

      {/* ─── 6. Sticky Bottom Confirm Bar ─── */}
      <View
        style={[
          styles.bottomConfirmBar,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        <View style={[styles.securityNoteRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <MaterialCommunityIcons name="shield-check" size={15} color={colors.primary} />
          <Text style={styles.securityNoteText}>
            {t('checkout.securePaymentNote', 'دفع آمن ومشفّر بالكامل')}
          </Text>
        </View>

        <View style={[styles.confirmActionRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <AnimatedPressable
            accessible={true}
            accessibilityRole="button"
            scaleTo={0.97}
            disabled={submitting}
            onPress={handleConfirmOrder}
            style={[styles.confirmPillBtn, submitting && { opacity: 0.7 }]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.confirmPillText} numberOfLines={1}>
                {`${t('checkout.confirmOrderBtn', 'تأكيد الطلب')}  •  ${formatCurrency(grandTotal)}`}
              </Text>
            )}
          </AnimatedPressable>

          <AnimatedPressable
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('checkout.confirmOrderBtn', 'تأكيد الطلب')}
            scaleTo={0.93}
            disabled={submitting}
            onPress={handleConfirmOrder}
            style={[styles.confirmCheckCircle, submitting && { opacity: 0.7 }]}
          >
            <MaterialCommunityIcons name="check" size={23} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      </View>

      {/* ─── MODAL: Delivery Address & Recipient Details ─── */}
      <Modal
        visible={addressModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddressModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.modalTitle}>{t('checkout.deliveryAddress', 'عنوان التوصيل')}</Text>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => setAddressModalVisible(false)}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Saved Addresses Quick Chips */}
              {savedAddresses.length > 0 && (
                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('checkout.selectSavedAddress')}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                  >
                    {savedAddresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id;
                      return (
                        <TouchableOpacity
                          key={`modal-addr-${addr.id}`}
                          onPress={() => handleSelectSavedAddress(addr)}
                          style={[
                            styles.savedAddrChip,
                            isSelected && styles.savedAddrChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.savedAddrChipTitle,
                              isSelected && { color: colors.primary },
                            ]}
                            numberOfLines={1}
                          >
                            {addr.label || addr.recipientName}
                          </Text>
                          <Text style={styles.savedAddrChipSub} numberOfLines={1}>
                            {addr.governorate}، {addr.city}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Map Picker Nudge */}
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => {
                  setAddressModalVisible(false);
                  navigation.navigate('LocationPicker', {
                    onConfirmLocation: (loc) => {
                      if (loc?.governorate) setGovernorate(loc.governorate);
                      if (loc?.city) setCity(loc.city);
                      if (loc?.area) setArea(loc.area);
                      if (loc?.streetBuilding) setStreetBuilding(loc.streetBuilding);
                      setAddressModalVisible(true);
                    },
                  });
                }}
                style={[styles.mapPickerBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              >
                <MaterialCommunityIcons name="crosshairs-gps" size={17} color={colors.primary} />
                <Text style={styles.mapPickerBtnText}>{t('profile.locateOnMap')}</Text>
              </TouchableOpacity>

              <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.recipientName')} *
              </Text>
              <TextInput
                style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                value={recipientName}
                onChangeText={setRecipientName}
                placeholder={isRTL ? 'الاسم بالكامل' : 'Full recipient name'}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.recipientPhone')} *
              </Text>
              <TextInput
                style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                keyboardType="phone-pad"
                value={recipientPhone}
                onChangeText={setRecipientPhone}
                placeholder="010XXXXXXXX"
                placeholderTextColor={colors.textMuted}
              />

              <View style={[styles.twoColRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('checkout.governorate')} *
                  </Text>
                  <TextInput
                    style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                    value={governorate}
                    onChangeText={(val) => {
                      setGovernorate(val);
                      setSelectedAddressId(null);
                    }}
                    placeholder={isRTL ? 'القاهرة' : 'Cairo'}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('checkout.city')} *
                  </Text>
                  <TextInput
                    style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                    value={city}
                    onChangeText={(val) => {
                      setCity(val);
                      setSelectedAddressId(null);
                    }}
                    placeholder={isRTL ? 'التجمع الخامس' : 'New Cairo'}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.area')} *
              </Text>
              <TextInput
                style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                value={area}
                onChangeText={(val) => {
                  setArea(val);
                  setSelectedAddressId(null);
                }}
                placeholder={isRTL ? 'الحي أو المنطقة' : 'District / Area'}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.streetBuilding')} *
              </Text>
              <TextInput
                style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                value={streetBuilding}
                onChangeText={(val) => {
                  setStreetBuilding(val);
                  setSelectedAddressId(null);
                }}
                placeholder={isRTL ? 'اسم الشارع، رقم العمارة والشقة' : 'Street, building, apartment'}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.modalFieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('checkout.deliveryNotes')}
              </Text>
              <TextInput
                style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
                value={deliveryNotes}
                onChangeText={setDeliveryNotes}
                placeholder={isRTL ? 'علامة مميزة أو ملاحظات للمندوب (اختياري)' : 'Landmark or notes (optional)'}
                placeholderTextColor={colors.textMuted}
              />

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => setAddressModalVisible(false)}
                style={styles.modalSaveBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.modalSaveBtnText}>{t('common.save')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  container: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.screenBg,
    padding: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: c.textPrimary,
    marginTop: 12,
    marginBottom: 16,
  },
  emptyCancelButton: {
    backgroundColor: c.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyCancelText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  topHeaderBar: {
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: c.screenBg,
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
    fontSize: 22,
    fontWeight: '900',
    color: c.textPrimary,
  },
  stepperBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 8,
  },
  stepItem: {
    alignItems: 'center',
    gap: 5,
  },
  stepDoneCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDoneText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: isDark ? c.primary : c.textPrimary,
  },
  stepLineDone: {
    flex: 1,
    height: 1.5,
    backgroundColor: c.primary,
  },
  stepActiveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: c.accent,
  },
  stepActiveText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  stepLinePending: {
    flex: 1,
    height: 1.5,
    backgroundColor: c.border,
  },
  stepPendingText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: c.textMuted,
  },
  scrollWrapper: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
  },
  changeLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
  addressSummaryCard: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 12,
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
  addressPinCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressInfoCol: {
    flex: 1,
  },
  infoColRtl: {
    marginRight: 12,
  },
  infoColLtr: {
    marginLeft: 12,
  },
  addressLabelRow: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  addressTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: c.textPrimary,
    flexShrink: 1,
  },
  defaultPill: {
    backgroundColor: c.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  defaultPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: c.primary,
  },
  addressSubText: {
    fontSize: 12.5,
    color: c.textSecondary,
    lineHeight: 18,
  },
  deliveryTwinRow: {
    gap: 10,
    marginBottom: 16,
  },
  deliveryTwinCard: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.cardBg,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: c.border,
    position: 'relative',
  },
  deliveryTwinCardActive: {
    backgroundColor: isDark ? c.primarySoft : c.cardBg,
    borderWidth: 1.5,
    borderColor: c.primary,
  },
  deliveryTwinTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  deliveryTwinSub: {
    fontSize: 11.5,
    color: c.textSecondary,
    marginTop: 2,
  },
  twinCheckCircle: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupPickerCard: {
    backgroundColor: c.cardBg,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 16,
    gap: 8,
  },
  pickupLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: c.textPrimary,
  },
  cityChipsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  cityChipActive: {
    backgroundColor: c.primary,
    borderColor: c.primary,
  },
  cityChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: c.textPrimary,
  },
  cityChipTextActive: {
    color: '#FFFFFF',
  },
  pickupBranchRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 12,
    backgroundColor: c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
  },
  pickupBranchRowActive: {
    borderColor: c.primary,
    backgroundColor: c.primarySoft,
  },
  pickupBranchName: {
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
  },
  pickupBranchAddr: {
    fontSize: 11.5,
    color: c.textSecondary,
    marginTop: 2,
  },
  paymentCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 16,
    overflow: 'hidden',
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
  paymentRow: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  paymentInfoCol: {
    flex: 1,
  },
  paymentRowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  paymentRowSub: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 2,
  },
  paymentDivider: {
    height: 1,
    backgroundColor: c.border,
    marginHorizontal: 16,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: isDark ? '#3A4540' : c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: c.primary,
    backgroundColor: c.primary,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  couponCard: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 14,
    gap: 10,
  },
  couponInput: {
    flex: 1,
    fontSize: 13.5,
    color: c.textPrimary,
    paddingVertical: 6,
  },
  couponApplyBtn: {
    backgroundColor: c.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  couponApplyText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.primary,
  },
  summaryCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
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
  summaryTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryItemsGroup: {
    alignItems: 'center',
    gap: 10,
  },
  summaryItemsCountText: {
    fontSize: 14,
    fontWeight: '800',
    color: c.textPrimary,
  },
  miniThumbsRow: {
    gap: 6,
  },
  miniThumbBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: c.softSurface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
    overflow: 'hidden',
  },
  miniThumbImg: {
    width: '100%',
    height: '100%',
  },
  summaryRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  summaryLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: c.textSecondary,
  },
  summaryValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: c.textPrimary,
  },
  summaryShippingVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: c.primary,
  },
  summaryDiscountVal: {
    fontSize: 14,
    fontWeight: '800',
    color: isDark ? c.accent : c.accentText,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: c.border,
    marginVertical: 10,
  },
  summaryTotalRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTotalLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
  },
  summaryTotalAmount: {
    fontSize: 21,
    fontWeight: '900',
    color: isDark ? c.primary : c.textPrimary,
  },
  bottomConfirmBar: {
    backgroundColor: c.elevatedBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: isDark ? 0.45 : 0.06,
        shadowRadius: 12,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  securityNoteRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 10,
  },
  securityNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSecondary,
  },
  confirmActionRow: {
    alignItems: 'center',
    gap: 10,
  },
  confirmPillBtn: {
    flex: 1,
    height: 54,
    borderRadius: 999,
    backgroundColor: c.primaryCta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  confirmPillText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  confirmCheckCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Address Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: c.cardBg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    maxHeight: '88%',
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
    fontSize: 16.5,
    fontWeight: '900',
    color: c.textPrimary,
  },
  savedAddrChip: {
    width: 145,
    backgroundColor: c.screenBg,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: c.border,
  },
  savedAddrChipActive: {
    borderColor: c.primary,
    backgroundColor: c.primarySoft,
  },
  savedAddrChipTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 2,
  },
  savedAddrChipSub: {
    fontSize: 11,
    color: c.textSecondary,
  },
  mapPickerBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.primarySoft,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 10,
  },
  mapPickerBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.primary,
  },
  modalFieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.textPrimary,
    marginTop: 8,
    marginBottom: 4,
  },
  modalInput: {
    backgroundColor: c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: c.textPrimary,
  },
  twoColRow: {
    gap: 10,
  },
  modalSaveBtn: {
    backgroundColor: c.primary,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    marginBottom: 12,
  },
  modalSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
}));
