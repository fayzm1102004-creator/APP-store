import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search,
  ShoppingCart,
  ShoppingBag,
  User,
  MapPin,
  Globe,
  ChevronDown,
  LogOut,
  Package,
  Store,
  ShieldCheck,
  Menu,
  X,
  Truck,
  Grid,
  Tag,
  Percent,
  RotateCcw,
  Flame,
  Heart,
  Bell,
  CheckCheck,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useTheme } from '../context/ThemeContext';
import { getCategories } from '../api/categoriesApi';
import { getNotifications, getUnreadCount, markAsRead, markAllAsRead } from '../api/notificationsApi';
import { changeAppLanguage } from '../locales/i18n';
import { formatCurrency } from '../utils/currency';
import { getRoleLabel } from '../utils/enumTranslations';
import { getRoleHomePath, isShoppingAllowedForRole } from '../utils/roleRouting';
import SmartSearchBar from './search/SmartSearchBar';

/**
 * Redesigned Egypt Shop Header & Navigation Bar
 * 
 * Visually balanced 3-level RTL layout:
 * 1. Slim Announcement Bar: Dark Charcoal (#181A18), minimal text, subtle details.
 * 2. Spacious Main Header: Warm Off-White (#F6F4EF), prominent brand logo, wide search bar, neatly grouped icons.
 * 3. Clean Navigation Menu: Pure White (#FFFFFF), subtle bottom border (#DCE7E3), well-spaced categories, red active indicator (#113932).
 */
