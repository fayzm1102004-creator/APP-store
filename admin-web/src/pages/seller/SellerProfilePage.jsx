import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import StoreLoader from '../../components/StoreLoader';
import {
  MapPin,
  Phone,
  Building,
  CheckCircle,
  AlertCircle,
  Save,
  ShieldCheck,
  FileText,
  Award,
  Truck,
} from 'lucide-react';
import {
  getMySellerProfile,
  updateMySellerProfile,
  submitSellerKyb,
} from '../../api/usersApi';
import { getDeliveryCities } from '../../api/deliveryApi';
import {
  isValidEgyptianPhone,
  normalizeEgyptianPhone,
} from '../../utils/egyptianPhone';

export default function SellerProfilePage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [dispatchCity, setDispatchCity] = useState('القاهرة');
  const [dispatchAddress, setDispatchAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [commReg, setCommReg] = useState('');
  const [taxCard, setTaxCard] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [kybDoc, setKybDoc] = useState('');
  const [kybStatus, setKybStatus] = useState('Unverified');
  const [kybRejection, setKybRejection] = useState('');
  const [submittingKyb, setSubmittingKyb] = useState(false);
  const [kybFeedback, setKybFeedback] = useState(null);

  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([getMySellerProfile(), getDeliveryCities()])
      .then(([profRes, citiesRes]) => {
        if (!isMounted) return;
        if (profRes.data) {
          setDispatchCity(profRes.data.dispatchCity || 'القاهرة');
          setDispatchAddress(profRes.data.dispatchAddress || '');
          setContactPhone(profRes.data.contactPhone || '');
          setCommReg(profRes.data.commercialRegisterNumber || '');
          setTaxCard(profRes.data.taxCardNumber || '');
          setNationalId(profRes.data.nationalIdNumber || '');
          setKybDoc(profRes.data.kybDocumentUrl || '');
          setKybStatus(profRes.data.kybStatus || 'Unverified');
          setKybRejection(profRes.data.kybRejectionReason || '');
        }
        if (Array.isArray(citiesRes.data)) {
          setCities(citiesRes.data);
        }
      })
      .catch((err) => console.warn('Failed to load seller profile', err))
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleKybSubmit = async (e) => {
    e.preventDefault();
    setKybFeedback(null);
    setSubmittingKyb(true);
    try {
      const res = await submitSellerKyb({
        commercialRegisterNumber: commReg.trim(),
        taxCardNumber: taxCard.trim(),
        nationalIdNumber: nationalId.trim(),
        kybDocumentUrl: kybDoc.trim(),
      });
      setKybStatus(res.data?.kybStatus || 'Pending');
      setKybFeedback({
        type: 'success',
        text: isRTL
          ? 'تم إرسال مستندات التوثيق بنجاح وهي قيد المراجعة'
          : 'KYB verification submitted and pending review',
      });
    } catch (err) {
      setKybFeedback({
        type: 'error',
        text:
          err?.response?.data?.error ||
          (isRTL ? 'فشل إرسال التوثيق' : 'Failed to submit KYB'),
      });
    } finally {
      setSubmittingKyb(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (contactPhone && !isValidEgyptianPhone(contactPhone)) {
      setFeedback({
        type: 'error',
        text: t('common.invalidPhone'),
      });
      return;
    }

    setSaving(true);
    try {
      await updateMySellerProfile({
        dispatchCity: dispatchCity.trim(),
        dispatchAddress: dispatchAddress.trim(),
        contactPhone: contactPhone ? normalizeEgyptianPhone(contactPhone) : '',
      });
      setFeedback({
        type: 'success',
        text: t('profile.sellerProfileSaved'),
      });
    } catch (err) {
      console.error('Update seller profile failed', err);
      setFeedback({
        type: 'error',
        text: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <StoreLoader size="sm" />;
  }

  const kybBadge = (() => {
    if (kybStatus === 'Verified') {
      return {
        label: isRTL ? 'موثّق تجارياً' : 'Verified Business',
        cls: 'bg-[#DCE7E3] dark:bg-[#172E26] text-[#113932] dark:text-[#34B387]',
        icon: Award,
      };
    }
    if (kybStatus === 'Pending') {
      return {
        label: isRTL ? 'قيد المراجعة' : 'Pending Review',
        cls: 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]',
        icon: ShieldCheck,
      };
    }
    if (kybStatus === 'Rejected') {
      return {
        label: isRTL ? 'مرفوض' : 'Rejected',
        cls: 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#B84323] dark:text-[#F28C6E]',
        icon: AlertCircle,
      };
    }
    return {
      label: isRTL ? 'غير موثّق' : 'Unverified',
      cls: 'bg-[#F6F4EF] dark:bg-[#252A28] text-[#6E7874] dark:text-[#8F9995]',
      icon: ShieldCheck,
    };
  })();

  const KybBadgeIcon = kybBadge.icon;

  return (
    <div className="space-y-6">
      {/* Store Cover & Header Banner (#113932) */}
      <div className="relative overflow-hidden rounded-3xl bg-[#113932] border border-[#1F544A] p-6 text-[#F6F4EF] shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -end-12 w-56 h-56 rounded-full border border-[#48A996]/15"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-black text-[#F6F4EF]">
                {isRTL ? 'إعدادات المتجر والشحن' : t('seller.storeProfile')}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${kybBadge.cls}`}
              >
                <KybBadgeIcon className="w-3.5 h-3.5" />
                <span>{kybBadge.label}</span>
              </span>
            </div>
            <p className="text-xs text-[#DCE7E3]/90 dark:text-[#A6B0AC] mt-1">
              {isRTL
                ? 'إدارة نقطة شحن الطرود عبر بوسطة وتوثيق الهوية التجارية لمتجرك'
                : 'Manage your Bosta dispatch warehouse and business KYB verification'}
            </p>
          </div>

          <Link
            to="/profile"
            className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 dark:bg-[#1A1F1D] text-[#F6F4EF] dark:text-[#48A996] border border-white/20 dark:border-[#2A332F] text-xs font-extrabold transition-colors"
          >
            {isRTL ? 'التبديل إلى حساب العميل' : 'Switch to Customer Account'}
          </Link>
        </div>
      </div>

      {/* 2-Column Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Card 1: Dispatch Warehouse & Bosta Settings */}
        <section className="lg:col-span-6 bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 sm:p-6 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-[#113932]/10 dark:border-[#2A332F]">
            <div className="w-11 h-11 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'بيانات المخزن والشحن (بوسطة)' : 'Dispatch Warehouse (Bosta)'}
              </h2>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC]">
                {isRTL
                  ? 'تحدد هذه البيانات نقطة انطلاق الطرود لحساب تكلفة ومدة الشحن'
                  : 'Used by Bosta to calculate origin pickup and shipping tariffs'}
              </p>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
                  : 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#B84323] dark:text-[#F28C6E]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                {t('profile.dispatchCity')} <span className="text-[#D95D39]">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <select
                  value={dispatchCity}
                  onChange={(e) => setDispatchCity(e.target.value)}
                  className="w-full h-11 ps-10 pe-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm font-bold text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                >
                  {cities.map((c) => {
                    const cityName = c.city || c.name;
                    return (
                      <option key={`disp-c-${cityName}`} value={cityName}>
                        {cityName}
                      </option>
                    );
                  })}
                  {cities.length === 0 && (
                    <option value="القاهرة">{isRTL ? 'القاهرة' : 'Cairo'}</option>
                  )}
                </select>
              </div>
              <span className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-1 block">
                {isRTL
                  ? 'تعتمد شركة بوسطة على هذه المدينة لحساب أسعار الشحن لطلبات متجرك.'
                  : 'Bosta uses this origin city to calculate shipping rates.'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                {t('profile.dispatchAddress')}
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={dispatchAddress}
                  onChange={(e) => setDispatchAddress(e.target.value)}
                  placeholder={
                    isRTL
                      ? 'مثال: المنطقة الصناعية، القطعة 14، مخزن رقم 3'
                      : 'e.g. Industrial Area, Block 14, Store 3'
                  }
                  className="w-full h-11 ps-10 pe-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                {t('profile.contactPhone')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="tel"
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full h-11 ps-10 pe-4 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996] font-mono text-left"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-xs sm:text-sm shadow-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? isRTL
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isRTL
                  ? 'حفظ إعدادات المتجر'
                  : t('common.save')}
              </span>
            </button>
          </form>
        </section>

        {/* Card 2: KYB Business Verification */}
        <section className="lg:col-span-6 bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 sm:p-6 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-[#113932]/10 dark:border-[#2A332F]">
            <div className="w-11 h-11 rounded-2xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {isRTL
                  ? 'توثيق الهوية التجارية والضريبية (KYB)'
                  : 'Business Verification (KYB)'}
              </h2>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC]">
                {isRTL
                  ? 'سجّل السجل التجاري والبطاقة الضريبية لاعتماد شارة «متجر موثّق»'
                  : 'Submit commercial registry and tax card to earn Verified Store status'}
              </p>
            </div>
          </div>

          {kybRejection && (
            <div className="p-3.5 bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 rounded-2xl text-xs text-[#B84323] dark:text-[#F28C6E] font-bold">
              {isRTL ? `سبب الرفض: ${kybRejection}` : `Rejection reason: ${kybRejection}`}
            </div>
          )}

          {kybFeedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                kybFeedback.type === 'success'
                  ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
                  : 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#B84323] dark:text-[#F28C6E]'
              }`}
            >
              <span>{kybFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleKybSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'رقم السجل التجاري' : 'Commercial Register #'}
                </label>
                <input
                  type="text"
                  value={commReg}
                  onChange={(e) => setCommReg(e.target.value)}
                  placeholder="123456"
                  className="w-full h-11 px-3.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'رقم البطاقة الضريبية' : 'Tax Card #'}
                </label>
                <input
                  type="text"
                  value={taxCard}
                  onChange={(e) => setTaxCard(e.target.value)}
                  placeholder="100-200-300"
                  className="w-full h-11 px-3.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'الرقم القومي لصاحب المتجر' : 'Owner National ID'}
                </label>
                <input
                  type="text"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  placeholder="2900101..."
                  className="w-full h-11 px-3.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'رابط مستند التوثيق (PDF/صورة)' : 'Verification Document URL'}
                </label>
                <input
                  type="url"
                  value={kybDoc}
                  onChange={(e) => setKybDoc(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-11 px-3.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF]/60 dark:bg-[#141918] text-xs sm:text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingKyb}
              className="px-6 py-3 rounded-full bg-[#D95D39] dark:bg-[#E56B47] hover:bg-[#C24E2D] text-white font-extrabold text-xs sm:text-sm shadow-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              <span>
                {submittingKyb
                  ? isRTL
                    ? 'جاري الإرسال...'
                    : 'Submitting...'
                  : isRTL
                  ? 'إرسال بيانات التوثيق'
                  : 'Submit Verification'}
              </span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
