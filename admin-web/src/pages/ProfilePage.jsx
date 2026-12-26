import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  User,
  MapPin,
  Shield,
  Trash2,
  Key,
  CheckCircle,
  AlertTriangle,
  Wallet,
  Coins,
  ArrowDownLeft,
  ArrowUpRight,
  Compass,
  Link2,
  HelpCircle,
  Headphones,
  Truck,
  RotateCcw,
  Banknote,
  X,
  ClipboardList,
  Heart,
  CreditCard,
  Settings,
  Package,
  Ticket,
  Plus,
  Edit3,
  Lock,
  Bell,
  Moon,
  ChevronLeft,
  ChevronRight,
  Check,
  Download,
  LogOut,
  Globe,
  Landmark,
  Camera,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import { useTheme } from '../context/ThemeContext';
import {
  getMyProfile,
  updateMyProfile,
  changePassword,
  getMyAddresses,
  createMyAddress,
  updateMyAddress,
  deleteMyAddress,
  getMyBuyerStats,
  getBuyerDashboard,
  getSellerDashboard,
  getMySellerProfile,
  updateMySellerProfile,
  getMyWallet,
  exportMyData,
  deleteMyAccount,
} from '../api/usersApi';
import client from '../api/client';
import { linkGoogle } from '../api/authApi';
import { fetchSafeAppConfig } from '../api/configApi';
import MapAddressPicker from '../components/MapAddressPicker';
import { isValidEgyptianPhone, normalizeEgyptianPhone } from '../utils/egyptianPhone';
import { formatCurrency } from '../utils/currency';

