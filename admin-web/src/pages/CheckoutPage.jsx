import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Truck,
  CheckCircle,
  Building,
  ShieldCheck,
  AlertCircle,
  Store,
  Package,
  Tag,
  Wallet,
  X,
  Banknote,
  Clock,
  Check,
  Lock,
  Plus,
  CreditCard,
  Landmark,
  Loader2,
  Download,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getMyAddresses, createMyAddress, getMyWallet } from '../api/usersApi';
import { getDeliveryCities, getPickupPoints, calculateDeliveryQuote } from '../api/deliveryApi';
import { createOrder } from '../api/ordersApi';
import { validateCoupon } from '../api/couponsApi';
import { fetchSafeAppConfig } from '../api/configApi';
import { formatCurrency } from '../utils/currency';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../utils/egyptianPhone';
import { getImageUrl, handleImageError } from '../utils/imageUrl';

export default function CheckoutPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const location = useLocation();

  const { isAuthenticated, userName } = useAuth();
  const { itemsList, removeItems } = useCart();

  // Buy Now single item override or cart items
  const buyNowItem = location.state?.buyNowItem;
  const isBuyNow = Boolean(buyNowItem);

  const checkoutItems = useMemo(() => {
    if (buyNowItem) {
      return [
        {
          productId: buyNowItem.product.id,
          variantId: buyNowItem.selectedVariant?.id || null,
          quantity: buyNowItem.quantity,
          product: buyNowItem.product,
        },
      ];
    }
    return itemsList;
  }, [buyNowItem, itemsList]);

  // Feature flags (AGENTS.md Rule 10: real-money features default OFF)
  const [couponsEnabled, setCouponsEnabled] = useState(false);

  // Delivery Method: 'Courier' (Home Delivery) or 'Pickup' (Bosta PVZ Branch)
  const [deliveryMethod, setDeliveryMethod] = useState('Courier');

  // Customer & Address state
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [recipientName, setRecipientName] = useState(userName || '');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [governorate, setGovernorate] = useState(isRTL ? 'القاهرة' : 'Cairo');
  const [city, setCity] = useState(isRTL ? 'مدينة نصر' : 'Nasr City');
  const [area, setArea] = useState(isRTL ? 'الحي السابع' : '7th District');
  const [streetBuilding, setStreetBuilding] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [saveToAddressBook, setSaveToAddressBook] = useState(false);

  // Pickup PVZ state
  const [availableCities, setAvailableCities] = useState([]);
  const [pickupCity, setPickupCity] = useState('القاهرة');
  const [pickupPoints, setPickupPoints] = useState([]);
  const [selectedPickupPointId, setSelectedPickupPointId] = useState('');

  // Delivery Quote State
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteData, setQuoteData] = useState(null);

  // Coupon Engine State
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState(null);

  // Buyer Wallet (Store Credit) State
  const [walletBalance, setWalletBalance] = useState(0);
  const [useWalletBalance, setUseWalletBalance] = useState(false);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [orderedItemsSnapshot, setOrderedItemsSnapshot] = useState([]);

  // Stable Idempotency Key Ref (F-024)
  const generateIdempotencyKey = useCallback(() => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `idemp_web_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }, []);
  const idempotencyKeyRef = useRef(generateIdempotencyKey());

  // Group items by Seller (Multi-Vendor Shipment Parcels)
  const groupedBySeller = useMemo(() => {
    const map = {};
    checkoutItems.forEach((item) => {
      const sellerId = item.product?.sellerId || 'general';
      const sellerName =
        item.product?.sellerName || (isRTL ? 'تاجر ايجي شوب' : 'EgyShop Merchant');
      const dispatchCity =
        item.product?.dispatchCity || (isRTL ? 'القاهرة' : 'Cairo');

      if (!map[sellerId]) {
        map[sellerId] = {
          sellerId,
          sellerName,
          dispatchCity,
          items: [],
        };
      }
      map[sellerId].items.push(item);
    });
    return Object.values(map);
  }, [checkoutItems, isRTL]);

  // Items Subtotal & Total Units
  const itemsSubtotal = useMemo(() => {
    return checkoutItems.reduce((acc, it) => {
      const price = Number(it?.product?.price) || 0;
      const qty = Number(it?.quantity) || 1;
      return acc + price * qty;
    }, 0);
  }, [checkoutItems]);

  const totalUnits = useMemo(() => {
    return checkoutItems.reduce((acc, it) => acc + (Number(it?.quantity) || 1), 0);
  }, [checkoutItems]);

  const handleSelectSavedAddress = useCallback((addr) => {
    setSelectedAddressId(addr.id);
    setShowNewAddressForm(false);
    setRecipientName(addr.recipientName || '');
    setRecipientPhone(addr.recipientPhone || '');
    setGovernorate(addr.governorate || '');
    setCity(addr.city || '');
    setArea(addr.area || '');
    setStreetBuilding(addr.streetBuilding || '');
  }, []);

  // Load Feature Flags, Saved Addresses, and Wallet Balance
  useEffect(() => {
    fetchSafeAppConfig().then((cfg) => {
      setCouponsEnabled(Boolean(cfg?.couponsEnabled));
      if (isAuthenticated && cfg?.walletEnabled) {
        getMyWallet()
          .then((res) => {
            const bal = Number(res?.data?.balance) || 0;
            setWalletBalance(bal);
          })
          .catch(() => setWalletBalance(0));
      } else {
        setWalletBalance(0);
      }
    });

    if (isAuthenticated) {
      getMyAddresses()
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : [];
          setSavedAddresses(list);
          const defaultAddr = list.find((a) => a.isDefault) || list[0];
          if (defaultAddr) {
            handleSelectSavedAddress(defaultAddr);
          } else {
            setShowNewAddressForm(true);
          }
        })
        .catch((err) => {
          console.warn('Failed to load saved addresses', err);
          setShowNewAddressForm(true);
        });
    } else {
      setShowNewAddressForm(true);
    }
  }, [isAuthenticated, handleSelectSavedAddress]);

  // Load Available Delivery Cities
  useEffect(() => {
    getDeliveryCities()
      .then((res) => {
        if (Array.isArray(res.data)) {
          setAvailableCities(res.data);
        }
      })
      .catch((err) => console.warn('Failed to load cities', err));
  }, []);

  // Load Pickup Points when pickupCity changes
  const loadPickupPoints = useCallback((targetCity) => {
    getPickupPoints(targetCity)
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setPickupPoints(list);
        if (list.length > 0) {
          setSelectedPickupPointId(list[0].id);
        } else {
          setSelectedPickupPointId('');
        }
      })
      .catch((err) => console.warn('Failed to load pickup points', err));
  }, []);

  useEffect(() => {
    if (deliveryMethod === 'Pickup') {
      loadPickupPoints(pickupCity);
    }
  }, [deliveryMethod, pickupCity, loadPickupPoints]);

  // Fetch Delivery Quote whenever destination or items change
  const fetchQuote = useCallback(async () => {
    if (checkoutItems.length === 0) return;

    try {
      setQuoteLoading(true);
      const targetCity =
        deliveryMethod === 'Courier'
          ? governorate || city || 'القاهرة'
          : pickupCity || 'القاهرة';

      const payload = {
        items: checkoutItems.map((it) => ({
          productId: it.productId,
          quantity: it.quantity,
        })),
        deliveryMethod,
        city: targetCity,
        destinationCity: targetCity,
        pickupPointId:
          deliveryMethod === 'Pickup' && selectedPickupPointId
            ? selectedPickupPointId
            : null,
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
  }, [
    checkoutItems,
    deliveryMethod,
    governorate,
    city,
    pickupCity,
    selectedPickupPointId,
  ]);

  useEffect(() => {
    fetchQuote();
  }, [fetchQuote]);

  // Coupon Validation Handler
  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponsEnabled || validatingCoupon || !couponCodeInput.trim()) return;

    setCouponError(null);
    setValidatingCoupon(true);

    try {
      const payload = {
        code: couponCodeInput.trim().toUpperCase(),
        items: checkoutItems.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || null,
          quantity: it.quantity,
        })),
      };

      const res = await validateCoupon(payload);
      if (res?.data?.isValid) {
        setAppliedCoupon({
          code: couponCodeInput.trim().toUpperCase(),
          discountAmount: Number(res.data.discountAmount) || 0,
          newSubtotal: Number(res.data.newSubtotal) || 0,
        });
        setCouponCodeInput('');
      } else {
        setCouponError(
          res?.data?.message ||
            (isRTL
              ? 'كود الخصم غير صالح أو لا ينطبق على هذه السلة'
              : 'Invalid coupon code')
        );
      }
    } catch (err) {
      console.error('Coupon validation error:', err);
      setCouponError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          (isRTL ? 'تعذر التحقق من كود الخصم' : 'Failed to validate coupon')
      );
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
  };

  // Financial Calculations
  const deliveryCostTotal =
    quoteData?.totalDeliveryCost !== undefined
      ? Number(quoteData.totalDeliveryCost)
      : deliveryMethod === 'Pickup'
      ? 35
      : 50;
  const couponDiscount = appliedCoupon?.discountAmount || 0;
  const subtotalAfterCoupon = Math.max(0, itemsSubtotal - couponDiscount);
  const preWalletTotal = subtotalAfterCoupon + deliveryCostTotal;

  const walletAmountUsed = useWalletBalance
    ? Math.min(walletBalance, preWalletTotal)
    : 0;

  const grandTotal = Math.max(0, preWalletTotal - walletAmountUsed);

  // Confirm and Submit Order (Cash on Delivery)
  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (checkoutItems.length === 0 || submitting) return;

    if (!recipientName.trim()) {
      setSubmitError(t('common.fillAllFields'));
      setShowNewAddressForm(true);
      return;
    }

    if (!isValidEgyptianPhone(recipientPhone)) {
      setSubmitError(t('common.invalidPhone'));
      setShowNewAddressForm(true);
      return;
    }

    if (deliveryMethod === 'Courier') {
      if (
        !governorate.trim() ||
        !city.trim() ||
        !area.trim() ||
        !streetBuilding.trim()
      ) {
        setSubmitError(
          isRTL
            ? 'يرجى استكمال بيانات العنوان (المحافظة، المدينة، الحي، والشارع/العمارة)'
            : 'Please complete full delivery address fields'
        );
        setShowNewAddressForm(true);
        return;
      }
    } else {
      if (!selectedPickupPointId) {
        setSubmitError(
          isRTL
            ? 'يرجى اختيار فرع أو نقطة استلام بوسطة'
            : 'Please select a Bosta pickup branch'
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      if (
        isAuthenticated &&
        saveToAddressBook &&
        deliveryMethod === 'Courier' &&
        !selectedAddressId
      ) {
        try {
          await createMyAddress({
            label: isRTL ? 'عنوان التوصيل' : 'Delivery Address',
            recipientName: recipientName.trim(),
            recipientPhone: normalizeEgyptianPhone(recipientPhone),
            governorate: governorate.trim(),
            city: city.trim(),
            area: area.trim(),
            streetBuilding: streetBuilding.trim(),
            isDefault: savedAddresses.length === 0,
          });
        } catch (err) {
          console.warn('Address auto-save skipped:', err);
        }
      }

      const fullStreetBuilding = deliveryNotes.trim()
        ? `${streetBuilding.trim()} (${deliveryNotes.trim()})`
        : streetBuilding.trim();

      const payload = {
        items: checkoutItems.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || null,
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
            ? 'نقطة استلام بوسطة'
            : 'Bosta Pickup Point',
        streetBuilding:
          deliveryMethod === 'Courier'
            ? fullStreetBuilding
            : isRTL
            ? 'استلام من الفرع'
            : 'Branch Pickup',
        addressLine: deliveryNotes.trim() ? deliveryNotes.trim() : null,
        landmark: deliveryNotes.trim() ? deliveryNotes.trim() : null,
        addressId: selectedAddressId || null,
        paymentMethod: 'OnReceipt',
        couponCode: couponsEnabled ? appliedCoupon?.code || null : null,
        useWalletBalance: useWalletBalance,
        idempotencyKey: idempotencyKeyRef.current,
      };

      const res = await createOrder(payload, idempotencyKeyRef.current);
      setOrderedItemsSnapshot(checkoutItems);
      setCreatedOrder(res.data);
      idempotencyKeyRef.current = generateIdempotencyKey();

      if (!isBuyNow) {
        removeItems(checkoutItems.map((it) => it.productId));
      }
    } catch (err) {
      console.error('Order creation failed', err);
      const serverMsg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        t('common.error');
      setSubmitError(serverMsg);
    } finally {
      setSubmitting(false);
    }
  };

  // Order Confirmed View
  if (createdOrder) {
    const confirmedItems =
      orderedItemsSnapshot.length > 0 ? orderedItemsSnapshot : checkoutItems;
    const confirmedCount = confirmedItems.reduce(
      (sum, it) => sum + (Number(it.quantity) || 1),
      0
    );
    const formattedAddress =
      deliveryMethod === 'Courier'
        ? [streetBuilding, area, city, governorate].filter(Boolean).join('، ')
        : isRTL
        ? `استلام من فرع بوسطة • ${pickupCity}`
        : `Bosta Branch Pickup • ${pickupCity}`;

    return (
      <div className="max-w-3xl mx-auto my-8 bg-white dark:bg-[#1A1F1D] rounded-3xl p-6 sm:p-10 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm text-center space-y-6">
        {/* Concentric Success Emblem with Terracotta Sparkles */}
        <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
          <div className="w-24 h-24 rounded-full border border-[#DCE7E3] dark:border-[#2A332F] flex items-center justify-center">
            <div className="w-18 h-18 rounded-full bg-[#DCE7E3]/70 dark:bg-[#1B2D29] flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center shadow-sm">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
            </div>
          </div>
          <Sparkles className="w-4 h-4 text-[#D95D39] dark:text-[#E56B47] absolute top-1 -end-1" />
          <span className="w-2 h-2 rounded-full bg-[#D95D39] dark:bg-[#E56B47] absolute bottom-2 start-0" />
        </div>

        {/* Title & Subtitle */}
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? 'تم تأكيد طلبك بنجاح!' : t('checkout.orderSuccessTitle')}
          </h1>
          <p className="text-sm text-[#6E7874] dark:text-[#A6B0AC] max-w-lg mx-auto leading-relaxed">
            {isRTL
              ? 'شكراً لتسوقك من ايجي شوب. أرسلنا الفاتورة وتفاصيل الشحنة إلى حسابك ويمكنك تتبعها لحظة بلحظة.'
              : 'Thank you for shopping with EgyShop. Your invoice and shipment details are ready to track.'}
          </p>
        </div>

        {/* Order Number & ETA Pill */}
        <div className="inline-flex flex-wrap items-center justify-center gap-3 px-5 py-2.5 rounded-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] text-xs">
          <span className="font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? `رقم الطلب: #EGY-${createdOrder.id}` : `Order #EGY-${createdOrder.id}`}
          </span>
          <span className="text-[#113932]/25 dark:text-[#2A332F]">|</span>
          <span className="text-[#6E7874] dark:text-[#A6B0AC] font-semibold">
            {isRTL ? 'التوصيل المتوقع عبر بوسطة (1–3 أيام)' : 'Estimated delivery via Bosta (1–3 days)'}
          </span>
        </div>

        {/* 2-Column Side-by-Side Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-start">
          {/* Card 1: Delivery & Payment Details */}
          <div className="bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl p-5 border border-[#113932]/10 dark:border-[#2A332F] flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <h3 className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'تفاصيل التوصيل والدفع' : 'Delivery & Payment Details'}
              </h3>
              <p className="text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF]">
                {recipientName} {recipientPhone ? `• ${recipientPhone}` : ''}
              </p>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] leading-relaxed">
                {formattedAddress}
              </p>
            </div>

            <div className="pt-3 border-t border-[#113932]/10 dark:border-[#2A332F] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF]">
                {t('checkout.cashOnDelivery')}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                <span>{isRTL ? 'تم التأكيد' : 'Confirmed'}</span>
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            </div>
          </div>

          {/* Card 2: Ordered Items Summary */}
          <div className="bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl p-5 border border-[#113932]/10 dark:border-[#2A332F] flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <h3 className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? `ملخص المنتجات (${confirmedCount})` : `Items Summary (${confirmedCount})`}
              </h3>

              <div className="space-y-2.5 max-h-40 overflow-y-auto pe-1">
                {confirmedItems.map((it) => {
                  const rawImg =
                    it.product?.imageUrls?.[0] || it.product?.imageUrl || null;
                  const imgSrc = rawImg ? getImageUrl(rawImg) : null;
                  const itemName = isRTL
                    ? it.product?.nameAr || it.product?.name
                    : it.product?.nameEn || it.product?.name;
                  return (
                    <div
                      key={`conf-${it.productId}-${it.variantId || 'base'}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#E7EFEA] dark:bg-[#232C29] border border-[#113932]/10 dark:border-[#2A332F] overflow-hidden shrink-0 flex items-center justify-center p-1">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={itemName}
                              className="w-full h-full object-contain dark:brightness-95"
                              onError={handleImageError}
                            />
                          ) : (
                            <Package className="w-4 h-4 text-[#6E7874]" />
                          )}
                        </div>
                        <span className="font-bold text-[#111413] dark:text-[#F6F4EF] truncate">
                          {itemName} × {it.quantity}
                        </span>
                      </div>
                      <span className="font-black text-[#111413] dark:text-[#F6F4EF] shrink-0">
                        {formatCurrency((Number(it.product?.price) || 0) * it.quantity)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#113932]/10 dark:border-[#2A332F] flex items-center justify-between">
              <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                {isRTL ? 'الإجمالي النهائي:' : 'Total Amount:'}
              </span>
              <span className="text-base font-black text-[#113932] dark:text-[#48A996]">
                {formatCurrency(createdOrder.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Pill Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/orders"
            className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-xs sm:text-sm transition-colors shadow-sm"
          >
            <Truck className="w-4 h-4" />
            <span>{isRTL ? 'تتبع الطلب الآن' : 'Track Order Now'}</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] hover:opacity-90 text-[#113932] dark:text-[#48A996] font-extrabold text-xs sm:text-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{isRTL ? 'تحميل الفاتورة PDF' : 'Download Invoice PDF'}</span>
          </button>

          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] hover:border-[#113932]/40 text-[#111413] dark:text-[#F6F4EF] font-extrabold text-xs sm:text-sm transition-colors"
          >
            <span>{isRTL ? 'متابعة التسوق' : 'Continue Shopping'}</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Header Row with Title + 3-Step Indicator */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <h1 className="text-2xl sm:text-3xl font-black text-[#111413] dark:text-[#F6F4EF] tracking-tight">
          {isRTL ? 'إتمام الطلب والدفع' : t('checkout.title')}
        </h1>

        {/* 3-Step Horizontal Stepper */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs font-extrabold flex-wrap">
          <Link
            to="/cart"
            className="flex items-center gap-2 text-[#113932] dark:text-[#48A996] hover:underline"
          >
            <span className="w-6 h-6 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
            <span>{isRTL ? '1. السلة' : '1. Cart'}</span>
          </Link>

          <span className="w-8 sm:w-12 h-[2px] bg-[#113932] dark:bg-[#48A996] rounded-full" />

          <div className="flex items-center gap-2 text-[#113932] dark:text-[#48A996]">
            <span className="w-6 h-6 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
            <span>{isRTL ? '2. التوصيل' : '2. Delivery'}</span>
          </div>

          <span className="w-8 sm:w-12 h-[2px] bg-[#113932]/30 dark:bg-[#2A332F] rounded-full" />

          <div className="flex items-center gap-2 text-[#111413] dark:text-[#F6F4EF]">
            <span className="w-6 h-6 rounded-full border-2 border-[#D95D39] dark:border-[#E56B47] flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D95D39] dark:bg-[#E56B47]" />
            </span>
            <span>{isRTL ? '3. الدفع والتأكيد' : '3. Payment & Confirm'}</span>
          </div>
        </div>
      </div>

      {submitError && (
        <div className="p-4 bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <form
        onSubmit={handleConfirmOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Main Checkout Column (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* =================================================================
              1. DELIVERY ADDRESS CARD
              ================================================================= */}
          <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? '1. عنوان التوصيل' : '1. Delivery Address'}
              </h2>
              {deliveryMethod === 'Courier' && savedAddresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNewAddressForm((prev) => !prev);
                    if (!showNewAddressForm) setSelectedAddressId(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {showNewAddressForm
                      ? isRTL
                        ? 'إخفاء النموذج'
                        : 'Hide Form'
                      : isRTL
                      ? 'عنوان جديد'
                      : 'New Address'}
                  </span>
                </button>
              )}
            </div>

            {/* Saved Addresses 2-Col Radio Grid */}
            {deliveryMethod === 'Courier' && savedAddresses.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {savedAddresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id && !showNewAddressForm;
                  return (
                    <button
                      type="button"
                      key={addr.id}
                      onClick={() => handleSelectSavedAddress(addr)}
                      className={`text-start p-4 rounded-2xl border-2 transition-all ${
                        isSelected
                          ? 'border-[#113932] dark:border-[#48A996] bg-[#F6F4EF]/70 dark:bg-[#1B2D29]'
                          : 'border-[#113932]/10 dark:border-[#2A332F] bg-white dark:bg-[#141918] hover:border-[#113932]/30 dark:hover:border-[#48A996]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#113932] dark:bg-[#48A996] text-white dark:text-[#111413]'
                                : 'border-2 border-[#6E7874]/40'
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5 stroke-[3.5]" />}
                          </span>
                          <span className="font-extrabold text-sm text-[#111413] dark:text-[#F6F4EF] truncate">
                            {addr.label || addr.recipientName}
                          </span>
                          {addr.isDefault && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                              {isRTL ? 'افتراضي' : 'Default'}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] line-clamp-2 leading-relaxed">
                        {addr.streetBuilding}, {addr.area}, {addr.city}, {addr.governorate}
                        {addr.recipientPhone ? ` • ${addr.recipientPhone}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Recipient & New Address Form (shown when adding new address or Pickup contact info) */}
            {(showNewAddressForm || savedAddresses.length === 0 || deliveryMethod === 'Pickup') && (
              <div className="pt-2 space-y-4">
                {/* Recipient Name & Egyptian Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                      {t('checkout.recipientName')} <span className="text-[#D95D39]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder={isRTL ? 'الاسم ثلاثي للمستلم' : 'Full Name of Recipient'}
                      className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                      {t('checkout.recipientPhone')} <span className="text-[#D95D39]">*</span>
                    </label>
                    <div
                      dir="ltr"
                      className="flex items-center h-11 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] overflow-hidden focus-within:border-[#113932] dark:focus-within:border-[#48A996]"
                    >
                      <span className="flex items-center gap-1.5 px-3 h-full bg-[#DCE7E3]/60 dark:bg-[#1B2D29] border-e border-[#113932]/10 dark:border-[#2A332F] text-xs font-bold text-[#113932] dark:text-[#48A996] select-none">
                        <span>🇪🇬</span>
                        <span className="font-mono">+20</span>
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        dir="ltr"
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="01012345678"
                        className="w-full h-full px-3 text-xs sm:text-sm outline-none font-mono text-left bg-transparent text-[#111413] dark:text-[#F6F4EF]"
                      />
                    </div>
                  </div>
                </div>

                {deliveryMethod === 'Courier' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                          {isRTL ? 'المحافظة' : 'Governorate'} <span className="text-[#D95D39]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={governorate}
                          onChange={(e) => {
                            setGovernorate(e.target.value);
                            setSelectedAddressId(null);
                          }}
                          placeholder={isRTL ? 'مثال: القاهرة' : 'e.g., Cairo'}
                          className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                          {isRTL ? 'المدينة / المركز' : 'City / District'} <span className="text-[#D95D39]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => {
                            setCity(e.target.value);
                            setSelectedAddressId(null);
                          }}
                          placeholder={isRTL ? 'مثال: التجمع الخامس' : 'e.g., New Cairo'}
                          className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                          {isRTL ? 'الحي / المنطقة' : 'Area / Neighborhood'} <span className="text-[#D95D39]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={area}
                          onChange={(e) => {
                            setArea(e.target.value);
                            setSelectedAddressId(null);
                          }}
                          placeholder={isRTL ? 'مثال: الحي الأول' : 'e.g., 1st District'}
                          className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                          {isRTL ? 'الشارع ورقم العمارة / الشقة' : 'Street, Building & Apt'} <span className="text-[#D95D39]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={streetBuilding}
                          onChange={(e) => {
                            setStreetBuilding(e.target.value);
                            setSelectedAddressId(null);
                          }}
                          placeholder={isRTL ? 'شارع التسعين، عمارة 12، شقة 4' : '90th St, Bldg 12, Apt 4'}
                          className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                        {isRTL ? 'ملاحظات إضافية للمندوب (اختياري)' : 'Delivery Notes / Landmark (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder={isRTL ? 'علامة مميزة أو وقت مناسب للتوصيل...' : 'Landmark or preferred delivery hours...'}
                        className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                      />
                    </div>

                    {isAuthenticated && !selectedAddressId && (
                      <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={saveToAddressBook}
                          onChange={(e) => setSaveToAddressBook(e.target.checked)}
                          className="rounded accent-[#113932] dark:accent-[#236B5C] cursor-pointer"
                        />
                        <span className="text-xs text-[#6E7874] dark:text-[#A6B0AC] font-semibold">
                          {t('checkout.saveToAddressBook')}
                        </span>
                      </label>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* =================================================================
              2. DELIVERY SPEED & METHOD (Bosta Courier vs PVZ Branch)
              ================================================================= */}
          <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-4">
            <h2 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
              {isRTL ? '2. سرعة وطريقة التوصيل' : '2. Delivery Speed & Method'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Courier Home Delivery */}
              <button
                type="button"
                onClick={() => setDeliveryMethod('Courier')}
                className={`text-start p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                  deliveryMethod === 'Courier'
                    ? 'border-[#113932] dark:border-[#48A996] bg-[#F6F4EF]/70 dark:bg-[#1B2D29]'
                    : 'border-[#113932]/10 dark:border-[#2A332F] bg-white dark:bg-[#141918] hover:border-[#113932]/30'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center mt-0.5 shrink-0 ${
                    deliveryMethod === 'Courier'
                      ? 'bg-[#113932] dark:bg-[#48A996] text-white dark:text-[#111413]'
                      : 'border-2 border-[#6E7874]/40'
                  }`}
                >
                  {deliveryMethod === 'Courier' && (
                    <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-extrabold text-sm text-[#111413] dark:text-[#F6F4EF]">
                    <span>{isRTL ? 'توصيل سريع عبر بوسطة' : t('checkout.courierHomeDelivery')}</span>
                    <Truck className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
                  </div>
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-1">
                    {isRTL
                      ? 'توصيل لباب المنزل خلال 1–3 أيام عمل'
                      : 'Doorstep delivery within 1–3 business days'}
                  </p>
                </div>
              </button>

              {/* Pickup PVZ Branch */}
              <button
                type="button"
                onClick={() => setDeliveryMethod('Pickup')}
                className={`text-start p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                  deliveryMethod === 'Pickup'
                    ? 'border-[#113932] dark:border-[#48A996] bg-[#F6F4EF]/70 dark:bg-[#1B2D29]'
                    : 'border-[#113932]/10 dark:border-[#2A332F] bg-white dark:bg-[#141918] hover:border-[#113932]/30'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center mt-0.5 shrink-0 ${
                    deliveryMethod === 'Pickup'
                      ? 'bg-[#113932] dark:bg-[#48A996] text-white dark:text-[#111413]'
                      : 'border-2 border-[#6E7874]/40'
                  }`}
                >
                  {deliveryMethod === 'Pickup' && (
                    <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-extrabold text-sm text-[#111413] dark:text-[#F6F4EF]">
                    <span>{isRTL ? 'استلام من فرع بوسطة (PVZ)' : t('checkout.pickupBranch')}</span>
                    <Building className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
                  </div>
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-1">
                    {isRTL
                      ? 'استلام ذاتي من أقرب فرع برسوم شحن مخفضة'
                      : 'Self-pickup from a nearby Bosta branch at lower fee'}
                  </p>
                </div>
              </button>
            </div>

            {/* Pickup Branch Selector */}
            {deliveryMethod === 'Pickup' && (
              <div className="pt-3 border-t border-[#113932]/10 dark:border-[#2A332F] space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                    {isRTL ? 'اختر المدينة لفروع بوسطة:' : 'Select City for Bosta Branches:'}
                  </label>
                  <select
                    value={pickupCity}
                    onChange={(e) => setPickupCity(e.target.value)}
                    className="w-full h-11 px-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] text-xs sm:text-sm font-bold outline-none focus:border-[#113932] dark:focus:border-[#48A996] bg-[#F6F4EF]/50 dark:bg-[#141918] text-[#111413] dark:text-[#F6F4EF]"
                  >
                    {availableCities.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {pickupPoints.length > 0 ? (
                  <div className="space-y-2 max-h-52 overflow-y-auto pe-1">
                    {pickupPoints.map((point) => {
                      const isSelected = selectedPickupPointId === point.id;
                      return (
                        <button
                          type="button"
                          key={point.id}
                          onClick={() => setSelectedPickupPointId(point.id)}
                          className={`w-full text-start p-3.5 rounded-2xl border text-xs transition-all ${
                            isSelected
                              ? 'border-[#113932] dark:border-[#48A996] bg-[#DCE7E3]/50 dark:bg-[#1B2D29]'
                              : 'border-[#113932]/10 dark:border-[#2A332F] bg-[#F6F4EF]/40 dark:bg-[#141918]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-[#111413] dark:text-[#F6F4EF]">
                              {point.name}
                            </span>
                            <span className="text-[11px] font-bold text-[#113932] dark:text-[#48A996]">
                              {point.city}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-1">
                            {point.address || (isRTL ? 'عنوان نقطة الاستلام' : 'Branch address')}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl text-center text-xs text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL
                      ? 'لا توجد نقاط استلام متاحة حالياً في هذه المدينة'
                      : 'No pickup branches in this city'}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* =================================================================
              3. PAYMENT METHOD CARD
              ================================================================= */}
          <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <h2 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? '3. طريقة الدفع' : '3. Payment Method'}
              </h2>
              <Lock className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
            </div>

            {/* Active Option: Cash on Delivery */}
            <div className="p-4 rounded-2xl border-2 border-[#113932] dark:border-[#48A996] bg-[#F6F4EF]/70 dark:bg-[#1B2D29] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-4 h-4 rounded-full bg-[#113932] dark:bg-[#48A996] text-white dark:text-[#111413] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                  </span>
                  <span className="font-extrabold text-sm text-[#111413] dark:text-[#F6F4EF]">
                    {t('checkout.cashOnDelivery')}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                    {isRTL ? 'مفعل ومضمون' : 'Active & Guaranteed'}
                  </span>
                </div>
                <Banknote className="w-5 h-5 text-[#113932] dark:text-[#48A996]" />
              </div>

              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] leading-relaxed">
                {isRTL
                  ? 'عاين طلبك أمام مندوب بوسطة وتأكد من سلامة المنتجات، ثم ادفع نقداً عند الاستلام بكل أمان.'
                  : 'Inspect your order in front of the Bosta courier, then pay cash safely upon delivery.'}
              </p>
            </div>

            {/* Upcoming Option: Bank Card (Disabled until payment gateway sign-off) */}
            <div className="p-3.5 rounded-2xl border border-[#113932]/10 dark:border-[#2A332F] bg-[#F6F4EF]/30 dark:bg-[#141918]/70 flex items-center justify-between gap-3 opacity-65">
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-full border-2 border-[#6E7874]/40 shrink-0" />
                <CreditCard className="w-4 h-4 text-[#6E7874]" />
                <span className="font-bold text-xs sm:text-sm text-[#5C6662] dark:text-[#A6B0AC]">
                  {isRTL ? 'بطاقة بنكية (Visa / Mastercard)' : 'Credit / Debit Card (Visa / Mastercard)'}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F6F4EF] dark:bg-[#202724] text-[#6E7874] border border-[#113932]/10 dark:border-[#2A332F]">
                {isRTL ? 'قريباً' : 'Coming Soon'}
              </span>
            </div>

            {/* Upcoming Option: InstaPay (Disabled until payment gateway sign-off) */}
            <div className="p-3.5 rounded-2xl border border-[#113932]/10 dark:border-[#2A332F] bg-[#F6F4EF]/30 dark:bg-[#141918]/70 flex items-center justify-between gap-3 opacity-65">
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-full border-2 border-[#6E7874]/40 shrink-0" />
                <Landmark className="w-4 h-4 text-[#6E7874]" />
                <span className="font-bold text-xs sm:text-sm text-[#5C6662] dark:text-[#A6B0AC]">
                  {isRTL ? 'إنستاباي • تحويل فوري (InstaPay)' : 'InstaPay • Instant Transfer'}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F6F4EF] dark:bg-[#202724] text-[#6E7874] border border-[#113932]/10 dark:border-[#2A332F]">
                {isRTL ? 'قريباً' : 'Coming Soon'}
              </span>
            </div>
          </section>

          {/* Multi-Vendor Shipments Breakdown (shown when items come from sellers) */}
          {groupedBySeller.length > 1 && (
            <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
                <h3 className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                  {t('checkout.parcelsBreakdown')} ({groupedBySeller.length})
                </h3>
              </div>

              <div className="space-y-2.5">
                {groupedBySeller.map((group) => (
                  <div
                    key={`checkout-vendor-${group.sellerId}`}
                    className="bg-[#F6F4EF] dark:bg-[#141918] p-3.5 rounded-2xl border border-[#113932]/10 dark:border-[#2A332F] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-[#111413] dark:text-[#F6F4EF] flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996]" />
                      <span>{t('checkout.sellerParcel', { seller: group.sellerName })}</span>
                    </span>
                    <span className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
                      {t('checkout.fromCity', { city: group.dispatchCity })} • {group.items.length}{' '}
                      {isRTL ? 'منتج' : 'item(s)'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* ===================================================================
            STICKY ORDER SUMMARY SIDEBAR (4 cols)
            =================================================================== */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-white dark:bg-[#202724] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] shadow-sm p-5 sm:p-6 space-y-5">
            {/* Summary Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#113932]/10 dark:border-[#2A332F]">
              <h3 className="font-black text-lg text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'ملخص الطلب' : t('cart.orderSummary')}
              </h3>
              <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                {isRTL ? `${totalUnits} منتج` : `${totalUnits} items`}
              </span>
            </div>

            {/* Compact Product Thumbnails List */}
            <div className="space-y-3 max-h-64 overflow-y-auto pe-1">
              {checkoutItems.map((it) => {
                const rawImg =
                  it.product?.imageUrls?.[0] || it.product?.imageUrl || null;
                const imgSrc = rawImg ? getImageUrl(rawImg) : null;
                const itemName = isRTL
                  ? it.product?.nameAr || it.product?.name
                  : it.product?.nameEn || it.product?.name;
                return (
                  <div
                    key={`sum-${it.productId}-${it.variantId || 'base'}`}
                    className="flex items-center gap-3"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-[#E7EFEA] dark:bg-[#232C29] border border-[#113932]/10 dark:border-[#2A332F] overflow-hidden shrink-0 flex items-center justify-center p-1.5">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={itemName}
                          className="w-full h-full object-contain dark:brightness-95"
                          onError={handleImageError}
                        />
                      ) : (
                        <Package className="w-5 h-5 text-[#6E7874]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-xs text-[#111413] dark:text-[#F6F4EF] line-clamp-1">
                        {itemName}
                      </p>
                      <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5 font-semibold">
                        {formatCurrency(Number(it.product?.price) || 0)} × {it.quantity}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Promo Coupon Input (strictly gated by couponsEnabled feature flag) */}
            {couponsEnabled && (
              <div className="pt-2 border-t border-[#113932]/10 dark:border-[#2A332F]">
                {appliedCoupon ? (
                  <div className="p-3 bg-[#DCE7E3] dark:bg-[#1B2D29] rounded-2xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-[#113932] dark:text-[#48A996] font-extrabold">
                      <Tag className="w-4 h-4" />
                      <span>
                        {isRTL
                          ? `كوبون ${appliedCoupon.code} مفعل ✓`
                          : `Coupon ${appliedCoupon.code} ✓`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-[#D95D39] dark:text-[#E56B47]">
                        -{formatCurrency(appliedCoupon.discountAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="p-1 rounded-full hover:bg-black/10 text-[#113932] dark:text-[#48A996]"
                        aria-label="Remove coupon"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={couponCodeInput}
                        onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                        placeholder={isRTL ? 'كود الخصم...' : 'Promo code...'}
                        className="flex-1 h-10 px-3.5 rounded-full border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/50 dark:bg-[#141918] text-xs font-mono uppercase text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                      />
                      <button
                        type="button"
                        disabled={validatingCoupon || !couponCodeInput.trim()}
                        onClick={handleApplyCoupon}
                        className="h-10 px-4 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] hover:bg-[#113932] hover:text-white dark:hover:bg-[#236B5C] dark:hover:text-[#F6F4EF] font-extrabold text-xs transition-colors disabled:opacity-40"
                      >
                        {validatingCoupon ? '...' : isRTL ? 'تطبيق' : 'Apply'}
                      </button>
                    </div>
                    {couponError && (
                      <p className="text-[11px] text-[#D95D39] dark:text-[#F28C6E] font-semibold">
                        {couponError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Buyer Wallet Balance Option (strictly gated by walletEnabled) */}
            {isAuthenticated && walletBalance > 0 && (
              <div className="p-3.5 bg-[#DCE7E3]/60 dark:bg-[#1B2D29] border border-[#113932]/15 dark:border-[#2A332F] rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#113932] dark:text-[#48A996]">
                    <Wallet className="w-4 h-4" />
                    <span>{isRTL ? 'رصيد المحفظة المتاح:' : 'Wallet Credit:'}</span>
                  </div>
                  <span className="font-black text-[#111413] dark:text-[#F6F4EF]">
                    {formatCurrency(walletBalance)}
                  </span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useWalletBalance}
                    onChange={(e) => setUseWalletBalance(e.target.checked)}
                    className="rounded accent-[#113932] dark:accent-[#236B5C]"
                  />
                  <span className="text-xs text-[#111413] dark:text-[#F6F4EF] font-semibold">
                    {isRTL ? 'استخدام رصيد المحفظة' : 'Apply wallet credit'}
                  </span>
                </label>
              </div>
            )}

            {/* Financial Totals Breakdown */}
            <div className="space-y-2.5 pt-2 border-t border-[#113932]/10 dark:border-[#2A332F] text-xs">
              <div className="flex justify-between text-[#6E7874] dark:text-[#A6B0AC]">
                <span>{isRTL ? 'المجموع الفرعي:' : t('checkout.itemsTotal')}</span>
                <span className="font-bold text-[#111413] dark:text-[#F6F4EF]">
                  {formatCurrency(itemsSubtotal)}
                </span>
              </div>

              <div className="flex justify-between text-[#6E7874] dark:text-[#A6B0AC]">
                <span>{isRTL ? 'الشحن عبر بوسطة:' : t('checkout.deliveryTotal')}</span>
                <span className="font-bold text-[#113932] dark:text-[#48A996]">
                  {quoteLoading
                    ? '...'
                    : deliveryCostTotal === 0
                    ? isRTL
                      ? 'مجاني'
                      : 'Free'
                    : formatCurrency(deliveryCostTotal)}
                </span>
              </div>

              {appliedCoupon && (
                <div className="flex justify-between text-[#D95D39] dark:text-[#E56B47] font-bold">
                  <span>{isRTL ? 'الخصم:' : 'Discount:'}</span>
                  <span>-{formatCurrency(couponDiscount)}</span>
                </div>
              )}

              {useWalletBalance && walletAmountUsed > 0 && (
                <div className="flex justify-between text-[#113932] dark:text-[#48A996] font-bold">
                  <span>{isRTL ? 'خصم المحفظة:' : 'Wallet Credit:'}</span>
                  <span>-{formatCurrency(walletAmountUsed)}</span>
                </div>
              )}

              {/* ETA Summary */}
              {quoteData?.parcels && quoteData.parcels.length > 0 && (
                <div className="bg-[#F6F4EF] dark:bg-[#141918] p-3 rounded-2xl border border-[#113932]/10 dark:border-[#2A332F] text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#111413] dark:text-[#F6F4EF]">
                    <Clock className="w-3.5 h-3.5 text-[#D95D39] dark:text-[#E56B47]" />
                    <span>{isRTL ? 'الوصول المتوقع:' : 'Estimated Arrival:'}</span>
                  </div>
                  {quoteData.parcels.map((p, idx) => (
                    <div
                      key={`parcel-eta-${idx}`}
                      className="flex justify-between text-[#6E7874] dark:text-[#A6B0AC]"
                    >
                      <span className="truncate">
                        {p.sellerName || (isRTL ? `شحنة ${idx + 1}` : `Shipment ${idx + 1}`)}
                      </span>
                      <span className="font-bold text-[#113932] dark:text-[#48A996] shrink-0">
                        {p.etaMinDays}-{p.etaMaxDays} {isRTL ? 'أيام' : 'days'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Grand Total */}
              <div className="border-t border-[#113932]/10 dark:border-[#2A332F] pt-3.5 flex justify-between items-baseline">
                <span className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                  {isRTL ? 'الإجمالي النهائي:' : 'Grand Total:'}
                </span>
                <span className="font-black text-2xl text-[#113932] dark:text-[#48A996]">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
            </div>

            {/* Confirm Order Pill CTA */}
            <button
              type="submit"
              disabled={submitting || checkoutItems.length === 0}
              className="w-full py-3.5 px-5 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-black text-sm shadow-sm flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('checkout.placingOrder')}</span>
                </>
              ) : (
                <>
                  <span>
                    {isRTL
                      ? `تأكيد وإتمام الطلب • ${formatCurrency(grandTotal)}`
                      : `Confirm Order • ${formatCurrency(grandTotal)}`}
                  </span>
                  <span className="w-6 h-6 rounded-full bg-[#D95D39] dark:bg-[#E56B47] text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                </>
              )}
            </button>

            {/* Security Trust Footer */}
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#6E7874] dark:text-[#A6B0AC]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996] shrink-0" />
              <span>
                {isRTL
                  ? 'معاملة مشفّرة وآمنة • استرجاع مجاني 14 يوم'
                  : 'Encrypted & secure • 14-day free returns'}
              </span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
