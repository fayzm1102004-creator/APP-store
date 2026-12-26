import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  TrendingUp,
  DollarSign,
  PackageCheck,
  RotateCcw,
  AlertTriangle,
  Package,
  Truck,
  Plus,
  ArrowUpRight,
  Sparkles,
  Edit3,
  CheckCircle,
  X,
  Wallet,
  ExternalLink,
  Store,
  Calendar,
  Layers,
  Award,
} from 'lucide-react';
import { getSellerDashboard } from '../../api/usersApi';
import { quickUpdateProductStock } from '../../api/productsApi';
import { fetchSafeAppConfig } from '../../api/configApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl, handleImageError } from '../../utils/imageUrl';

// Reusable Dashboard Design System Components
import MetricCard from '../../components/dashboard/MetricCard';
import SalesTrendChart from '../../components/dashboard/SalesTrendChart';
import OrderDistributionDonut from '../../components/dashboard/OrderDistributionDonut';
import ActionCenter from '../../components/dashboard/ActionCenter';
import RecentShipmentsTable from '../../components/dashboard/RecentShipmentsTable';

export default function SellerDashboardPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const restockSectionRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState(null);
  const [appConfig, setAppConfig] = useState(null);
  const [timeFilter, setTimeFilter] = useState('month'); // 'today' | 'month' | 'all'

  // Quick Restock Inline & Modal State
  const [inlineLoadingId, setInlineLoadingId] = useState(null);
  const [modalProduct, setModalProduct] = useState(null);
  const [customStock, setCustomStock] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [modalSaving, setModalSaving] = useState(false);
  const [actionSuccessMsg, setActionSuccessMsg] = useState(null);

  const fetchDashboard = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [dashRes, cfg] = await Promise.all([
        getSellerDashboard(),
        fetchSafeAppConfig().catch(() => null),
      ]);
      setDashboard(dashRes.data);
      if (cfg) setAppConfig(cfg);
    } catch (err) {
      console.error('Failed to load seller dashboard', err);
      setError(
        isRTL
          ? 'تعذر تحميل بيانات لوحة تحكم التاجر، يرجى المحاولة لاحقاً'
          : 'Failed to load seller dashboard. Please retry.'
      );
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [isRTL]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // 2-Second Quick Restock (+5 or +10)
  const handleQuickAddStock = async (productId, currentStock, increment) => {
    if (inlineLoadingId != null) return;
    setInlineLoadingId(productId);
    setActionSuccessMsg(null);
    try {
      const newStock = Math.max(0, (currentStock || 0) + increment);
      await quickUpdateProductStock(productId, { stock: newStock });
      setActionSuccessMsg(
        isRTL
          ? `تمت إضافة +${increment} قطع إلى المخزون بنجاح!`
          : `Added +${increment} units to stock successfully!`
      );
      await fetchDashboard(true);
      setTimeout(() => setActionSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Quick stock update failed', err);
      alert(isRTL ? 'تعذر تحديث المخزون' : 'Failed to update stock');
    } finally {
      setInlineLoadingId(null);
    }
  };

  // Open Custom Restock & Price Modal
  const openCustomModal = (product) => {
    setModalProduct(product);
    setCustomStock(String(product.currentStock ?? product.stock ?? 0));
    setCustomPrice(String(product.price ?? ''));
  };

  const handleSaveCustomStockPrice = async (e) => {
    e.preventDefault();
    if (modalSaving || !modalProduct) return;

    const parsedStock = parseInt(customStock, 10);
    const parsedPrice = parseFloat(customPrice);

    if (isNaN(parsedStock) || parsedStock < 0) {
      alert(isRTL ? 'يرجى إدخال كمية مخزون صحيحة (صفر أو أكثر)' : 'Invalid stock count');
      return;
    }

    setModalSaving(true);
    try {
      const payload = { stock: parsedStock };
      if (!isNaN(parsedPrice) && parsedPrice > 0) {
        payload.price = parsedPrice;
      }

      await quickUpdateProductStock(modalProduct.productId || modalProduct.id, payload);
      setModalProduct(null);
      setActionSuccessMsg(
        isRTL
          ? 'تم تحديث بيانات المخزون وسعر البيع بنجاح!'
          : 'Stock quantity and price updated successfully!'
      );
      await fetchDashboard(true);
      setTimeout(() => setActionSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Custom stock update failed', err);
      alert(isRTL ? 'تعذر تحديث بيانات المنتج' : 'Failed to update product');
    } finally {
      setModalSaving(false);
    }
  };

  const scrollToRestock = () => {
    if (restockSectionRef.current) {
      restockSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Loading State Skeleton
  if (loading && !dashboard) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 bg-white rounded-2xl border border-[#E4E1D8]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-32 bg-white rounded-2xl border border-[#E4E1D8]" />
          <div className="h-32 bg-white rounded-2xl border border-[#E4E1D8]" />
          <div className="h-32 bg-white rounded-2xl border border-[#E4E1D8]" />
          <div className="h-32 bg-white rounded-2xl border border-[#E4E1D8]" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-72 bg-white rounded-2xl border border-[#E4E1D8]" />
          <div className="h-72 bg-white rounded-2xl border border-[#E4E1D8]" />
        </div>
      </div>
    );
  }

  // Error State
  if (error || !dashboard) {
    return (
      <div className="bg-white p-8 rounded-3xl border border-rose-200 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-black text-base text-[#181A18]">
            {isRTL ? 'تعذر تحميل بيانات لوحة التحكم' : 'Failed to load dashboard'}
          </h3>
          <p className="text-xs text-[#525855] mt-1">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => fetchDashboard()}
          className="px-5 py-2.5 bg-[#113932] hover:bg-[#0C2924] text-white rounded-xl text-xs font-bold transition-all"
        >
          {isRTL ? 'إعادة المحاولة' : 'Retry'}
        </button>
      </div>
    );
  }

  const isWalletEnabled = appConfig
    ? Boolean(appConfig.walletEnabled || appConfig.vendorPayoutsEnabled)
    : false;

  return (
    <div className="space-y-6">
      {/* Toast feedback */}
      {actionSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{actionSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccessMsg(null)}
            className="text-emerald-600 hover:text-emerald-800 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          1. COMPACT EXECUTIVE PAGE HEADER & STORE PROFILE STRIP
          Clean, elegant white surface with subtle borders - No dark oversized blocks
          ========================================================================= */}
      <section className="bg-white rounded-2xl p-5 border border-[#E4E1D8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-4">
        {/* Store Title & Origin */}
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#113932]/10 border border-[#113932]/20 text-[#113932] flex items-center justify-center flex-shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-[#181A18] tracking-tight">
                {dashboard.storeName || (isRTL ? 'متجر التاجر المعتمد' : 'Verified Merchant Store')}
              </h2>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {isRTL ? 'نشط وموثق' : 'Active & Verified'}
              </span>
            </div>
            <p className="text-xs text-[#525855] mt-0.5 flex items-center gap-2">
              <span>{isRTL ? `المستودع الرئيسي: ${dashboard.dispatchCity || 'القاهرة'}` : `Dispatch Origin: ${dashboard.dispatchCity || 'Cairo'}`}</span>
              <span className="text-slate-300">•</span>
              <span>{isRTL ? 'ربط مباشر مع بوسطة' : 'Bosta Integrated'}</span>
            </p>
          </div>
        </div>

        {/* Right side: Time Range Filter & Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Time Filter Pills */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F6F4EF] border border-[#E4E1D8] text-xs">
            <button
              type="button"
              onClick={() => setTimeFilter('today')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                timeFilter === 'today'
                  ? 'bg-white text-[#113932] shadow-xs'
                  : 'text-[#525855] hover:text-[#181A18]'
              }`}
            >
              {isRTL ? 'اليوم' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => setTimeFilter('month')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                timeFilter === 'month'
                  ? 'bg-white text-[#113932] shadow-xs'
                  : 'text-[#525855] hover:text-[#181A18]'
              }`}
            >
              {isRTL ? 'هذا الشهر' : 'This Month'}
            </button>
            <button
              type="button"
              onClick={() => setTimeFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                timeFilter === 'all'
                  ? 'bg-white text-[#113932] shadow-xs'
                  : 'text-[#525855] hover:text-[#181A18]'
              }`}
            >
              {isRTL ? 'الكل' : 'All Time'}
            </button>
          </div>

          {/* Refresh Action */}
          <button
            type="button"
            onClick={() => fetchDashboard(true)}
            disabled={isRefreshing}
            className="p-2.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] hover:bg-slate-100 text-[#525855] hover:text-[#181A18] transition-colors disabled:opacity-50"
            title={isRTL ? 'تحديث البيانات' : 'Refresh Dashboard'}
          >
            <RotateCcw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#113932]' : ''}`} />
          </button>

          {/* View Public Storefront Link */}
          {dashboard.sellerId && (
            <Link
              to={`/store/${dashboard.sellerId}`}
              target="_blank"
              rel="noreferrer"
              className="p-2.5 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] hover:bg-slate-100 text-[#525855] hover:text-[#181A18] transition-colors"
              title={isRTL ? 'عرض صفحة المتجر للمشترين' : 'View Public Storefront'}
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          )}

          {/* Wallet Link (Feature Gated) */}
          {isWalletEnabled && (
            <Link
              to="/seller/wallet"
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5"
            >
              <Wallet className="w-4 h-4" />
              <span>{isRTL ? 'المحفظة والأرباح' : 'Wallet'}</span>
            </Link>
          )}
        </div>
      </section>

      {/* =========================================================================
          2. CURATED 4-COLUMN EXECUTIVE KPI CARDS
          ========================================================================= */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Sales */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {timeFilter === 'today'
              ? isRTL ? 'مبيعات اليوم' : "Today's Sales"
              : isRTL ? 'مبيعات الشهر' : 'Monthly Sales'}
          </span>
          <div className="text-2xl font-black text-[#181A18] dark:text-[#F6F4EF]">
            {formatCurrency(timeFilter === 'today' ? dashboard.todayRevenue : dashboard.monthRevenue)}
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#DCE7E3] dark:bg-[#172E26] text-[#113932] dark:text-[#34B387] text-[11px] font-extrabold">
            {isRTL ? 'نشط' : 'Active'}
          </span>
        </div>

        {/* KPI 2: New / Pending Orders */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'طلبات جديدة' : 'New Orders'}
          </span>
          <div className="text-2xl font-black text-[#181A18] dark:text-[#F6F4EF]">
            {dashboard.pendingHandoverCount || 0}
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] text-[11px] font-extrabold">
            {isRTL ? 'بانتظار التجهيز' : 'Needs Action'}
          </span>
        </div>

        {/* KPI 3: Active Products */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'منتجات نشطة' : 'Active Products'}
          </span>
          <div className="text-2xl font-black text-[#181A18] dark:text-[#F6F4EF]">
            {dashboard.totalProductsCount ?? dashboard.activeProductsCount ?? 0}
          </div>
          <span className="text-[11px] font-semibold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL
              ? `${dashboard.lowStockProductsCount || 0} مخزون منخفض`
              : `${dashboard.lowStockProductsCount || 0} low stock`}
          </span>
        </div>

        {/* KPI 4: Delivery Success Rate */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'نسبة نجاح التوصيل' : 'Delivery Rate'}
          </span>
          <div className="text-2xl font-black text-[#181A18] dark:text-[#F6F4EF] flex items-center gap-1.5">
            <Award className="w-5 h-5 text-[#EAB348]" />
            <span>{Number(dashboard.deliverySuccessRate || 100).toFixed(0)}%</span>
          </div>
          <span className="text-[11px] font-semibold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL
              ? `${dashboard.deliveredOrdersCount || 0} شحنة مكتملة`
              : `${dashboard.deliveredOrdersCount || 0} delivered`}
          </span>
        </div>
      </section>

      {/* =========================================================================
          3. SALES ANALYTICS + DEEP FOREST HERO BALANCE / COD CARD
          ========================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <SalesTrendChart
            todayRevenue={dashboard.todayRevenue}
            monthRevenue={dashboard.monthRevenue}
            recentShipments={dashboard.recentShipments}
            isRTL={isRTL}
          />
        </div>

        {/* Deep Forest Green Hero Balance / COD Card (#113932) */}
        <div className="lg:col-span-4 rounded-3xl bg-[#113932] border border-[#1F544A] p-6 text-[#F6F4EF] flex flex-col justify-between shadow-lg relative overflow-hidden">
          <div className="absolute -bottom-16 -end-16 w-44 h-44 rounded-full border-[28px] border-white/[0.04] pointer-events-none" />

          <div className="space-y-4 relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#DCE7E3]/80">
                {isWalletEnabled
                  ? isRTL ? 'الرصيد القابل للسحب' : 'Available Balance'
                  : isRTL ? 'مستحقات قيد التحصيل (COD)' : 'Pending COD'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold text-[#DCE7E3]">
                {isWalletEnabled
                  ? isRTL ? 'إنستاباي • بنك' : 'InstaPay • Bank'
                  : isRTL ? 'بوسطة Express' : 'Bosta Express'}
              </span>
            </div>

            <div className="text-3xl sm:text-4xl font-black text-white">
              {formatCurrency(
                isWalletEnabled
                  ? dashboard.availableBalance ?? dashboard.monthRevenue ?? 0
                  : dashboard.pendingClearanceAmount ?? 0
              )}
            </div>

            <p className="text-xs text-[#DCE7E3]/75">
              {isRTL
                ? `معلّق قيد التسليم: ${formatCurrency(dashboard.pendingClearanceAmount || 0)}`
                : `Pending clearance: ${formatCurrency(dashboard.pendingClearanceAmount || 0)}`}
            </p>
          </div>

          <Link
            to={isWalletEnabled ? '/seller/wallet' : '/seller/shipments'}
            className="mt-6 w-full h-11 rounded-xl bg-[#D95D39] hover:bg-[#BF4B29] dark:bg-[#E56B47] dark:hover:bg-[#ED7E5D] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] relative z-10"
          >
            {isWalletEnabled ? (
              <>
                <Wallet className="w-4 h-4" />
                <span>{isRTL ? 'سحب الأرباح' : 'Withdraw Earnings'}</span>
              </>
            ) : (
              <>
                <Truck className="w-4 h-4" />
                <span>{isRTL ? 'إدارة الشحنات' : 'Manage Shipments'}</span>
              </>
            )}
          </Link>
        </div>
      </section>

      {/* =========================================================================
          4. OPERATIONAL ACTION CENTER (To-Do Hub)
          ========================================================================= */}
      <section>
        <ActionCenter
          pendingHandoverCount={dashboard.pendingHandoverCount}
          lowStockProductsCount={dashboard.lowStockProductsCount}
          outOfStockProductsCount={dashboard.outOfStockProductsCount}
          dispatchCity={dashboard.dispatchCity}
          onScrollToRestock={scrollToRestock}
          isRTL={isRTL}
        />
      </section>

      {/* =========================================================================
          5. RECENT SHIPMENTS & ORDER MANAGEMENT PREVIEW
          ========================================================================= */}
      <section>
        <RecentShipmentsTable
          shipments={dashboard.recentShipments || []}
          isRTL={isRTL}
        />
      </section>

      {/* =========================================================================
          6. INVENTORY HEALTH & 2-SECOND QUICK RESTOCK WIDGET
          ========================================================================= */}
      <section
        ref={restockSectionRef}
        className="bg-white rounded-2xl p-5 border border-[#E4E1D8] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E1D8]/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#113932]/10 text-[#113932] flex items-center justify-center">
              <Package className="w-4 h-4 text-[#113932]" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-[#181A18]">
                {isRTL ? 'أداة التجديد السريع للمخزون (2-Second Quick Restock)' : '2-Second Quick Restock Tool'}
              </h3>
              <p className="text-[11px] text-[#525855]">
                {isRTL
                  ? 'زد كمية المنتجات التي قاربت على النفاد بنقرة واحدة (+5 أو +10) لتفادي نفاذ المنتجات من المتجر'
                  : 'Instantly restock low items (+5 or +10) in 2 seconds with a single click'}
              </p>
            </div>
          </div>
          <Link
            to="/seller/products"
            className="text-xs font-bold text-[#113932] hover:underline"
          >
            {isRTL ? 'إدارة جميع المنتجات' : 'View all products'}
          </Link>
        </div>

        {dashboard.lowStockAlerts && dashboard.lowStockAlerts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {dashboard.lowStockAlerts.map((prod) => {
              const img = prod.imageUrl ? getImageUrl(prod.imageUrl) : null;
              const isUpdating = inlineLoadingId === prod.productId;

              return (
                <div
                  key={`low-stock-${prod.productId}`}
                  className="bg-[#F6F4EF] rounded-xl p-3.5 border border-[#E4E1D8] flex items-center justify-between gap-3 hover:border-slate-300 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#E4E1D8] overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {img ? (
                        <img
                          src={img}
                          alt=""
                          onError={handleImageError}
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <Package className="w-6 h-6 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-xs text-[#181A18] block truncate" title={prod.name}>
                        {prod.name}
                      </span>
                      <div className="flex items-center gap-2 text-[11px] mt-0.5">
                        <span className="font-black text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded">
                          {isRTL ? `المتبقي: ${prod.currentStock} قطع` : `Stock: ${prod.currentStock}`}
                        </span>
                        <span className="text-[#525855] font-medium">{formatCurrency(prod.price)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Action Buttons (+5, +10, Custom) */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => handleQuickAddStock(prod.productId, prod.currentStock, 5)}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-lg transition-transform active:scale-95 disabled:opacity-50"
                      title={isRTL ? 'إضافة 5 قطع فوراً' : 'Add 5 units'}
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => handleQuickAddStock(prod.productId, prod.currentStock, 10)}
                      className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-lg transition-transform active:scale-95 disabled:opacity-50"
                      title={isRTL ? 'إضافة 10 قطع فوراً' : 'Add 10 units'}
                    >
                      +10
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => openCustomModal(prod)}
                      className="p-1.5 bg-white border border-[#E4E1D8] hover:bg-slate-100 text-slate-700 rounded-lg transition-colors"
                      title={isRTL ? 'تعديل السعر والمخزون' : 'Edit stock & price'}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-7 text-xs text-[#525855] bg-[#F6F4EF] rounded-xl border border-dashed border-[#E4E1D8] space-y-1">
            <CheckCircle className="w-6 h-6 text-emerald-600 mx-auto" />
            <p className="font-bold text-[#181A18]">
              {isRTL ? 'حالة المخزون ممتازة!' : 'Stock levels healthy!'}
            </p>
            <p className="text-[11px] text-[#525855]">
              {isRTL ? 'جميع منتجاتك متوفرة بكميات وفيرة ولا توجد تنبيهات نقص حالياً' : 'All products have adequate stock levels right now'}
            </p>
          </div>
        )}
      </section>

      {/* =========================================================================
          7. TOP SELLING PRODUCTS LEADERBOARD
          ========================================================================= */}
      <section className="bg-white rounded-2xl p-5 border border-[#E4E1D8] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E1D8]/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#D95D39]/15 text-[#D95D39] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-[#181A18]">
                {isRTL ? 'المنتجات الأكثر مبيعاً (Top Sellers)' : 'Top Selling Products'}
              </h3>
              <p className="text-[11px] text-[#525855]">
                {isRTL ? 'ترتيب المنتجات الأعلى تحقيقاً للمبيعات والإيرادات' : 'Ranked by units sold and revenue contribution'}
              </p>
            </div>
          </div>

          <Link
            to="/seller/products"
            className="text-xs font-bold text-[#113932] hover:underline"
          >
            {isRTL ? 'عرض الكتالوج' : 'View Catalog'}
          </Link>
        </div>

        {dashboard.topSellingProducts && dashboard.topSellingProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#F6F4EF] text-[#525855] font-bold border-b border-[#E4E1D8]">
                <tr>
                  <th className="py-3 px-3.5 text-start">{isRTL ? 'المنتج' : 'Product'}</th>
                  <th className="py-3 px-3.5 text-start">{isRTL ? 'القطع المباعة' : 'Units Sold'}</th>
                  <th className="py-3 px-3.5 text-start">{isRTL ? 'إجمالي الإيرادات' : 'Revenue'}</th>
                  <th className="py-3 px-3.5 text-start">{isRTL ? 'المخزون المتبقي' : 'Stock'}</th>
                  <th className="py-3 px-3.5 text-center">{isRTL ? 'تجديد فوري' : 'Restock'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1D8]/60">
                {dashboard.topSellingProducts.map((p, idx) => {
                  const img = p.imageUrl ? getImageUrl(p.imageUrl) : null;
                  return (
                    <tr key={`top-prod-${p.productId || idx}`} className="hover:bg-[#F6F4EF]/60 transition-colors">
                      <td className="py-3.5 px-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-[11px] ${
                              idx === 0
                                ? 'bg-[#D95D39] text-white shadow-xs'
                                : idx === 1
                                ? 'bg-slate-300 text-slate-800'
                                : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="w-10 h-10 rounded-xl bg-white border border-[#E4E1D8] overflow-hidden flex-shrink-0 flex items-center justify-center">
                            {img ? (
                              <img
                                src={img}
                                alt=""
                                onError={handleImageError}
                                className="w-full h-full object-contain p-0.5"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-slate-300" />
                            )}
                          </div>
                          <span className="font-extrabold text-[#181A18] truncate max-w-xs">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3.5 font-bold text-[#181A18]">
                        {p.unitsSold} {isRTL ? 'قطعة' : 'units'}
                      </td>
                      <td className="py-3.5 px-3.5 font-black text-emerald-700">
                        {formatCurrency(p.revenue)}
                      </td>
                      <td className="py-3.5 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-black text-[11px] ${
                            p.currentStock <= 5
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {p.currentStock} {isRTL ? 'قطع' : 'units'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleQuickAddStock(p.productId, p.currentStock, 10)}
                          className="px-3 py-1.5 bg-[#113932] hover:bg-[#0C2924] text-white rounded-lg font-bold text-xs shadow-xs transition-all active:scale-95"
                          title={isRTL ? 'إضافة 10 قطع فوراً' : 'Add 10 units'}
                        >
                          +10
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-7 text-xs text-[#525855] bg-[#F6F4EF] rounded-xl border border-dashed border-[#E4E1D8]">
            {isRTL ? 'لا توجد مبيعات مكتملة مسجلة بعد' : 'No completed sales recorded yet'}
          </div>
        )}
      </section>

      {/* =========================================================================
          8. CUSTOM RESTOCK & PRICE MODAL
          ========================================================================= */}
      {modalProduct && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in"
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex justify-between items-center border-b border-[#E4E1D8] pb-3">
              <h3 className="font-black text-sm text-[#181A18]">
                {isRTL ? 'تعديل سريع للمخزون والسعر' : 'Quick Stock & Price Edit'}
              </h3>
              <button
                type="button"
                onClick={() => setModalProduct(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-bold text-[#181A18] truncate">{modalProduct.name}</p>

            <form onSubmit={handleSaveCustomStockPrice} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#525855] mb-1">
                  {isRTL ? 'الكمية في المخزن *' : 'Stock Quantity *'}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={customStock}
                  onChange={(e) => setCustomStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-[#181A18] outline-none font-bold focus:border-[#113932]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#525855] mb-1">
                  {isRTL ? 'سعر البيع (ج.م) *' : 'Selling Price (EGP) *'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-[#181A18] outline-none font-bold focus:border-[#113932]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E1D8]">
                <button
                  type="button"
                  onClick={() => setModalProduct(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#525855] text-xs font-bold rounded-xl"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="px-5 py-2 bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold rounded-xl shadow-xs disabled:opacity-50"
                >
                  {modalSaving
                    ? isRTL ? 'جاري الحفظ...' : 'Saving...'
                    : isRTL ? 'حفظ التعديلات' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