export default function Navbar({ isStorefrontEnabled = true }) {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, userName, userRole, logout } = useAuth();
  const { totalCount, totalPrice } = useCart();
  const { wishlistCount } = useWishlist();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCity, setSelectedCity] = useState(
    localStorage.getItem('user_city') || 'القاهرة'
  );

  // Notifications state
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);

  const menuRef = useRef(null);
  const notifRef = useRef(null);

  const isRTL = i18n.language === 'ar';
  const displayCity = selectedCity === 'القاهرة' ? (isRTL ? 'القاهرة' : 'Cairo') : selectedCity;
  const isShoppingMode = isStorefrontEnabled && isShoppingAllowedForRole(isAuthenticated, userRole);
  const homePath = isStorefrontEnabled ? getRoleHomePath(userRole) : '/admin';

  // Poll / fetch unread count when authenticated (every 60s while visible)
  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadNotifCount(0);
      return;
    }
    let isMounted = true;
    const fetchCount = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      getUnreadCount()
        .then((res) => {
          if (isMounted && res?.data?.unreadCount !== undefined) {
            setUnreadNotifCount(res.data.unreadCount);
          }
        })
        .catch(() => {});
    };
    fetchCount();
    const interval = setInterval(fetchCount, 60000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchCount();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      isMounted = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isAuthenticated]);

  const handleToggleNotifications = async () => {
    const nextState = !notificationsOpen;
    setNotificationsOpen(nextState);
    if (nextState) {
      try {
        setNotifLoading(true);
        const res = await getNotifications(1, 10);
        if (res?.data?.items) {
          setNotifications(res.data.items);
          if (res.data.unreadCount !== undefined) {
            setUnreadNotifCount(res.data.unreadCount);
          }
        }
      } catch (err) {
        console.warn('Failed to load notifications:', err);
      } finally {
        setNotifLoading(false);
      }
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setUnreadNotifCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      console.warn('Failed to mark all as read:', err);
    }
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await markAsRead(notif.id);
        setUnreadNotifCount((prev) => Math.max(0, prev - 1));
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
      } catch (err) {
        console.warn('Failed to mark read:', err);
      }
    }
    setNotificationsOpen(false);

    const refParam = notif.referenceId ? `?orderId=${encodeURIComponent(notif.referenceId)}` : '';
    const highlightParam = notif.referenceId ? `?highlight=${encodeURIComponent(notif.referenceId)}` : '';

    if (notif.type === 'OrderPlaced' || notif.type === 'OrderSettlement' || notif.type === 'ShipmentStatusChanged') {
      if (userRole === 'Seller') {
        navigate(`/seller/shipments${highlightParam}`);
      } else {
        navigate(`/orders${refParam}`);
      }
    } else if (notif.type === 'PayoutProcessed' || notif.type === 'PayoutRejected') {
      if (userRole === 'Seller') {
        navigate(`/seller/wallet${highlightParam}`);
      }
    } else if (notif.type === 'ReturnResolved') {
      if (userRole === 'Seller') {
        navigate(`/seller/returns${highlightParam}`);
      } else {
        navigate(`/orders${refParam}`);
      }
    }
  };

  useEffect(() => {
    if (!isShoppingMode) {
      setCategories([]);
      return;
    }
    let isMounted = true;
    getCategories()
      .then((res) => {
        if (isMounted && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch((err) => console.warn('Categories load error:', err));
    return () => {
      isMounted = false;
    };
  }, [isShoppingMode]);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLanguageToggle = () => {
    const newLang = isRTL ? 'en' : 'ar';
    changeAppLanguage(newLang);
  };

  const searchParams = new URLSearchParams(location.search);
  const activeCategoryId = location.pathname === '/' ? searchParams.get('category') : null;
  const isDealsActive = searchParams.get('hasDiscount') === 'true';
  const isHomeActive = location.pathname === '/' && !location.search;

  return (
    <header className="sticky top-0 z-40 w-full shadow-sm">
      {/* =========================================================================
          LEVEL 1: SLIM ANNOUNCEMENT BAR (Soft Calm Sage in Light, Charcoal in Dark)
          Minimal text, subtle details, clear RTL alignment
          ========================================================================= */}
      <div className="bg-[#DCE7E3] text-[#113932] border-b border-[#B6CEC6] dark:bg-[#162420] dark:text-[#A6B0AC] dark:border-[#243631] text-xs">
        <div className="max-w-[1440px] w-[calc(100%-48px)] mx-auto h-9 flex items-center justify-between gap-4">
          {/* RTL Right (Start): Minimal text & trust promise */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 font-semibold text-[#113932] dark:text-[#F6F4EF]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#113932] dark:text-[#48A996] flex-shrink-0" />
              <span>
                {userRole === 'Seller'
                  ? t('seller.portalBanner')
                  : userRole === 'Admin'
                  ? t('nav.adminPortal')
                  : isRTL
                  ? 'دفع آمن عند الاستلام وشحن سريع لجميع محافظات مصر'
                  : 'Cash on Delivery & Express Shipping Across Egypt'}
              </span>
            </div>
            {isShoppingMode && (
              <>
                <span className="hidden lg:inline text-[#113932]/25 dark:text-white/20">|</span>
                <div className="hidden lg:flex items-center gap-1.5 text-[#525855] dark:text-[#DCE7E3]/70 text-[11px]">
                  <Truck className="w-3.5 h-3.5 text-[#113932] dark:text-[#D95D39] flex-shrink-0" />
                  <span>
                    {isRTL ? 'توصيل موثوق عبر بوسطة' : 'Fast Delivery via Bosta'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* RTL Left (End): Subtle details, location, language toggle & merchant link */}
          <div className="flex items-center gap-3.5 text-[11px]">
            {/* Delivery Location (Storefront / Buyer only) */}
            {isShoppingMode && (
              <>
                <div className="flex items-center gap-1.5 text-[#525855] dark:text-[#DCE7E3]/80 transition-colors">
                  <MapPin className="w-3 h-3 text-[#113932] dark:text-[#D95D39] flex-shrink-0" />
                  <span className="text-[#525855] dark:text-[#DCE7E3]/60">{isRTL ? 'التوصيل إلى:' : 'Deliver to:'}</span>
                  <span className="font-bold text-[#113932] dark:text-white">{displayCity}</span>
                </div>

                <span className="text-[#113932]/25 dark:text-white/20">|</span>
              </>
            )}

            {/* Language Switcher */}
            <button
              onClick={handleLanguageToggle}
              className="flex items-center gap-1 text-[#113932] hover:text-[#0C2924] dark:text-[#DCE7E3]/90 dark:hover:text-[#D95D39] transition-colors font-semibold"
              title={isRTL ? 'Switch to English' : 'التحويل للعربية'}
            >
              <Globe className="w-3 h-3 text-[#113932] dark:text-[#D95D39]" />
              <span>{isRTL ? 'English' : 'العربية'}</span>
            </button>

            <span className="text-[#113932]/25 dark:text-white/20">|</span>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-1 text-[#113932] hover:text-[#0C2924] dark:text-[#DCE7E3]/90 dark:hover:text-[#D95D39] transition-colors font-semibold cursor-pointer"
              title={isDark ? t('common.lightMode') : t('common.darkMode')}
              aria-label={isDark ? t('common.lightMode') : t('common.darkMode')}
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-[#D99B26]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#113932]" />
              )}
              <span className="hidden sm:inline">
                {isDark ? t('common.lightMode') : t('common.darkMode')}
              </span>
            </button>

            {/* Sell With Us link (Guests only) */}
            {!isAuthenticated && isStorefrontEnabled && (
              <>
                <span className="hidden md:inline text-[#113932]/25 dark:text-white/20">|</span>
                <Link
                  to="/register?role=Seller"
                  className="hidden md:flex items-center gap-1 text-[#113932] hover:text-[#0C2924] dark:text-[#DCE7E3]/80 dark:hover:text-white font-semibold transition-colors"
                >
                  <Store className="w-3 h-3 text-[#113932] dark:text-[#D95D39]" />
                  <span>{t('home.sellWithUs')}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          LEVEL 2: SPACIOUS MAIN HEADER (Pure White in Light, #1A1F1D in Dark)
          ========================================================================= */}
      <div className="bg-white/95 dark:bg-[#1A1F1D]/92 backdrop-blur-md border-b border-[#EAE6DF] dark:border-[#2A332F] text-[#181A18] dark:text-[#F6F4EF]">
        <div className="max-w-[1440px] w-[calc(100%-48px)] mx-auto py-3.5 sm:py-4 flex items-center justify-between gap-4 lg:gap-8">
          
          {/* RTL Right (Start): Curated EgyShop Brand Logo */}
          <Link to={homePath} className="flex items-center gap-2.5 group flex-shrink-0 select-none">
            <div className="relative w-10 h-10 rounded-xl bg-[#113932] dark:bg-[#236B5C] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform duration-200 border border-white/10 dark:border-[#2E7D6C]">
              <ShoppingBag className="w-5 h-5 text-white" />
              <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-[#D95D39] dark:bg-[#E56B47] ring-2 ring-white dark:ring-[#1A1F1D]" />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-xl tracking-tight leading-none text-[#181A18] dark:text-[#F6F4EF]">
                EgyShop
              </span>
              <span className="text-[11px] text-[#525855] dark:text-[#48A996] font-bold mt-0.5">
                {userRole === 'Seller'
                  ? t('seller.portalSubtitle')
                  : userRole === 'Admin'
                  ? t('nav.adminPortal')
                  : isRTL
                  ? 'ايجي شوب'
                  : 'Curated Market'}
              </span>
            </div>
          </Link>

          {/* Center: Wide & Elegant Search Bar (Storefront / Buyer only) */}
          {isShoppingMode && (
            <div className="hidden md:flex flex-1 max-w-2xl lg:max-w-3xl mx-4">
              <SmartSearchBar
                categories={categories}
                initialCategory={selectedCategory}
              />
            </div>
          )}

          {/* RTL Left (End): Neatly Grouped Account & Shopping Icons */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            
            {/* Admin Portal Quick Badge (if Admin) */}
            {userRole === 'Admin' && (
              <Link
                to="/admin"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E4E1D8] text-[#113932] hover:border-[#113932] hover:bg-[#DCE7E3] transition-all text-xs font-bold shadow-sm"
              >
                <ShieldCheck className="w-4 h-4 text-[#D95D39]" />
                <span>{t('nav.adminPortal')}</span>
              </Link>
            )}

            {/* Seller Dashboard Quick Badge (if Seller) */}
            {userRole === 'Seller' && (
              <Link
                to="/seller/dashboard"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E4E1D8] text-[#113932] hover:border-[#113932] hover:bg-[#DCE7E3] transition-all text-xs font-bold shadow-sm"
              >
                <Store className="w-4 h-4 text-[#113932]" />
                <span>{t('nav.sellerDashboard')}</span>
              </Link>
            )}

            {/* User Account Button & Dropdown */}
            <div className="relative" ref={menuRef}>
              {isAuthenticated ? (
                <button
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#E4E1D8] hover:border-[#E4E1D8] hover:bg-[#F6F4EF] transition-all shadow-sm text-start"
                >
                  <div className="w-7 h-7 rounded-full bg-[#181A18] text-white flex items-center justify-center font-bold text-xs ring-1 ring-[#E4E1D8]">
                    {userName ? userName.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="hidden sm:flex flex-col text-xs leading-none">
                    <span className="text-[#525855] text-[10px]">{isRTL ? 'مرحباً،' : 'Hello,'}</span>
                    <span className="font-bold text-[#181A18] max-w-[90px] truncate mt-0.5">{userName}</span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-[#525855]" />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/login"
                    className="px-3.5 py-2 rounded-full text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] hover:text-[#113932] dark:hover:text-[#48A996] hover:bg-[#F6F4EF] dark:hover:bg-[#232C29] transition-colors"
                  >
                    {t('nav.login')}
                  </Link>
                  <Link
                    to="/register"
                    className="hidden sm:inline-flex px-4 py-2 rounded-full text-xs font-bold bg-[#113932] dark:bg-[#236B5C] text-white hover:bg-[#0C2924] dark:hover:bg-[#2B806E] transition-all shadow-sm"
                  >
                    {t('nav.register')}
                  </Link>
                </div>
              )}

              {/* User Dropdown Menu */}
              {userMenuOpen && isAuthenticated && (
                <div className="absolute top-full mt-2 end-0 w-64 bg-white text-[#181A18] rounded-2xl shadow-xl border border-[#E4E1D8] py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-2.5 border-b border-[#E4E1D8]">
                    <p className="font-bold text-sm text-[#181A18]">{userName}</p>
                    <span
                      className={`inline-block mt-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        userRole === 'Admin'
                          ? 'bg-[#DCE7E3] text-[#113932]'
                          : userRole === 'Seller'
                          ? 'bg-[#DCE7E3] text-[#113932]'
                          : 'bg-[#F6F4EF] text-[#181A18] border border-[#E4E1D8]'
                      }`}
                    >
                      {getRoleLabel(userRole, t)}
                    </span>
                  </div>

                  <div className="py-1">
                    {isShoppingMode && (
                      <>
                        <Link
                          to="/orders"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#181A18] hover:bg-[#F6F4EF] transition-colors"
                        >
                          <Package className="w-4 h-4 text-[#525855]" />
                          <span>{t('orders.title')}</span>
                        </Link>
                        <Link
                          to="/wishlist"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#181A18] hover:bg-[#F6F4EF] transition-colors"
                        >
                          <Heart className="w-4 h-4 text-[#113932]" />
                          <span>{t('wishlist.title')}</span>
                        </Link>
                      </>
                    )}
                    <Link
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#181A18] hover:bg-[#F6F4EF] transition-colors"
                    >
                      <User className="w-4 h-4 text-[#525855]" />
                      <span>{t('profile.title')}</span>
                    </Link>

                    {userRole === 'Admin' && (
                      <div className="my-1 border-t border-[#E4E1D8] pt-1">
                        <Link
                          to="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-bold text-[#113932] hover:bg-[#DCE7E3] transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#113932]" />
                          <span>{t('nav.adminPortal')}</span>
                        </Link>
                      </div>
                    )}

                    {userRole === 'Seller' && (
                      <div className="my-1 border-t border-[#E4E1D8] pt-1">
                        <Link
                          to="/seller/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-[#113932] hover:bg-[#DCE7E3] transition-colors"
                        >
                          <Store className="w-4 h-4 text-[#113932]" />
                          <span>{t('seller.dashboard')}</span>
                        </Link>
                        <Link
                          to="/seller/products"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-[#113932] hover:bg-[#DCE7E3] transition-colors"
                        >
                          <Package className="w-4 h-4 text-[#113932]" />
                          <span>{t('seller.myProducts')}</span>
                        </Link>
                        <Link
                          to="/seller/shipments"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-[#113932] hover:bg-[#DCE7E3] transition-colors"
                        >
                          <Truck className="w-4 h-4 text-[#113932]" />
                          <span>{t('seller.shipments')}</span>
                        </Link>
                        <Link
                          to="/seller/returns"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-[#113932] hover:bg-[#DCE7E3] transition-colors"
                        >
                          <RotateCcw className="w-4 h-4 text-[#113932]" />
                          <span>{t('seller.returnRequests')}</span>
                        </Link>
                        <Link
                          to="/seller/coupons"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-[#113932] hover:bg-[#DCE7E3] transition-colors"
                        >
                          <Tag className="w-4 h-4 text-[#113932]" />
                          <span>{t('seller.promoCoupons')}</span>
                        </Link>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-[#E4E1D8] pt-1">
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                        navigate(isStorefrontEnabled ? '/' : '/login');
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-[#113932] hover:bg-[#DCE7E3] transition-colors font-medium text-start"
                    >
                      <LogOut className="w-4 h-4 text-[#113932]" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Wishlist Button (Storefront / Buyer only) */}
            {isShoppingMode && (
              <Link
                to={isAuthenticated ? "/wishlist" : "/login"}
                state={isAuthenticated ? undefined : { from: location }}
                className="relative p-2.5 rounded-xl bg-white border border-[#E4E1D8] hover:border-[#E4E1D8] hover:bg-[#F6F4EF] text-[#181A18] hover:text-[#113932] transition-all shadow-sm group"
                title={t('wishlist.title')}
              >
                <Heart className="w-5 h-5 group-hover:scale-110 transition-transform" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 bg-[#113932] text-white text-[10px] font-black min-w-4 h-4 px-1 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                    {wishlistCount > 99 ? '99+' : wishlistCount}
                  </span>
                )}
              </Link>
            )}

            {/* Notifications Bell (when authenticated) */}
            {isAuthenticated && (
              <div className="relative" ref={notifRef}>
                <button
                  onClick={handleToggleNotifications}
                  type="button"
                  className="relative p-2.5 rounded-xl bg-white border border-[#E4E1D8] hover:border-[#E4E1D8] hover:bg-[#F6F4EF] text-[#181A18] hover:text-[#113932] transition-all shadow-sm"
                  title={t('notifications.title')}
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1.5 -end-1.5 bg-[#113932] text-white text-[10px] font-black min-w-4 h-4 px-1 rounded-full flex items-center justify-center border-2 border-white shadow-sm animate-pulse">
                      {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown Card */}
                {notificationsOpen && (
                  <div className="absolute top-full mt-2 end-0 w-80 sm:w-96 bg-white text-[#181A18] rounded-2xl shadow-2xl border border-[#E4E1D8] py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2.5 border-b border-[#E4E1D8] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-[#113932]" />
                        <span className="font-bold text-sm text-[#181A18]">{t('notifications.title')}</span>
                        {unreadNotifCount > 0 && (
                          <span className="bg-[#DCE7E3] text-[#113932] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                            {unreadNotifCount}
                          </span>
                        )}
                      </div>
                      {unreadNotifCount > 0 && (
                        <button
                          onClick={handleMarkAllAsRead}
                          className="text-xs text-[#113932] hover:text-[#0C2924] font-semibold flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>{t('notifications.markAllRead')}</span>
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E1D8]">
                      {notifLoading ? (
                        <div className="py-8 text-center text-xs text-[#525855]">
                          {isRTL ? 'جاري التحميل...' : 'Loading...'}
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="py-8 text-center px-4">
                          <p className="text-xs font-bold text-[#181A18]">{t('notifications.emptyTitle')}</p>
                          <p className="text-[11px] text-[#525855] mt-0.5">{t('notifications.emptySubtitle')}</p>
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => handleNotificationClick(n)}
                            className={`p-3 hover:bg-[#F6F4EF] cursor-pointer transition-colors flex items-start gap-3 ${
                              !n.isRead ? 'bg-[#DCE7E3]/60' : ''
                            }`}
                          >
                            <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!n.isRead ? 'bg-[#113932]' : 'bg-transparent'}`} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-[#181A18] leading-tight">
                                {isRTL ? (n.titleAr || n.titleEn) : (n.titleEn || n.titleAr)}
                              </p>
                              <p className="text-[11px] text-[#525855] line-clamp-2 mt-0.5 leading-relaxed">
                                {isRTL ? (n.bodyAr || n.bodyEn) : (n.bodyEn || n.bodyAr)}
                              </p>
                              <span className="text-[10px] text-[#858C88] mt-1 block">
                                {new Date(n.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Shopping Cart Button (Storefront / Buyer only) */}
            {isShoppingMode && (
              <Link
                to={isAuthenticated ? "/cart" : "/register"}
                state={isAuthenticated ? undefined : { from: location }}
                className="relative flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#E4E1D8] dark:border-[#2A332F] hover:border-[#113932] dark:hover:border-[#48A996] transition-all shadow-sm group"
              >
                <div className="relative">
                  <ShoppingBag className="w-4 h-4 text-[#181A18] dark:text-[#F6F4EF] group-hover:text-[#113932] dark:group-hover:text-[#48A996] transition-all" />
                  {totalCount > 0 && (
                    <span className="absolute -top-2.5 -end-2.5 bg-[#D95D39] dark:bg-[#E56B47] text-white text-[10px] font-black min-w-4 h-4 px-1 rounded-full flex items-center justify-center border-2 border-white dark:border-[#1A1F1D] shadow-sm">
                      {totalCount > 99 ? '99+' : totalCount}
                    </span>
                  )}
                </div>
                <span className="hidden sm:inline text-xs font-bold text-[#181A18] dark:text-[#F6F4EF]">
                  {t('nav.cart')} • {formatCurrency(totalPrice)}
                </span>
              </Link>
            )}

            {/* Mobile Menu Toggle Button */}
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2.5 rounded-xl bg-white dark:bg-[#202724] border border-[#E4E1D8] dark:border-[#2A332F] text-[#181A18] dark:text-[#F6F4EF] hover:text-[#113932] dark:hover:text-[#48A996] hover:bg-[#F6F4EF] dark:hover:bg-[#232C29] transition-colors"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          LEVEL 3: SEPARATE CLEAN NAVIGATION MENU (Storefront / Buyer only)
          ========================================================================= */}
      {isShoppingMode && (
        <nav className="bg-white dark:bg-[#141918] border-b border-[#EAE6DF] dark:border-[#2A332F]">
          <div className="max-w-[1440px] w-[calc(100%-48px)] mx-auto flex items-center justify-between gap-4 overflow-x-auto scrollbar-none">
            
            {/* RTL Right (Start): Categories Pill & Links */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
              {/* All Categories Pill Button */}
              <Link
                to="/categories"
                className="flex items-center gap-2 px-4 py-2 my-2 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#0C2924] dark:hover:bg-[#2B806E] text-white font-bold text-xs transition-colors shadow-sm flex-shrink-0"
              >
                <Grid className="w-3.5 h-3.5 text-white" />
                <span>{t('nav.categories')}</span>
              </Link>

              {/* Home Navigation Link */}
              <Link
                to="/"
                className={`relative px-3 py-3 text-xs sm:text-sm font-semibold transition-colors flex items-center ${
                  isHomeActive
                    ? 'text-[#113932] dark:text-[#48A996] font-bold'
                    : 'text-[#525855] dark:text-[#A6B0AC] hover:text-[#181A18] dark:hover:text-[#F6F4EF]'
                }`}
              >
                <span>{t('nav.home')}</span>
                {isHomeActive && (
                  <span className="absolute bottom-0 inset-x-2 h-[2.5px] bg-[#D95D39] dark:bg-[#E56B47] rounded-t-full" />
                )}
              </Link>

              {/* Dynamic Category Links */}
              {categories.slice(0, 7).map((cat) => {
                const isActive = activeCategoryId === String(cat.id);

                return (
                  <Link
                    key={cat.id}
                    to={`/?category=${cat.id}`}
                    className={`relative hidden md:inline-flex items-center px-3 py-3 text-xs sm:text-sm whitespace-nowrap transition-colors ${
                      isActive
                        ? 'text-[#113932] dark:text-[#48A996] font-bold'
                        : 'text-[#525855] dark:text-[#A6B0AC] hover:text-[#181A18] dark:hover:text-[#F6F4EF] font-medium'
                    }`}
                  >
                    <span>{isRTL ? cat.nameAr || cat.name : cat.nameEn || cat.name}</span>
                    {isActive && (
                      <span className="absolute bottom-0 inset-x-2 h-[2.5px] bg-[#D95D39] dark:bg-[#E56B47] rounded-t-full" />
                    )}
                  </Link>
                );
              })}
            </div>

            {/* RTL Left (End): Today's Deals Terracotta Pill & Orders */}
            <div className="hidden sm:flex items-center gap-3 flex-shrink-0 py-1.5">
              <Link
                to="/?hasDiscount=true"
                className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  isDealsActive
                    ? 'bg-[#D95D39] dark:bg-[#E56B47] text-white shadow-sm'
                    : 'bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] hover:opacity-90'
                }`}
              >
                <Percent className="w-3.5 h-3.5" />
                <span>{isRTL ? 'عروض اليوم' : "Today's Deals"}</span>
              </Link>

              {/* Orders Quick Link (when authenticated Buyer) */}
              {isAuthenticated && (
                <Link
                  to="/orders"
                  className={`relative hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors ${
                    location.pathname === '/orders'
                      ? 'text-[#113932] dark:text-[#48A996] font-bold'
                      : 'text-[#525855] dark:text-[#A6B0AC] hover:text-[#181A18] dark:hover:text-[#F6F4EF]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5 text-[#525855] dark:text-[#A6B0AC]" />
                  <span>{t('nav.orders')}</span>
                  {location.pathname === '/orders' && (
                    <span className="absolute bottom-0 inset-x-2 h-[2.5px] bg-[#D95D39] dark:bg-[#E56B47] rounded-t-full" />
                  )}
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}

      {/* =========================================================================
          MOBILE RESPONSIVE DRAWER
          Matches the clean warm off-white and pure white palette on smartphones
          ========================================================================= */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#F6F4EF] border-b border-[#E4E1D8] px-4 py-4 space-y-4 animate-in fade-in duration-150 shadow-lg">
          {isShoppingMode && (
            <>
              {/* Mobile Search Bar */}
              <div className="w-full">
                <SmartSearchBar
                  categories={categories}
                  onSearch={() => setMobileMenuOpen(false)}
                />
              </div>

              {/* Quick Nav Links */}
              <div className="bg-white rounded-2xl border border-[#E4E1D8] p-2 space-y-1">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                    isHomeActive
                      ? 'bg-[#DCE7E3] text-[#113932]'
                      : 'text-[#181A18] hover:bg-[#F6F4EF]'
                  }`}
                >
                  <span>{t('nav.home')}</span>
                </Link>

                <Link
                  to="/categories"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#113932] hover:bg-[#DCE7E3]"
                >
                  <Grid className="w-4 h-4 text-[#D95D39]" />
                  <span>{t('nav.categories')}</span>
                </Link>

                <Link
                  to="/?hasDiscount=true"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#113932] hover:bg-[#DCE7E3]"
                >
                  <Flame className="w-4 h-4 text-[#113932]" />
                  <span>{isRTL ? 'عروض وتخفيضات اليوم' : "Today's Deals"}</span>
                </Link>
              </div>

              {/* Categories Grid (Mobile) */}
              {categories.length > 0 && (
                <div className="bg-white rounded-2xl border border-[#E4E1D8] p-3">
                  <p className="text-[11px] font-bold text-[#525855] uppercase tracking-wider mb-2">
                    {isRTL ? 'تسوق حسب القسم' : 'Browse Categories'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {categories.slice(0, 6).map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/?category=${cat.id}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-xs text-[#181A18] hover:text-[#113932] hover:bg-[#F6F4EF] p-2 rounded-lg font-medium truncate"
                      >
                        {isRTL ? cat.nameAr || cat.name : cat.nameEn || cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* User Account / Navigation Links */}
          <div className="bg-white rounded-2xl border border-[#E4E1D8] p-2 space-y-1">
            {isAuthenticated ? (
              <>
                {isShoppingMode && (
                  <>
                    <Link
                      to="/orders"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-[#181A18] hover:bg-[#F6F4EF]"
                    >
                      <Package className="w-4 h-4 text-[#525855]" />
                      <span>{t('nav.orders')}</span>
                    </Link>
                    <Link
                      to="/wishlist"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm text-[#181A18] hover:bg-[#F6F4EF]"
                    >
                      <div className="flex items-center gap-2">
                        <Heart className="w-4 h-4 text-[#113932]" />
                        <span>{t('wishlist.title')}</span>
                      </div>
                      {wishlistCount > 0 && (
                        <span className="bg-[#113932] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {wishlistCount}
                        </span>
                      )}
                    </Link>
                  </>
                )}

                {userRole === 'Seller' && (
                  <>
                    <Link
                      to="/seller/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#113932] bg-[#DCE7E3]"
                    >
                      <Store className="w-4 h-4 text-[#113932]" />
                      <span>{t('nav.sellerDashboard')}</span>
                    </Link>
                    <Link
                      to="/seller/products"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-[#181A18] hover:bg-[#F6F4EF]"
                    >
                      <Package className="w-4 h-4 text-[#525855]" />
                      <span>{t('seller.myProducts')}</span>
                    </Link>
                    <Link
                      to="/seller/shipments"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-[#181A18] hover:bg-[#F6F4EF]"
                    >
                      <Truck className="w-4 h-4 text-[#525855]" />
                      <span>{t('seller.shipments')}</span>
                    </Link>
                    <Link
                      to="/seller/returns"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-[#181A18] hover:bg-[#F6F4EF]"
                    >
                      <RotateCcw className="w-4 h-4 text-[#525855]" />
                      <span>{t('seller.returnRequests')}</span>
                    </Link>
                  </>
                )}

                {userRole === 'Admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#113932] bg-[#DCE7E3]"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#113932]" />
                    <span>{t('nav.adminPortal')}</span>
                  </Link>
                )}

                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-[#181A18] hover:bg-[#F6F4EF]"
                >
                  <User className="w-4 h-4 text-[#525855]" />
                  <span>{t('nav.profile')}</span>
                </Link>

                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                    navigate(isStorefrontEnabled ? '/' : '/login');
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#113932] hover:bg-[#DCE7E3] text-start"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('nav.logout')}</span>
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 p-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2.5 bg-[#F6F4EF] border border-[#E4E1D8] rounded-xl text-[#181A18] font-bold text-xs"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2.5 bg-[#113932] hover:bg-[#0C2924] rounded-xl text-white font-bold text-xs shadow-sm shadow-[#113932]/25"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
