import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Tag,
  Plus,
  AlertCircle,
  Copy,
  Check,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { getMyCoupons, createCoupon } from '../../api/couponsApi';
import { fetchSafeAppConfig } from '../../api/configApi';
import { formatCurrency } from '../../utils/currency';

export default function SellerCouponsPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const codeInputRef = useRef(null);

  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'active' | 'expired'
  const [searchQuery, setSearchQuery] = useState('');

  // Feature Flag & Feedback State
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [isFeatureDisabled, setIsFeatureDisabled] = useState(false);
  const [configChecked, setConfigChecked] = useState(false);

  // Quick Create Form State
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('Percentage'); // 'Percentage' | 'FixedAmount'
  const [discountValue, setDiscountValue] = useState('15');
  const [minOrderSubtotal, setMinOrderSubtotal] = useState('500');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('250');
  const [maxUsage, setMaxUsage] = useState('100');
  const [perUserLimit, setPerUserLimit] = useState('1');
  const [expiresAt, setExpiresAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });

  const fetchCoupons = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyCoupons();
      setCoupons(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load seller coupons', err);
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSafeAppConfig()
      .then((cfg) => {
        setConfigChecked(true);
        if (!cfg.couponsEnabled) {
          setIsFeatureDisabled(true);
          setLoading(false);
        } else {
          fetchCoupons();
        }
      })
      .catch(() => {
        setConfigChecked(true);
        fetchCoupons();
      });
  }, []);

  const isExpired = (expDate) => {
    if (!expDate) return false;
    return new Date(expDate).getTime() < Date.now();
  };

  const handleGenerateCode = () => {
    const prefixes = ['EGY', 'SAVE', 'SHOP', 'DEAL', 'VIP'];
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const num = Math.floor(10 + Math.random() * 89);
    setCode(`${p}${num}`);
    codeInputRef.current?.focus();
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (creating) return;
    setFormError(null);
    setFormSuccess(null);

    if (!code.trim()) {
      setFormError(
        isRTL ? 'يرجى كتابة رمز الكوبون' : 'Please provide a coupon code'
      );
      return;
    }

    const val = Number(discountValue);
    if (!val || val <= 0) {
      setFormError(
        isRTL
          ? 'قيمة الخصم يجب أن تكون أكبر من صفر'
          : 'Discount value must be greater than zero'
      );
      return;
    }

    if (discountType === 'Percentage' && (val < 1 || val > 99)) {
      setFormError(
        isRTL
          ? 'نسبة الخصم يجب أن تكون بين 1% و 99%'
          : 'Percentage discount must be between 1% and 99%'
      );
      return;
    }

    try {
      setCreating(true);
      const payload = {
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: val,
        minOrderSubtotal: Number(minOrderSubtotal) || 0,
        maxDiscountAmount:
          discountType === 'Percentage' && maxDiscountAmount
            ? Number(maxDiscountAmount)
            : null,
        maxUsage: Number(maxUsage) || 100,
        perUserLimit: Number(perUserLimit) || 1,
        expiresAt: new Date(expiresAt).toISOString(),
      };

      await createCoupon(payload);
      setFormSuccess(
        isRTL ? 'تم إنشاء وتفعيل الكوبون بنجاح' : 'Coupon created and activated'
      );
      setCode('');
      setDiscountValue('15');
      setMinOrderSubtotal('500');
      setMaxDiscountAmount('250');
      await fetchCoupons();
    } catch (err) {
      console.error('Failed to create coupon', err);
      setFormError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          t('common.error')
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCopyCode = (cCode) => {
    navigator.clipboard.writeText(cCode).catch(() => {});
    setCopiedCode(cCode);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const stats = useMemo(() => {
    const active = coupons.filter((c) => !isExpired(c.expiresAt)).length;
    const expired = coupons.length - active;
    const totalUsed = coupons.reduce((sum, c) => sum + (Number(c.usedCount) || 0), 0);
    const totalCap = coupons.reduce((sum, c) => sum + (Number(c.maxUsage) || 0), 0);
    return { active, expired, totalUsed, totalCap };
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return coupons.filter((c) => {
      const exp = isExpired(c.expiresAt);
      if (activeFilter === 'active' && exp) return false;
      if (activeFilter === 'expired' && !exp) return false;
      if (!q) return true;
      return String(c.code || '').toLowerCase().includes(q);
    });
  }, [coupons, activeFilter, searchQuery]);

  if (configChecked && isFeatureDisabled) {
    return (
      <div
        className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-8 sm:p-10 border border-[#113932]/10 dark:border-[#2A332F] text-center max-w-xl mx-auto space-y-4 my-8 shadow-sm"
        role="alert"
        aria-live="polite"
      >
        <div className="w-16 h-16 rounded-2xl bg-[#FDF2EE] dark:bg-[#321F1A] text-[#D95D39] dark:text-[#E56B47] flex items-center justify-center mx-auto">
          <Tag className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-black text-[#111413] dark:text-[#F6F4EF]">
          {isRTL
            ? 'ميزة كوبونات الخصم معطلة حالياً'
            : 'Coupons feature is currently disabled'}
        </h2>
        <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] leading-relaxed">
          {isRTL
            ? 'إنشاء واستخدام كوبونات الخصم معطل حالياً وفقاً لسياسات المنصة (Features:EnableCoupons=false).'
            : 'Coupon generation and redemption is currently disabled per platform policy.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? 'الكوبونات والعروض' : 'Coupons & Promotions'}
          </h1>
          <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-1">
            {isRTL
              ? 'أنشئ وأدر أكواد الخصم لزيادة مبيعات متجرك'
              : 'Create and manage discount codes to grow your store sales'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isRTL ? 'ابحث بكود الكوبون...' : 'Search coupon code...'}
              className="w-full rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] ps-10 pe-4 py-2 text-xs text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
            />
          </div>

          <button
            type="button"
            onClick={() => codeInputRef.current?.focus()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] text-xs font-extrabold shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isRTL ? 'إنشاء كوبون جديد' : 'New Coupon'}</span>
          </button>

          <button
            type="button"
            onClick={fetchCoupons}
            className="p-2 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996]"
            title={t('common.refresh')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'الكوبونات النشطة' : 'Active Coupons'}
          </p>
          <p className="text-3xl font-black text-[#111413] dark:text-[#F6F4EF] mt-2">
            {isRTL ? `${stats.active} كوبونات` : `${stats.active} Active`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'إجمالي مرات الاستخدام' : 'Total Redemptions'}
          </p>
          <p className="text-3xl font-black text-[#111413] dark:text-[#F6F4EF] mt-2">
            {isRTL ? `${stats.totalUsed} مرة` : `${stats.totalUsed} Uses`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'السعة الإجمالية للاستخدام' : 'Total Usage Limit'}
          </p>
          <p className="text-3xl font-black text-[#113932] dark:text-[#48A996] mt-2">
            {stats.totalCap}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2-Column Workspace: Coupons List + Quick Create Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Coupons List Card (7/8 cols) */}
        <section className="lg:col-span-7 xl:col-span-8 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm space-y-4">
          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#113932]/10 dark:border-[#2A332F]">
            {[
              { key: 'all', label: isRTL ? `الكل (${coupons.length})` : `All (${coupons.length})` },
              { key: 'active', label: isRTL ? `نشط (${stats.active})` : `Active (${stats.active})` },
              { key: 'expired', label: isRTL ? `منتهي (${stats.expired})` : `Expired (${stats.expired})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                  activeFilter === tab.key
                    ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF]'
                    : 'bg-[#F6F4EF] dark:bg-[#141918] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-20 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] animate-pulse"
                />
              ))}
            </div>
          ) : filteredCoupons.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Tag className="w-10 h-10 text-[#6E7874] mx-auto opacity-50" />
              <p className="text-sm font-black text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'لا توجد كوبونات مطابقة' : 'No coupons found'}
              </p>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC]">
                {isRTL
                  ? 'استخدم نموذج «إنشاء كوبون سريع» لإضافة أول كود خصم لمتجرك.'
                  : 'Use the Quick Create form to add your first store promo code.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#113932]/10 dark:divide-[#2A332F]">
              {filteredCoupons.map((coupon) => {
                const expired = isExpired(coupon.expiresAt);
                const isPercent = coupon.discountType === 'Percentage';
                const used = Number(coupon.usedCount) || 0;
                const max = Math.max(1, Number(coupon.maxUsage) || 100);
                const pct = Math.min(100, Math.round((used / max) * 100));

                const codeBadgeCls = expired
                  ? 'bg-[#F6F4EF] dark:bg-[#141918] border border-dashed border-[#6E7874]/40 text-[#6E7874]'
                  : isPercent
                  ? 'bg-[#FDF2EE] dark:bg-[#321F1A] border border-dashed border-[#D95D39] dark:border-[#E56B47] text-[#C85A38] dark:text-[#F28C6E]'
                  : 'bg-[#DCE7E3] dark:bg-[#1B2D29] border border-dashed border-[#113932] dark:border-[#48A996] text-[#113932] dark:text-[#48A996]';

                return (
                  <div
                    key={coupon.id}
                    className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      expired ? 'opacity-65' : ''
                    }`}
                  >
                    {/* Code Badge + Rule Summary */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`px-3 py-1.5 rounded-xl font-mono font-black text-xs tracking-wider shrink-0 ${codeBadgeCls}`}
                      >
                        {coupon.code}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-[#111413] dark:text-[#F6F4EF] truncate">
                          {isPercent
                            ? isRTL
                              ? `خصم ${coupon.discountValue}% على الطلب`
                              : `${coupon.discountValue}% Off Order`
                            : isRTL
                            ? `خصم فوري ${formatCurrency(coupon.discountValue)}`
                            : `${formatCurrency(coupon.discountValue)} Instant Off`}
                        </p>
                        <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                          {isRTL
                            ? `حد أدنى ${formatCurrency(coupon.minOrderSubtotal || 0)} • ينتهي ${
                                coupon.expiresAt
                                  ? new Date(coupon.expiresAt).toLocaleDateString('ar-EG')
                                  : '—'
                              }`
                            : `Min ${formatCurrency(coupon.minOrderSubtotal || 0)} • Expires ${
                                coupon.expiresAt
                                  ? new Date(coupon.expiresAt).toLocaleDateString('en-US')
                                  : '—'
                              }`}
                        </p>
                      </div>
                    </div>

                    {/* Usage Progress + Copy Button */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-28">
                        <div className="h-1.5 rounded-full bg-[#DCE7E3] dark:bg-[#2A332F] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 75
                                ? 'bg-[#D95D39] dark:bg-[#E56B47]'
                                : 'bg-[#113932] dark:bg-[#48A996]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[10px] font-bold text-[#6E7874] dark:text-[#A6B0AC] mt-1 text-center">
                          {used} / {max} {isRTL ? 'استخدام' : 'used'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyCode(coupon.code)}
                        className="p-2 rounded-xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996] transition-colors"
                        title={isRTL ? 'نسخ الكود' : 'Copy Code'}
                      >
                        {copiedCode === coupon.code ? (
                          <Check className="w-4 h-4 text-[#113932] dark:text-[#48A996]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Quick Create Coupon Card (4/5 cols) */}
        <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm space-y-4">
          <h2 className="text-base font-black text-[#111413] dark:text-[#F6F4EF]">
            {isRTL ? 'إنشاء كوبون سريع' : 'Quick Create Coupon'}
          </h2>

          {formError && (
            <div className="p-3 rounded-2xl bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="p-3 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-bold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <form onSubmit={handleCreateCoupon} className="space-y-4">
            {/* Code Input + Auto-generate */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#111413] dark:text-[#F6F4EF]">
                  {isRTL ? 'كود الكوبون' : 'Coupon Code'}
                </label>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isRTL ? 'توليد تلقائي' : 'Auto Generate'}</span>
                </button>
              </div>
              <input
                ref={codeInputRef}
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SPRING15"
                className="w-full h-11 px-4 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] font-mono text-sm font-black uppercase tracking-wider text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
              />
            </div>

            {/* Discount Type Segmented Switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F]">
              <button
                type="button"
                onClick={() => setDiscountType('Percentage')}
                className={`py-2 rounded-full text-xs font-extrabold transition-colors ${
                  discountType === 'Percentage'
                    ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-xs'
                    : 'text-[#5C6662] dark:text-[#A6B0AC]'
                }`}
              >
                {isRTL ? 'نسبة مئوية %' : 'Percentage %'}
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('FixedAmount')}
                className={`py-2 rounded-full text-xs font-extrabold transition-colors ${
                  discountType === 'FixedAmount'
                    ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-xs'
                    : 'text-[#5C6662] dark:text-[#A6B0AC]'
                }`}
              >
                {isRTL ? 'مبلغ ثابت ج.م' : 'Fixed EGP'}
              </button>
            </div>

            {/* 2x2 Numeric Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#6E7874] dark:text-[#A6B0AC] mb-1">
                  {isRTL ? 'قيمة الخصم:' : 'Value:'}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={discountType === 'Percentage' ? '99' : undefined}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6E7874] dark:text-[#A6B0AC] mb-1">
                  {isRTL ? 'الحد الأدنى (ج.م):' : 'Min Order (EGP):'}
                </label>
                <input
                  type="number"
                  min="0"
                  value={minOrderSubtotal}
                  onChange={(e) => setMinOrderSubtotal(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6E7874] dark:text-[#A6B0AC] mb-1">
                  {isRTL ? 'أقصى استخدام:' : 'Max Uses:'}
                </label>
                <input
                  type="number"
                  min="1"
                  value={maxUsage}
                  onChange={(e) => setMaxUsage(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#6E7874] dark:text-[#A6B0AC] mb-1">
                  {isRTL ? 'تاريخ الانتهاء:' : 'Expires:'}
                </label>
                <input
                  type="date"
                  required
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs font-bold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996]"
                />
              </div>
            </div>

            {discountType === 'Percentage' && (
              <div>
                <label className="block text-[11px] font-bold text-[#6E7874] dark:text-[#A6B0AC] mb-1">
                  {isRTL ? 'أقصى مبلغ للخصم (ج.م - اختياري):' : 'Max Discount Cap (EGP):'}
                </label>
                <input
                  type="number"
                  min="1"
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full py-3 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-black text-xs sm:text-sm shadow-sm transition-colors disabled:opacity-50"
            >
              {creating
                ? t('common.loading')
                : isRTL
                ? 'حفظ وتفعيل الكوبون'
                : 'Save & Activate Coupon'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