import {
  ProfileHeaderCard,
  AccountStatistics,
  OrderTrackingCard,
  AddressBookCard,
  SellerDispatchCard,
  AccountSettingsSection,
} from '../components/profile';

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { userName, userEmail, userRole, logout } = useAuth();
  const { wishlistCount } = useWishlist();
  const { isDark, toggleTheme } = useTheme();
  const isBuyer = userRole === 'Buyer';
  const isSeller = userRole === 'Seller';
  const [notifPrefEnabled, setNotifPrefEnabled] = useState(true);

  const settingsRef = useRef(null);

  // Profile Data State
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState(userName || '');
  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);

  // Password State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState(null);

  // Addresses State
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [addrLabel, setAddrLabel] = useState(isRTL ? 'المنزل' : 'Home');
  const [addrRecipient, setAddrRecipient] = useState(userName || '');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrGov, setAddrGov] = useState(isRTL ? 'القاهرة' : 'Cairo');
  const [addrCity, setAddrCity] = useState(isRTL ? 'مدينة نصر' : 'Nasr City');
  const [addrArea, setAddrArea] = useState(isRTL ? 'الحي السابع' : '7th District');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrBuildingNumber, setAddrBuildingNumber] = useState('');
  const [addrFloor, setAddrFloor] = useState('');
  const [addrApartment, setAddrApartment] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrLat, setAddrLat] = useState(30.0444);
  const [addrLng, setAddrLng] = useState(31.2357);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addrSaving, setAddrSaving] = useState(false);
  const [addrError, setAddrError] = useState(null);

  // Google SSO Linking
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [linkGoogleToken, setLinkGoogleToken] = useState('');
  const [linkGoogleLoading, setLinkGoogleLoading] = useState(false);
  const [linkGoogleMsg, setLinkGoogleMsg] = useState(null);

  // Dashboards & Statistics State
  const [buyerDashboard, setBuyerDashboard] = useState(null);
  const [sellerDashboard, setSellerDashboard] = useState(null);
  const [sellerProfile, setSellerProfile] = useState(null);
  const [sellerOrdersSummary, setSellerOrdersSummary] = useState(null);
  const [sellerProductsCount, setSellerProductsCount] = useState(0);
  const [walletData, setWalletData] = useState(null);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);

  // Seller Dispatch Settings Modal State
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showDispatchMapPicker, setShowDispatchMapPicker] = useState(false);
  const [dispatchCity, setDispatchCity] = useState(isRTL ? 'القاهرة' : 'Cairo');
  const [dispatchAddress, setDispatchAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [dispatchSaving, setDispatchSaving] = useState(false);
  const [dispatchMsg, setDispatchMsg] = useState(null);
  const [showPersonalAddresses, setShowPersonalAddresses] = useState(false);

  // Help Center FAQ Modal State
  const [showHelpModal, setShowHelpModal] = useState(false);

  // PDPL 151/2020 State
  const [exportingData, setExportingData] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteAuthMethod, setDeleteAuthMethod] = useState('password'); // 'password' | 'google'
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteGoogleToken, setDeleteGoogleToken] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // Initial Data Loading
  const loadProfile = async () => {
    try {
      const res = await getMyProfile();
      if (res?.data) {
        setProfile(res.data);
        setName(res.data.name || '');
      }
    } catch (e) {
      console.warn('Failed to load profile', e);
    }
  };

  const loadAddresses = async () => {
    try {
      setAddressesLoading(true);
      const res = await getMyAddresses();
      setAddresses(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.warn('Failed to load addresses', e);
    } finally {
      setAddressesLoading(false);
    }
  };

  const loadBuyerData = async () => {
    try {
      const [dashRes, walletRes] = await Promise.allSettled([
        getBuyerDashboard(),
        getMyWallet(),
      ]);
      if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
        setBuyerDashboard(dashRes.value.data);
      }
      if (walletRes.status === 'fulfilled' && walletRes.value?.data) {
        setWalletData(walletRes.value.data);
      }
    } catch (e) {
      console.warn('Failed to load buyer data', e);
    }
  };

  const loadSellerData = async () => {
    try {
      const [dashRes, productsRes, profileRes, ordersRes] = await Promise.allSettled([
        getSellerDashboard(),
        client.get('/products/my-products'),
        getMySellerProfile(),
        client.get('/orders/seller'),
      ]);
      if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
        setSellerDashboard(dashRes.value.data);
      }
      if (productsRes.status === 'fulfilled' && Array.isArray(productsRes.value?.data)) {
        setSellerProductsCount(productsRes.value.data.length);
      }
      if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
        setSellerProfile(profileRes.value.data);
        setDispatchCity(profileRes.value.data.dispatchCity || (isRTL ? 'القاهرة' : 'Cairo'));
        setDispatchAddress(profileRes.value.data.dispatchAddress || '');
        setContactPhone(profileRes.value.data.contactPhone || '');
      }
      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value?.data)) {
        const orders = ordersRes.value.data;
        const summary = {
          processingCount: orders.filter((o) => o.status === 'Processing').length,
          inTransitCount: orders.filter((o) => o.status === 'InTransit').length,
          readyForPickupCount: orders.filter((o) => o.status === 'ReadyForPickup').length,
          deliveredCount: orders.filter((o) => o.status === 'Delivered').length,
          returnedCount: orders.filter((o) => o.status === 'Returned').length,
        };
        setSellerOrdersSummary(summary);
      }
    } catch (e) {
      console.warn('Failed to load seller data', e);
    }
  };

  useEffect(() => {
    loadProfile();
    loadAddresses();

    if (isBuyer) {
      loadBuyerData();
    } else if (isSeller) {
      loadSellerData();
    }

    fetchSafeAppConfig().then((cfg) => {
      setGoogleEnabled(Boolean(cfg?.googleEnabled));
      setWalletEnabled(Boolean(cfg?.walletEnabled));
    });
  }, [isBuyer, isSeller]);

  // Update Profile Name
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      await updateMyProfile({ name: name.trim() });
      setProfileMsg({ type: 'success', text: isRTL ? 'تم حفظ التعديلات بنجاح' : 'Profile updated successfully' });
      await loadProfile();
      setTimeout(() => setShowEditNameModal(false), 900);
    } catch (err) {
      setProfileMsg({ type: 'error', text: isRTL ? 'فشل حفظ التعديلات' : 'Failed to update profile' });
    } finally {
      setProfileSaving(false);
    }
  };

  // Update Seller Dispatch Settings
  const handleSaveDispatch = async (e) => {
    e.preventDefault();
    if (!dispatchCity.trim()) {
      setDispatchMsg({ type: 'error', text: isRTL ? 'يرجى تحديد محافظة الشحن' : 'Please select dispatch city' });
      return;
    }
    if (contactPhone && !isValidEgyptianPhone(contactPhone)) {
      setDispatchMsg({ type: 'error', text: isRTL ? 'يرجى إدخال رقم موبايل مصري صحيح (010, 011, 012, 015)' : 'Please enter valid Egyptian phone' });
      return;
    }
    try {
      setDispatchSaving(true);
      setDispatchMsg(null);
      await updateMySellerProfile({
        dispatchCity: dispatchCity.trim(),
        dispatchAddress: dispatchAddress.trim() || null,
        contactPhone: contactPhone ? normalizeEgyptianPhone(contactPhone) : null,
      });
      setDispatchMsg({ type: 'success', text: isRTL ? 'تم حفظ بيانات المخزن والشحن بنجاح' : 'Dispatch settings saved successfully' });
      await loadSellerData();
      setTimeout(() => setShowDispatchModal(false), 900);
    } catch (err) {
      setDispatchMsg({ type: 'error', text: isRTL ? 'فشل حفظ بيانات الشحن' : 'Failed to save dispatch settings' });
    } finally {
      setDispatchSaving(false);
    }
  };

  // Change Password
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword !== confirmPassword) {
      setPasswordMsg({
        type: 'error',
        text: isRTL ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match',
      });
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setPasswordMsg({ type: 'success', text: t('profile.passwordChanged', 'تم تغيير كلمة المرور بنجاح') });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setShowPasswordModal(false), 1200);
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  // Link Google Account
  const handleLinkGoogleAccount = async (e) => {
    e.preventDefault();
    if (!linkGoogleToken.trim()) {
      setLinkGoogleMsg({
        type: 'error',
        text: isRTL ? 'يرجى إدخال رمز تعريف Google ID Token' : 'Please provide a valid Google ID token',
      });
      return;
    }
    setLinkGoogleLoading(true);
    setLinkGoogleMsg(null);
    try {
      await linkGoogle({ idToken: linkGoogleToken.trim() });
      setLinkGoogleMsg({
        type: 'success',
        text: isRTL ? 'تم ربط حسابك بحساب Google بنجاح!' : 'Google account linked successfully!',
      });
      setLinkGoogleToken('');
      setTimeout(() => setShowGoogleModal(false), 1200);
    } catch (err) {
      setLinkGoogleMsg({
        type: 'error',
        text:
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          (isRTL ? 'فشل ربط حساب Google. قد يكون الحساب مرتبطاً بمستخدم آخر.' : 'Failed to link Google account. It may already be linked to another user.'),
      });
    } finally {
      setLinkGoogleLoading(false);
    }
  };

  // Open Add Address Modal
  const handleOpenAddAddress = () => {
    setEditingAddress(null);
    setAddrLabel(isRTL ? 'المنزل' : 'Home');
    setAddrRecipient(profile?.name || userName || '');
    setAddrPhone('');
    setAddrGov(isRTL ? 'القاهرة' : 'Cairo');
    setAddrCity(isRTL ? 'مدينة نصر' : 'Nasr City');
    setAddrArea(isRTL ? 'الحي السابع' : '7th District');
    setAddrStreet('');
    setAddrBuildingNumber('');
    setAddrFloor('');
    setAddrApartment('');
    setAddrLandmark('');
    setAddrLat(30.0444);
    setAddrLng(31.2357);
    setAddrIsDefault(addresses.length === 0);
    setAddrError(null);
    setShowMapPicker(false);
    setShowAddressModal(true);
  };

  // Open Edit Address Modal
  const handleOpenEditAddress = (addr) => {
    setEditingAddress(addr);
    setAddrLabel(addr.label || (isRTL ? 'المنزل' : 'Home'));
    setAddrRecipient(addr.recipientName || userName || '');
    setAddrPhone(addr.recipientPhone || '');
    setAddrGov(addr.governorate || (isRTL ? 'القاهرة' : 'Cairo'));
    setAddrCity(addr.city || (isRTL ? 'مدينة نصر' : 'Nasr City'));
    setAddrArea(addr.area || (isRTL ? 'الحي السابع' : '7th District'));
    setAddrStreet(addr.streetBuilding || '');
    setAddrBuildingNumber(addr.buildingNumber || '');
    setAddrFloor(addr.floor || '');
    setAddrApartment(addr.apartment || '');
    setAddrLandmark(addr.landmark || '');
    setAddrLat(Number(addr.latitude) || 30.0444);
    setAddrLng(Number(addr.longitude) || 31.2357);
    setAddrIsDefault(Boolean(addr.isDefault));
    setAddrError(null);
    setShowMapPicker(false);
    setShowAddressModal(true);
  };

  // Save Address
  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setAddrError(null);

    if (!isValidEgyptianPhone(addrPhone)) {
      setAddrError(t('common.invalidPhone'));
      return;
    }

    setAddrSaving(true);
    try {
      const payload = {
        label: addrLabel.trim(),
        recipientName: addrRecipient.trim(),
        recipientPhone: normalizeEgyptianPhone(addrPhone),
        governorate: addrGov.trim(),
        city: addrCity.trim(),
        area: addrArea.trim(),
        streetBuilding: addrStreet.trim(),
        buildingNumber: addrBuildingNumber.trim(),
        floor: addrFloor.trim() || null,
        apartment: addrApartment.trim() || null,
        landmark: addrLandmark.trim() || null,
        latitude: addrLat,
        longitude: addrLng,
        formattedAddress: `${addrGov}، ${addrCity}، ${addrArea}، ${addrStreet}`.trim(),
        isDefault: addrIsDefault,
      };

      if (editingAddress) {
        await updateMyAddress(editingAddress.id, payload);
      } else {
        await createMyAddress(payload);
      }

      setShowAddressModal(false);
      setEditingAddress(null);
      await loadAddresses();
    } catch (err) {
      setAddrError(err?.response?.data?.error || err?.response?.data?.message || t('common.error'));
    } finally {
      setAddrSaving(false);
    }
  };

  // Delete Address
  const handleDeleteAddress = async (id) => {
    if (!window.confirm(t('profile.deleteAddressConfirm', 'هل تريد بالتأكيد حذف هذا العنوان؟'))) return;
    try {
      await deleteMyAddress(id);
      await loadAddresses();
    } catch (e) {
      alert(t('common.error'));
    }
  };

  // Set Default Address
  const handleSetDefaultAddress = async (addr) => {
    try {
      await updateMyAddress(addr.id, { ...addr, isDefault: true });
      await loadAddresses();
    } catch (e) {
      alert(t('common.error'));
    }
  };

  // PDPL Data Export
  const handleExportData = async () => {
    setExportingData(true);
    try {
      const res = await exportMyData();
      if (res?.data) {
        const jsonStr = `data:text/json;charset=utf-8,${encodeURIComponent(
          JSON.stringify(res.data, null, 2)
        )}`;
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute('href', jsonStr);
        downloadAnchor.setAttribute('download', `marketplace-personal-data-${profile?.id || 'export'}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
      }
    } catch (e) {
      alert(isRTL ? 'تعذر تصدير البيانات الشخصية' : 'Failed to export personal data');
    } finally {
      setExportingData(false);
    }
  };

  // Delete Account
  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError(null);
    setDeleteLoading(true);

    try {
      if (deleteAuthMethod === 'password') {
        if (!deletePassword) {
          setDeleteError(isRTL ? 'يرجى إدخال كلمة المرور الحالية' : 'Please enter current password');
          setDeleteLoading(false);
          return;
        }
        await deleteMyAccount(deletePassword, null);
      } else {
        if (!deleteGoogleToken) {
          setDeleteError(isRTL ? 'يرجى إدخال رمز تعريف Google' : 'Please enter Google ID token');
          setDeleteLoading(false);
          return;
        }
        await deleteMyAccount(null, deleteGoogleToken);
      }

      alert(isRTL ? 'تم حذف وتجهيل حسابك بالكامل وفقاً للقانون 151/2020.' : 'Your account has been deleted in compliance with PDPL 151/2020.');
      logout();
      window.location.href = '/';
    } catch (err) {
      console.error('Delete account failed', err);
      if (err?.response?.status === 409) {
        setDeleteError(
          isRTL
            ? 'لا يمكن حذف الحساب الآن لوجود شحنات نشطة قيد التوصيل. يرجى الانتظار حتى اكتمال تسليمها أو إرجاعها.'
            : 'Cannot delete account with active in-progress shipments. Please wait until deliveries are completed.'
        );
      } else {
        setDeleteError(
          err?.response?.data?.error ||
          (isRTL ? 'فشل تأكيد الهوية أو تعذر إتمام الحذف' : 'Verification failed or deletion failed.')
        );
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  // Open WhatsApp Support
  const handleOpenSupportWhatsApp = () => {
    const defaultSupportPhone = '201000000000';
    const message = encodeURIComponent(
      isRTL
        ? `مرحباً، أود الاستفسار بخصوص حسابي في سوق مصر (${profile?.email || ''})`
        : `Hello, I have an inquiry regarding my Egypt Shop account (${profile?.email || ''})`
    );
    window.open(`https://wa.me/${defaultSupportPhone}?text=${message}`, '_blank');
  };

  // Language Change
  const handleLanguageChange = (lang) => {
    if (i18n.language === lang) return;
    i18n.changeLanguage(lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  };

  // Logout
  const handleLogout = () => {
    if (window.confirm(t('profile.logoutConfirm', 'هل أنت متأكد من رغبتك في تسجيل الخروج؟'))) {
      logout();
      window.location.href = '/';
    }
  };

  const displayName = profile?.name || userName || (isRTL ? 'حسابي' : 'My Account');
  const displayEmail = profile?.email || userEmail || '';
  const initials = (() => {
    const parts = String(displayName || displayEmail || 'ES').trim().split(/\s+/);
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : String(displayName || 'ES').slice(0, 2).toUpperCase();
  })();
  const defaultAddress = addresses.find((a) => a.isDefault) || addresses[0] || null;
  const displayPhone =
    defaultAddress?.recipientPhone ||
    sellerProfile?.contactPhone ||
    profile?.phoneNumber ||
    '—';
  const displayCity =
    defaultAddress?.governorate ||
    sellerProfile?.dispatchCity ||
    (isRTL ? 'القاهرة' : 'Cairo');
  const totalOrdersCount = isBuyer
    ? Number(buyerDashboard?.totalOrders ?? buyerDashboard?.deliveredCount ?? 0)
    : Number(sellerDashboard?.totalOrders ?? 0);
  const memberYear = profile?.createdAt
    ? new Date(profile.createdAt).getFullYear()
    : new Date().getFullYear();

  const sidebarLinks = [
    {
      key: 'orders',
      to: isSeller ? '/seller/shipments' : '/orders',
      icon: ClipboardList,
      label: isRTL ? 'طلباتي' : 'My Orders',
      active: false,
    },
    {
      key: 'wishlist',
      to: '/wishlist',
      icon: Heart,
      label: isRTL ? `المفضلة (${wishlistCount || 0})` : `Wishlist (${wishlistCount || 0})`,
      active: false,
    },
    {
      key: 'addresses',
      to: '#addresses',
      icon: MapPin,
      label: isRTL ? 'العناوين المحفوظة' : 'Saved Addresses',
      active: false,
    },
    {
      key: 'payment',
      to: '#payment',
      icon: CreditCard,
      label: isRTL ? 'طرق الدفع' : 'Payment Methods',
      active: false,
    },
    {
      key: 'help',
      to: '/help',
      icon: HelpCircle,
      label: isRTL ? 'مركز المساعدة' : 'Help Center',
      active: false,
    },
    {
      key: 'settings',
      to: '/profile',
      icon: Settings,
      label: isRTL ? 'إعدادات الحساب' : 'Account Settings',
      active: true,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ─── Account Sidebar (3 cols) ─── */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm lg:sticky lg:top-24">
          <div className="flex flex-col items-center text-center pb-5 border-b border-[#113932]/10 dark:border-[#2A332F]">
            <div className="w-16 h-16 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center text-xl font-black tracking-wide shadow-sm mb-3">
              {initials}
            </div>
            <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF] truncate max-w-full">
              {displayName}
            </h2>
            {displayEmail && (
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] truncate max-w-full mt-0.5">
                {displayEmail}
              </p>
            )}
          </div>

          <nav className="mt-4 space-y-1.5" aria-label="Account Navigation">
            {sidebarLinks.map((navItem) => {
              const Icon = navItem.icon;
              const isHash = navItem.to.startsWith('#');
              const cls = `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition-colors ${
                navItem.active
                  ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-extrabold'
                  : 'text-[#5C6662] dark:text-[#A6B0AC] font-semibold hover:bg-[#F6F4EF] dark:hover:bg-[#202724] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
              }`;
              return isHash ? (
                <a key={navItem.key} href={navItem.to} className={cls}>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{navItem.label}</span>
                </a>
              ) : (
                <Link key={navItem.key} to={navItem.to} className={cls}>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{navItem.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* ─── Main Profile Column (9 cols) ─── */}
        <main className="lg:col-span-9 space-y-5">
          {/* 1. Identity & 3-Metric Stats Card */}
          <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center text-xl font-black shadow-sm">
                    {initials}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEditNameModal(true)}
                    className="absolute -bottom-1 -end-1 w-7 h-7 rounded-full bg-white dark:bg-[#202724] border border-[#113932]/15 dark:border-[#2A332F] text-[#113932] dark:text-[#48A996] flex items-center justify-center shadow-xs"
                    aria-label={isRTL ? 'تعديل الملف' : 'Edit profile'}
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
                      {displayName}
                    </h1>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>{isRTL ? 'حساب موثّق' : 'Verified Account'}</span>
                    </span>
                  </div>
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-1">
                    {displayEmail} • {isRTL ? `عضو منذ ${memberYear}` : `Member since ${memberYear}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowEditNameModal(true)}
                className="px-4 py-2 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] hover:opacity-90 text-xs font-extrabold transition-opacity"
              >
                {isRTL ? 'تعديل الاسم' : 'Edit Profile'}
              </button>
            </div>

            {/* 3-Column Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 mt-5 border-t border-[#113932]/10 dark:border-[#2A332F]">
              <Link
                to={isSeller ? '/seller/shipments' : '/orders'}
                className="flex items-center gap-3 group"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-[#111413] dark:text-[#F6F4EF] group-hover:text-[#113932] dark:group-hover:text-[#48A996]">
                    {isRTL ? `${totalOrdersCount} إجمالي الطلبات` : `${totalOrdersCount} Total Orders`}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL ? 'متابعة حالة شحناتك' : 'Track your shipments'}
                  </p>
                </div>
              </Link>

              <Link
                to="/wishlist"
                className="flex items-center gap-3 sm:border-s sm:border-[#113932]/10 sm:dark:border-[#2A332F] sm:ps-4 group"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-[#111413] dark:text-[#F6F4EF] group-hover:text-[#113932] dark:group-hover:text-[#48A996]">
                    {isRTL ? `${wishlistCount || 0} في المفضلة` : `${wishlistCount || 0} in Wishlist`}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL ? 'منتجات محفوظة' : 'Saved products'}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleOpenAddAddress}
                className="text-start flex items-center gap-3 sm:border-s sm:border-[#113932]/10 sm:dark:border-[#2A332F] sm:ps-4 group"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-[#111413] dark:text-[#F6F4EF] group-hover:text-[#113932] dark:group-hover:text-[#48A996]">
                    {isRTL ? `${addresses.length} عناوين محفوظة` : `${addresses.length} Saved Addresses`}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL ? 'جاهزة للتوصيل السريع' : 'Ready for quick checkout'}
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* 2. Personal Info & Saved Addresses (2-Col Row) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Personal Info Inline Form Card */}
            <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-4">
              <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'البيانات الشخصية' : 'Personal Information'}
              </h2>

              {profileMsg && (
                <div
                  className={`p-3 rounded-2xl text-xs font-bold ${
                    profileMsg.type === 'success'
                      ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
                      : 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#B84323] dark:text-[#F28C6E]'
                  }`}
                >
                  {profileMsg.text}
                </div>
              )}

              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] focus-within:border-[#113932] dark:focus-within:border-[#48A996] px-3.5 py-2.5 transition-colors">
                    <label className="block text-[10px] font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                      {isRTL ? 'الاسم الكامل' : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-transparent text-xs sm:text-sm font-extrabold text-[#111413] dark:text-[#F6F4EF] outline-none mt-0.5"
                    />
                  </div>

                  <div className="rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] px-3.5 py-2.5">
                    <span className="block text-[10px] font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                      {isRTL ? 'رقم الموبايل' : 'Mobile Number'}
                    </span>
                    <span className="block text-xs sm:text-sm font-extrabold text-[#111413] dark:text-[#F6F4EF] mt-0.5 font-mono">
                      {displayPhone}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] px-3.5 py-2.5">
                    <span className="block text-[10px] font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                      {isRTL ? 'البريد الإلكتروني' : 'Email Address'}
                    </span>
                    <span className="block text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF] mt-0.5 truncate">
                      {displayEmail}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] px-3.5 py-2.5">
                    <span className="block text-[10px] font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                      {isRTL ? 'المدينة' : 'City'}
                    </span>
                    <span className="block text-xs sm:text-sm font-extrabold text-[#111413] dark:text-[#F6F4EF] mt-0.5">
                      {displayCity}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-6 py-2.5 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] text-xs font-extrabold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {profileSaving
                      ? isRTL
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : isRTL
                      ? 'حفظ التغييرات'
                      : 'Save Changes'}
                  </button>

                  {isSeller && (
                    <button
                      type="button"
                      onClick={() => setShowDispatchModal(true)}
                      className="text-xs font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                    >
                      {isRTL ? 'إعدادات مخزن الشحن' : 'Warehouse Dispatch'}
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* Saved Addresses Card */}
            <section
              id="addresses"
              className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF]">
                  {isRTL ? 'العناوين المحفوظة' : 'Saved Addresses'}
                </h2>
                <button
                  type="button"
                  onClick={handleOpenAddAddress}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isRTL ? 'عنوان جديد' : 'New Address'}</span>
                </button>
              </div>

              {addressesLoading ? (
                <div className="space-y-2.5">
                  <div className="h-16 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] animate-pulse" />
                  <div className="h-16 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] animate-pulse" />
                </div>
              ) : addresses.length === 0 ? (
                <div className="text-center py-6 bg-[#F6F4EF] dark:bg-[#141918] rounded-2xl border border-[#113932]/10 dark:border-[#2A332F] px-4">
                  <MapPin className="w-7 h-7 text-[#6E7874] mx-auto mb-2 opacity-60" />
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mb-3">
                    {isRTL ? 'لا توجد عناوين محفوظة بعد.' : 'No saved addresses yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAddAddress}
                    className="px-4 py-2 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] text-xs font-extrabold"
                  >
                    {isRTL ? 'إضافة عنوان جديد' : 'Add New Address'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                        addr.isDefault
                          ? 'border-[#113932] dark:border-[#48A996] bg-[#F6F4EF]/80 dark:bg-[#1B2D29]'
                          : 'border-[#113932]/10 dark:border-[#2A332F] bg-[#F6F4EF]/40 dark:bg-[#141918]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#DCE7E3] dark:bg-[#232C29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0 mt-0.5">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF]">
                              {addr.label || addr.recipientName}
                            </span>
                            {addr.isDefault && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#DCE7E3] dark:bg-[#236B5C] text-[#113932] dark:text-[#F6F4EF]">
                                {isRTL ? 'افتراضي' : 'Default'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-0.5 line-clamp-2">
                            {[addr.streetBuilding, addr.area, addr.city, addr.governorate]
                              .filter(Boolean)
                              .join('، ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAddress(addr)}
                            className="p-1.5 rounded-lg text-[#6E7874] hover:text-[#113932] dark:hover:text-[#48A996]"
                            title={isRTL ? 'تعيين كافتراضي' : 'Set as default'}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEditAddress(addr)}
                          className="p-1.5 rounded-lg text-[#6E7874] hover:text-[#113932] dark:hover:text-[#48A996]"
                          title={isRTL ? 'تعديل' : 'Edit'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="p-1.5 rounded-lg text-[#6E7874] hover:text-[#D95D39] dark:hover:text-[#E56B47]"
                          title={isRTL ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 3. Payment Methods & Security / Preferences (2-Col Row) */}
          <div
            ref={settingsRef}
            className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"
          >
            {/* Saved Payment Methods Card */}
            <section
              id="payment"
              className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF]">
                  {isRTL ? 'طرق الدفع المحفوظة' : 'Saved Payment Methods'}
                </h2>
                {walletEnabled && (
                  <button
                    type="button"
                    onClick={() => setShowWalletModal(true)}
                    className="text-xs font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                  >
                    {isRTL ? 'عرض المحفظة' : 'View Wallet'}
                  </button>
                )}
              </div>

              {/* Active COD Row */}
              <div className="p-3.5 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
                    <Banknote className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-extrabold text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF]">
                      {t('checkout.cashOnDelivery')}
                    </p>
                    <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
                      {isRTL ? 'معاينة الشحنة قبل الدفع' : 'Inspect parcel before paying'}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] shrink-0">
                  {isRTL ? 'افتراضي' : 'Default'}
                </span>
              </div>

              {/* Wallet row if feature-flagged ON */}
              {walletEnabled && (
                <button
                  type="button"
                  onClick={() => setShowWalletModal(true)}
                  className="w-full text-start p-3.5 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] flex items-center justify-between gap-3 hover:border-[#113932]/30"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-extrabold text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF]">
                        {isRTL ? 'رصيد محفظة ايجي شوب' : 'EgyShop Wallet Credit'}
                      </p>
                      <p className="text-[11px] font-bold text-[#113932] dark:text-[#48A996]">
                        {formatCurrency(walletData?.balance || 0)}
                      </p>
                    </div>
                  </div>
                  {isRTL ? (
                    <ChevronLeft className="w-4 h-4 text-[#6E7874]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#6E7874]" />
                  )}
                </button>
              )}

              {/* Upcoming Digital Methods */}
              <div className="p-3.5 rounded-2xl bg-[#F6F4EF]/50 dark:bg-[#141918]/70 border border-[#113932]/10 dark:border-[#2A332F] flex items-center justify-between gap-3 opacity-70">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#202724] text-[#6E7874] flex items-center justify-center shrink-0">
                    <Landmark className="w-4 h-4" />
                  </div>
                  <p className="font-bold text-xs text-[#5C6662] dark:text-[#A6B0AC]">
                    {isRTL ? 'البطاقات البنكية وإنستاباي (InstaPay)' : 'Bank Cards & InstaPay'}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white dark:bg-[#202724] text-[#6E7874] border border-[#113932]/10 dark:border-[#2A332F]">
                  {isRTL ? 'قريباً' : 'Soon'}
                </span>
              </div>
            </section>

            {/* Security & Preferences Card */}
            <section className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm space-y-2">
              <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF] mb-2">
                {isRTL ? 'الأمان والتفضيلات' : 'Security & Preferences'}
              </h2>

              <div className="divide-y divide-[#113932]/10 dark:divide-[#2A332F]">
                {/* Change Password */}
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(true)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-start hover:opacity-80"
                >
                  <div className="flex items-center gap-3">
                    <Lock className="w-4 h-4 text-[#113932] dark:text-[#A6B0AC]" />
                    <span className="text-xs sm:text-sm font-bold text-[#111413] dark:text-[#F6F4EF]">
                      {isRTL ? 'تغيير كلمة المرور' : 'Change Password'}
                    </span>
                  </div>
                  {isRTL ? (
                    <ChevronLeft className="w-4 h-4 text-[#6E7874]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#6E7874]" />
                  )}
                </button>

                {/* Order Notifications Toggle */}
                <div className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Bell className="w-4 h-4 text-[#113932] dark:text-[#A6B0AC]" />
                    <span className="text-xs sm:text-sm font-bold text-[#111413] dark:text-[#F6F4EF]">
                      {isRTL ? 'إشعارات الطلبات والعروض' : 'Order & Offer Notifications'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notifPrefEnabled}
                    onClick={() => setNotifPrefEnabled((prev) => !prev)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                      notifPrefEnabled
                        ? 'bg-[#113932] dark:bg-[#236B5C] justify-end'
                        : 'bg-[#DCE7E3] dark:bg-[#2E3834] justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-[#F6F4EF] shadow-xs" />
                  </button>
                </div>

                {/* Dark Mode Toggle */}
                <div className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Moon className="w-4 h-4 text-[#113932] dark:text-[#A6B0AC]" />
                    <span className="text-xs sm:text-sm font-bold text-[#111413] dark:text-[#F6F4EF]">
                      {isRTL ? 'الوضع الليلي (Dark Mode)' : 'Dark Mode'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDark}
                    onClick={toggleTheme}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                      isDark
                        ? 'bg-[#236B5C] justify-end'
                        : 'bg-[#DCE7E3] dark:bg-[#2E3834] justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-[#F6F4EF] shadow-xs" />
                  </button>
                </div>

                {/* Language Switch */}
                <button
                  type="button"
                  onClick={() => handleLanguageChange(isRTL ? 'en' : 'ar')}
                  className="w-full py-3 flex items-center justify-between gap-3 text-start hover:opacity-80"
                >
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-[#113932] dark:text-[#A6B0AC]" />
                    <span className="text-xs sm:text-sm font-bold text-[#111413] dark:text-[#F6F4EF]">
                      {isRTL ? 'اللغة' : 'Language'}
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-[#113932] dark:text-[#48A996]">
                    {isRTL ? 'العربية ← English' : 'English → العربية'}
                  </span>
                </button>

                {/* PDPL Export Data & Delete Account & Logout */}
                <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleExportData}
                      disabled={exportingData}
                      className="inline-flex items-center gap-1 font-bold text-[#6E7874] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isRTL ? 'تصدير بياناتي' : 'Export Data'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDeleteModal(true)}
                      className="inline-flex items-center gap-1 font-bold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isRTL ? 'حذف الحساب' : 'Delete Account'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 font-extrabold text-[#113932] dark:text-[#48A996] hover:underline"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isRTL ? 'تسجيل الخروج' : 'Logout'}</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* ─── MODAL 1: Edit Name ─── */}
      {showEditNameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18] flex items-center gap-2">
                <User className="w-4 h-4 text-[#113932]" />
                <span>{t('profile.editName', 'تعديل الاسم')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowEditNameModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {profileMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  profileMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                <span>{profileMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('auth.name')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:ring-2 focus:ring-[#113932]/20 focus:border-[#113932]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setShowEditNameModal(false)}
                  className="px-4 py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#525855] text-xs font-bold rounded-xl transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2 bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold rounded-xl shadow-md shadow-[#113932]/20 disabled:opacity-50 transition-all"
                >
                  {profileSaving ? (isRTL ? 'جاري الحفظ...' : 'Saving...') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 2: Change Password ─── */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18] flex items-center gap-2">
                <Key className="w-4 h-4 text-[#113932]" />
                <span>{t('profile.changePassword', 'تغيير كلمة المرور')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {passwordMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  passwordMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.currentPassword', 'كلمة المرور الحالية')} *
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.newPassword', 'كلمة المرور الجديدة')} *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.confirmNewPassword', 'تأكيد كلمة المرور الجديدة')} *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#525855] text-xs font-bold rounded-xl transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="px-5 py-2 bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold rounded-xl shadow-md shadow-[#113932]/20 disabled:opacity-50 transition-all"
                >
                  {passwordLoading ? (isRTL ? 'جاري التحديث...' : 'Updating...') : t('profile.updatePassword', 'تحديث كلمة المرور')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 3: Egyptian Address Book Create / Edit ─── */}
      {showAddressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#E4E1D8] pb-3">
              <h3 className="font-extrabold text-sm text-[#181A18] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#113932]" />
                <span>
                  {editingAddress
                    ? (isRTL ? 'تعديل بيانات العنوان' : 'Edit Saved Address')
                    : t('profile.addressModal.titleNew', 'إضافة عنوان مصري جديد')}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddressModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addrError && (
              <div className="bg-red-50 text-red-700 p-2.5 rounded-xl text-xs font-semibold border border-red-200">
                {addrError}
              </div>
            )}

            {/* Map Pin Adjuster Toggle */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowMapPicker(!showMapPicker)}
                className="w-full py-2.5 px-3.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#181A18] text-xs font-bold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#113932]" />
                  <span>{isRTL ? 'تحديد الموقع على الخريطة (GPS)' : 'Pin Exact Location on Map (GPS)'}</span>
                </span>
                <span className="text-[11px] text-[#113932] underline">
                  {showMapPicker
                    ? (isRTL ? 'إخفاء الخريطة' : 'Hide Map')
                    : (isRTL ? 'إظهار الخريطة' : 'Show Map')}
                </span>
              </button>

              {showMapPicker && (
                <div className="rounded-2xl overflow-hidden border border-[#E4E1D8] h-64 w-full">
                  <MapAddressPicker
                    initialLat={addrLat}
                    initialLng={addrLng}
                    height="100%"
                    onLocationSelect={({ lat, lng, addressData }) => {
                      setAddrLat(lat);
                      setAddrLng(lng);
                      if (addressData?.governorate) setAddrGov(addressData.governorate);
                      if (addressData?.city) setAddrCity(addressData.city);
                      if (addressData?.area) setAddrArea(addressData.area);
                      if (addressData?.street) setAddrStreet(addressData.street);
                      if (addressData?.buildingNumber) setAddrBuildingNumber(addressData.buildingNumber);
                    }}
                  />
                </div>
              )}
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {t('profile.addressModal.label', 'اسم العنوان (مثال: المنزل، العمل)')}
                  </label>
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {t('profile.addressModal.recipientName', 'اسم المستلم')}
                  </label>
                  <input
                    type="text"
                    required
                    value={addrRecipient}
                    onChange={(e) => setAddrRecipient(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                  {t('profile.addressModal.recipientPhone', 'رقم الموبايل المصري (010, 011, 012, 015)')} *
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none font-mono focus:border-[#113932]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {t('profile.addressModal.governorate', 'المحافظة (مثال: القاهرة، الجيزة، الإسكندرية)')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={addrGov}
                    onChange={(e) => setAddrGov(e.target.value)}
                    placeholder={isRTL ? 'القاهرة' : 'Cairo'}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {t('profile.addressModal.city', 'المدينة أو المركز (مثال: الدقي، مدينة نصر)')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder={isRTL ? 'مدينة نصر' : 'Nasr City'}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {t('profile.addressModal.area', 'الحي أو المنطقة')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={addrArea}
                    onChange={(e) => setAddrArea(e.target.value)}
                    placeholder={isRTL ? 'الحي السابع' : '7th District'}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {t('profile.addressModal.streetBuilding', 'الشارع ورقم العمارة / رقم الشقة')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    placeholder={isRTL ? 'شارع الطيران، عمارة 15' : '15 Tayaran St'}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {isRTL ? 'رقم العمارة' : 'Bldg #'}
                  </label>
                  <input
                    type="text"
                    value={addrBuildingNumber}
                    onChange={(e) => setAddrBuildingNumber(e.target.value)}
                    placeholder="15"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {isRTL ? 'الطابق' : 'Floor'}
                  </label>
                  <input
                    type="text"
                    value={addrFloor}
                    onChange={(e) => setAddrFloor(e.target.value)}
                    placeholder="3"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                    {isRTL ? 'رقم الشقة' : 'Apt #'}
                  </label>
                  <input
                    type="text"
                    value={addrApartment}
                    onChange={(e) => setAddrApartment(e.target.value)}
                    placeholder="12"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#181A18] mb-1">
                  {isRTL ? 'علامة مميزة (اختياري)' : 'Landmark (Optional)'}
                </label>
                <input
                  type="text"
                  value={addrLandmark}
                  onChange={(e) => setAddrLandmark(e.target.value)}
                  placeholder={isRTL ? 'بجوار صيدلية العزبي' : 'Next to El-Ezaby Pharmacy'}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:border-[#113932]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={addrIsDefault}
                  onChange={(e) => setAddrIsDefault(e.target.checked)}
                  className="rounded accent-[#113932]"
                />
                <span className="text-xs text-[#525855] font-medium">
                  {t('profile.addressModal.isDefault', 'تعيين كعنوان افتراضي رئيسي')}
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setShowAddressModal(false)}
                  className="px-4 py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#525855] text-xs font-bold rounded-xl transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={addrSaving}
                  className="px-5 py-2 bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold rounded-xl shadow-md shadow-[#113932]/20 disabled:opacity-50 transition-all"
                >
                  {addrSaving ? (isRTL ? 'جاري الحفظ...' : 'Saving...') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 4: Help Center & FAQs ─── */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[#113932]" />
                <span>{t('profile.helpCenter', 'مركز المساعدة والأسئلة الشائعة')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* FAQ 1: Shipping */}
              <div className="p-4 bg-[#F6F4EF] rounded-2xl border border-[#E4E1D8] space-y-1">
                <h4 className="font-bold text-[#181A18] flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#113932]" />
                  <span>{t('profile.faqShipping', 'الشحن والتوصيل')}</span>
                </h4>
                <p className="text-[#525855] leading-relaxed text-[11px]">
                  {t('profile.faqShippingAnswer', 'نوفر شحن سريع لجميع محافظات جمهورية مصر العربية بالتعاون مع بوسطة إكسبريس خلال 2 إلى 5 أيام عمل.')}
                </p>
              </div>

              {/* FAQ 2: 14-day Returns */}
              <div className="p-4 bg-[#F6F4EF] rounded-2xl border border-[#E4E1D8] space-y-1">
                <h4 className="font-bold text-[#181A18] flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-amber-600" />
                  <span>{t('profile.faqReturns', 'سياسة الاسترجاع 14 يوماً')}</span>
                </h4>
                <p className="text-[#525855] leading-relaxed text-[11px]">
                  {t('profile.faqReturnsAnswer', 'يحق لك استرجاع المنتجات خلال 14 يوماً من الاستلام وفقاً لقانون حماية المستهلك المصري، ويتم إيداع القيمة في محفظتك.')}
                </p>
              </div>

              {/* FAQ 3: COD */}
              <div className="p-4 bg-[#F6F4EF] rounded-2xl border border-[#E4E1D8] space-y-1">
                <h4 className="font-bold text-[#181A18] flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span>{t('profile.faqCod', 'الدفع عند الاستلام')}</span>
                </h4>
                <p className="text-[#525855] leading-relaxed text-[11px]">
                  {t('profile.faqCodAnswer', 'يمكنك الدفع كاش عند استلام الشحنة من مندوب التوصيل بعد فحص الطرد ظاهرياً.')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowHelpModal(false);
                handleOpenSupportWhatsApp();
              }}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all mt-4"
            >
              <Headphones className="w-4 h-4" />
              <span>{t('profile.customerSupport', 'خدمة العملاء (واتساب)')}</span>
            </button>
          </div>
        </div>
      )}

      {/* ─── MODAL 5: Store Credit Wallet ─── */}
      {showWalletModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18] flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#D95D39]" />
                <span>{t('profile.walletTxModalTitle', 'محفظة المشتري وسجل المعاملات')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Current Balance Card */}
            <div className="bg-amber-50/60 rounded-2xl p-4 border border-amber-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-amber-900 block">
                  {t('profile.availableBalanceLabel', 'الرصيد المتاح:')}
                </span>
                <span className="text-2xl font-black text-[#181A18] font-mono mt-0.5 block">
                  {formatCurrency(walletData?.balance || 0)}
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-100 text-[#D95D39] flex items-center justify-center">
                <Coins className="w-6 h-6" />
              </div>
            </div>

            <p className="text-[11px] text-[#525855] leading-relaxed">
              {t('profile.buyerWalletNotice', 'يتم إيداع مبالغ المرتجعات (خلال 14 يوم) في محفظتك تلقائياً، ويمكنك خصمها مباشرة عند إتمام أي طلب جديد.')}
            </p>

            <div className="border-t border-[#E4E1D8] pt-3">
              <h4 className="text-xs font-bold text-[#181A18] mb-2">
                {t('profile.previousTxLabel', { count: walletData?.transactions?.length || 0 })}
              </h4>

              {!walletData?.transactions || walletData.transactions.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#525855]">
                  {t('profile.noPreviousTx', 'لا توجد معاملات سابقة في محفظتك حتى الآن.')}
                </div>
              ) : (
                <div className="divide-y divide-[#E4E1D8] max-h-60 overflow-y-auto">
                  {walletData.transactions.map((tx) => {
                    const isPositive = Number(tx.amount) > 0;
                    return (
                      <div
                        key={`modal-tx-${tx.id}`}
                        className="py-2.5 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                              isPositive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-600'
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div>
                            <span className="font-bold text-[#181A18] block text-[11px]">
                              {tx.description || (isPositive ? t('profile.refundCredit', 'إيداع استرداد مرتجع') : t('profile.orderRedemption', 'خصم مشتريات بالرصيد'))}
                            </span>
                            <span className="text-[10px] text-[#858C88]">
                              {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : ''}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`font-mono font-bold text-xs ${
                            isPositive ? 'text-emerald-700' : 'text-[#113932]'
                          }`}
                        >
                          {isPositive ? '+' : ''}{formatCurrency(tx.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 6: Google SSO Account Linking ─── */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18] flex items-center gap-2">
                <Link2 className="w-4 h-4 text-blue-600" />
                <span>{t('profile.googleLinkingTitle', 'ربط الحساب بـ Google')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#525855] leading-relaxed">
              {t('profile.googleLinkingDesc', 'يمكنك ربط حسابك الحالي بحساب Google لتسجيل الدخول السريع مستقبلاً بأمان تام.')}
            </p>

            {linkGoogleMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  linkGoogleMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                <span>{linkGoogleMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleLinkGoogleAccount} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.googleIdTokenLabel', 'رمز تعريف Google ID Token')}:
                </label>
                <textarea
                  rows={3}
                  required
                  value={linkGoogleToken}
                  onChange={(e) => setLinkGoogleToken(e.target.value)}
                  placeholder={t('profile.googleIdTokenPlaceholder', 'ألصق رمز Google ID Token هنا')}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs font-mono text-[#181A18] outline-none focus:border-[#113932]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(false)}
                  className="px-4 py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#525855] text-xs font-bold rounded-xl transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={linkGoogleLoading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  <Link2 className="w-4 h-4" />
                  <span>{linkGoogleLoading ? t('common.loading') : t('profile.linkGoogleBtn', 'ربط الحساب بـ Google')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 7: Delete Account Confirmation (PDPL 151/2020) ─── */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-red-200 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-black text-sm text-[#181A18]">
                  {t('profile.deleteConfirmTitle', 'تأكيد حذف الحساب')}
                </h3>
                <span className="text-[11px] text-red-600 font-bold">
                  {isRTL ? 'إجراء لا يمكن التراجع عنه (قانون 151/2020)' : 'Irreversible Action (PDPL 151/2020)'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#525855] leading-relaxed">
              {t('profile.deleteWarning', 'سيتم حذف بياناتك وتشفيرها نهائياً. لا يمكن التراجع عن هذا الإجراء.')}
            </p>

            {deleteError && (
              <div className="bg-red-50 text-red-800 p-3 rounded-xl text-xs font-semibold border border-red-200">
                {deleteError}
              </div>
            )}

            {googleEnabled && (
              <div className="flex border border-[#E4E1D8] rounded-xl p-1 bg-[#F6F4EF] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteAuthMethod('password');
                    setDeleteError(null);
                  }}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${
                    deleteAuthMethod === 'password'
                      ? 'bg-white shadow text-[#181A18] font-black'
                      : 'text-[#525855] hover:text-[#181A18]'
                  }`}
                >
                  {t('profile.currentPassword', 'كلمة المرور الحالية')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteAuthMethod('google');
                    setDeleteError(null);
                  }}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${
                    deleteAuthMethod === 'google'
                      ? 'bg-white shadow text-[#181A18] font-black'
                      : 'text-[#525855] hover:text-[#181A18]'
                  }`}
                >
                  {isRTL ? 'رمز Google ID Token' : 'Google ID Token'}
                </button>
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-4">
              {deleteAuthMethod === 'password' ? (
                <div>
                  <label className="block text-xs font-bold text-[#181A18] mb-1">
                    {t('profile.deleteConfirmText', 'أدخل كلمة المرور الحالية لتأكيد حذف حسابك نهائياً:')}
                  </label>
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-[#181A18] mb-1">
                    {isRTL
                      ? 'أدخل رمز Google ID Token (لحسابات تسجيل الدخول بـ Google):'
                      : 'Enter Google ID Token (For Google SSO accounts):'}
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={deleteGoogleToken}
                    onChange={(e) => setDeleteGoogleToken(e.target.value)}
                    placeholder="eyJhbGciOiJSUzI1NiIs..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs font-mono text-[#181A18] outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="px-4 py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#525855] text-xs font-bold rounded-xl transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={deleteLoading}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 transition-all"
                >
                  {deleteLoading ? (isRTL ? 'جاري الحذف...' : 'Deleting...') : (isRTL ? 'نعم، احذف حسابي' : 'Yes, Delete Account')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ─── MODAL 8: Edit Seller Dispatch Warehouse Settings ─── */}
      {showDispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#E4E1D8] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#D95D39]" />
                <span>{t('profile.editDispatchSettings', 'تعديل بيانات المخزن والشحن')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowDispatchModal(false)}
                className="text-[#525855] hover:text-[#181A18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {dispatchMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  dispatchMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                <span>{dispatchMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSaveDispatch} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.mainDispatchCity', 'محافظة الشحن الرئيسية *')}
                </label>
                <input
                  type="text"
                  required
                  value={dispatchCity}
                  onChange={(e) => setDispatchCity(e.target.value)}
                  placeholder={isRTL ? 'مثال: القاهرة، الجيزة، الإسكندرية' : 'e.g., Cairo, Giza, Alexandria'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:ring-2 focus:ring-[#D95D39]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.detailedDispatchAddress', 'عنوان المخزن أو المعرض بالتفصيل')}
                </label>
                <textarea
                  rows={2}
                  value={dispatchAddress}
                  onChange={(e) => setDispatchAddress(e.target.value)}
                  placeholder={isRTL ? 'الشارع، رقم المبنى، الحي، أقرب علامة مميزة لمندوب بوسطة' : 'Street, building, area, landmark for courier pickup'}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] outline-none focus:ring-2 focus:ring-[#D95D39]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#181A18] mb-1">
                  {t('profile.contactPhoneRepresentative', 'موبايل مندوب الاستلام')}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-xs text-[#181A18] font-mono outline-none focus:ring-2 focus:ring-[#D95D39]"
                />
              </div>

              {/* Map Address Picker Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowDispatchMapPicker((prev) => !prev)}
                  className="text-xs font-bold text-[#113932] hover:underline flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {showDispatchMapPicker
                      ? (isRTL ? 'إخفاء الخريطة' : 'Hide Map')
                      : (isRTL ? 'تحديد وتأكيد موقع المخزن على خريطة Google 📍' : 'Pin warehouse on Google Map 📍')}
                  </span>
                </button>

                {showDispatchMapPicker && (
                  <div className="rounded-2xl overflow-hidden border border-[#E4E1D8] h-60 w-full mt-2">
                    <MapAddressPicker
                      initialLat={addrLat}
                      initialLng={addrLng}
                      height="100%"
                      onLocationSelect={({ lat, lng, addressData }) => {
                        setAddrLat(lat);
                        setAddrLng(lng);
                        if (addressData?.governorate) setDispatchCity(addressData.governorate);
                        if (addressData?.street) {
                          setDispatchAddress((prev) =>
                            prev ? `${prev} - ${addressData.street}` : addressData.street
                          );
                        }
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setShowDispatchModal(false)}
                  className="px-4 py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#525855] text-xs font-bold rounded-xl transition-colors"
                >
                  {t('common.cancel', 'إلغاء')}
                </button>
                <button
                  type="submit"
                  disabled={dispatchSaving}
                  className="px-5 py-2 bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 transition-all flex items-center gap-2"
                >
                  {dispatchSaving ? (
                    <span>{t('common.loading', 'جاري الحفظ...')}</span>
                  ) : (
                    <span>{t('common.save', 'حفظ الإعدادات')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
