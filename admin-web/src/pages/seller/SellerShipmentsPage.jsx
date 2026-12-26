import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import StoreLoader from '../../components/StoreLoader';
import {
  Truck,
  Package,
  CheckCircle,
  RotateCcw,
  Clock,
  Send,
  AlertCircle,
  MapPin,
  ShieldCheck,
  Printer,
  X,
  Search,
} from 'lucide-react';
import { getSellerShipments, updateShipmentStatus } from '../../api/shipmentsApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl, handleImageError } from '../../utils/imageUrl';
import { getShipmentStatusLabel } from '../../utils/enumTranslations';

export default function SellerShipmentsPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [waybillShipment, setWaybillShipment] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'new' | 'ready' | 'delivered'

  const fetchShipments = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSellerShipments();
      setShipments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load seller shipments', err);
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShipments();
  }, []);

  const handleHandoverToCarrier = async (shipmentId) => {
    if (actionLoadingId != null) return;
    setActionLoadingId(shipmentId);
    try {
      await updateShipmentStatus(shipmentId, 'HandedToCarrier');
      await fetchShipments();
    } catch (err) {
      console.error('Handover failed', err);
      alert(
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        t('common.error')
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const kpis = useMemo(() => {
    const newCount = shipments.filter((s) => s.status === 'Created' || s.status === 'Pending').length;
    const transitCount = shipments.filter((s) => s.status === 'HandedToCarrier' || s.status === 'InTransit' || s.status === 'ReadyForPickup').length;
    const deliveredCount = shipments.filter((s) => s.status === 'Delivered').length;
    const returnedCount = shipments.filter((s) => s.status === 'Returned').length;
    return { all: shipments.length, newCount, transitCount, deliveredCount, returnedCount };
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((s) => {
      if (statusFilter === 'new' && !(s.status === 'Created' || s.status === 'Pending')) return false;
      if (statusFilter === 'ready' && !(s.status === 'HandedToCarrier' || s.status === 'InTransit' || s.status === 'ReadyForPickup')) return false;
      if (statusFilter === 'delivered' && s.status !== 'Delivered') return false;
      if (q) {
        const itemsTxt = (s.items || []).map((it) => it.productName || '').join(' ');
        const hay = `${s.id} ${s.orderId} ${s.trackingNumber || ''} ${s.recipientFirstName || ''} ${s.recipientCity || ''} ${itemsTxt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [shipments, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Top Curated Header & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#1A1F1D] p-5 rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-black text-[#181A18] dark:text-[#F6F4EF] text-lg">
              {isRTL ? 'طلبات المتجر' : 'Store Orders'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold">
              {shipments.length}
            </span>
          </div>
          <p className="text-xs text-[#525855] dark:text-[#A6B0AC] mt-0.5">
            {isRTL ? 'متابعة وتجهيز الطلبات وشحنها عبر بوسطة' : 'Track, prepare, and dispatch orders via Bosta'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#858C88] absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isRTL ? 'ابحث برقم الطلب أو العميل...' : 'Search by order # or customer...'}
              className="w-full h-10 ps-10 pe-4 rounded-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] text-xs text-[#181A18] dark:text-[#F6F4EF] placeholder-[#858C88] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
            />
          </div>

          <button
            type="button"
            onClick={() => shipments[0] && setWaybillShipment(shipments[0])}
            disabled={shipments.length === 0}
            className="h-10 px-4 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-bold text-xs inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{isRTL ? 'طباعة البوليصة' : 'Print Waybill'}</span>
          </button>

          <button
            type="button"
            onClick={fetchShipments}
            className="w-10 h-10 rounded-full border border-[#EAE6DF] dark:border-[#2A332F] bg-white dark:bg-[#141918] text-[#525855] dark:text-[#A6B0AC] hover:text-[#113932] flex items-center justify-center cursor-pointer"
            title={t('common.refresh')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Column Status KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] border-t-4 border-t-[#D95D39] dark:border-t-[#E56B47] shadow-xs">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'جديد بانتظار القبول' : 'Awaiting Handover'}
          </span>
          <span className="text-2xl font-black text-[#D95D39] dark:text-[#E56B47] mt-2 block">
            {kpis.newCount}
          </span>
        </div>

        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'قيد الشحن (بوسطة)' : 'With Bosta'}
          </span>
          <span className="text-2xl font-black text-[#181A18] dark:text-[#F6F4EF] mt-2 block">
            {kpis.transitCount}
          </span>
        </div>

        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'مكتمل' : 'Delivered'}
          </span>
          <span className="text-2xl font-black text-[#113932] dark:text-[#48A996] mt-2 block">
            {kpis.deliveredCount}
          </span>
        </div>

        <div className="bg-white dark:bg-[#1A1F1D] rounded-2xl p-5 border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs">
          <span className="text-xs font-bold text-[#525855] dark:text-[#A6B0AC] block">
            {isRTL ? 'مرتجع' : 'Returned'}
          </span>
          <span className="text-2xl font-black text-[#525855] dark:text-[#A6B0AC] mt-2 block">
            {kpis.returnedCount}
          </span>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: isRTL ? `الكل (${kpis.all})` : `All (${kpis.all})` },
          { key: 'new', label: isRTL ? `جديد (${kpis.newCount})` : `New (${kpis.newCount})` },
          { key: 'ready', label: isRTL ? `جاهز / في الطريق (${kpis.transitCount})` : `Shipped (${kpis.transitCount})` },
          { key: 'delivered', label: isRTL ? `مكتمل (${kpis.deliveredCount})` : `Delivered (${kpis.deliveredCount})` },
        ].map((pill) => {
          const active = statusFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setStatusFilter(pill.key)}
              className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer border ${
                active
                  ? 'bg-[#113932] dark:bg-[#236B5C] text-white border-[#113932] dark:border-[#236B5C]'
                  : 'bg-white dark:bg-[#1A1F1D] text-[#525855] dark:text-[#A6B0AC] border-[#EAE6DF] dark:border-[#2A332F]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* PDPL Privacy Notice */}
      <div className="bg-[#DCE7E3]/60 dark:bg-[#1B2D29] border border-[#C6DAD3] dark:border-[#2A3E38] rounded-2xl px-4 py-3 text-xs text-[#113932] dark:text-[#48A996] flex items-center gap-2.5">
        <ShieldCheck className="w-4 h-4 flex-shrink-0" />
        <span className="font-semibold">
          {isRTL
            ? 'قانون حماية البيانات (151/2020): يظهر الاسم الأول والمدينة فقط للتجهيز، وتستلم بوسطة العنوان الكامل بأمان.'
            : 'PDPL 151/2020: Only recipient first name and city are shown for packaging; Bosta receives full delivery details securely.'}
        </span>
      </div>

      {error && (
        <div className="bg-[#FDECEC] dark:bg-[#321F1A] border border-[#C43E3E]/30 text-[#C43E3E] dark:text-[#F28C6E] rounded-2xl p-4 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Curated Orders/Shipments Table */}
      {loading ? (
        <StoreLoader size="sm" fullHeight={false} />
      ) : filteredShipments.length === 0 ? (
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-12 text-center border border-[#EAE6DF] dark:border-[#2A332F] space-y-3">
          <Package className="w-16 h-16 text-[#858C88] mx-auto opacity-60" />
          <h3 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-sm">
            {isRTL ? 'لا توجد طلبات مطابقة حالياً' : 'No matching orders right now'}
          </h3>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#F6F4EF] dark:bg-[#141918] text-[#525855] dark:text-[#A6B0AC] font-extrabold border-b border-[#EAE6DF] dark:border-[#2A332F]">
                <tr>
                  <th className="py-3.5 px-5 text-start">{isRTL ? 'رقم الطلب' : 'Order #'}</th>
                  <th className="py-3.5 px-4 text-start">{isRTL ? 'المنتج' : 'Product'}</th>
                  <th className="py-3.5 px-4 text-start">{isRTL ? 'العميل والمدينة' : 'Customer & City'}</th>
                  <th className="py-3.5 px-4 text-start">{isRTL ? 'الدفع والمبلغ' : 'Payment & Amount'}</th>
                  <th className="py-3.5 px-4 text-center">{isRTL ? 'الحالة' : 'Status'}</th>
                  <th className="py-3.5 px-5 text-center">{isRTL ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6DF] dark:divide-[#2A332F]">
                {filteredShipments.map((s) => {
                  const canHandover = s.status === 'Created' || s.status === 'Pending';
                  const isUpdating = actionLoadingId === s.id;
                  const firstItem = s.items?.[0];
                  const extraCount = Math.max(0, (s.items?.length || 1) - 1);
                  const rawImg = firstItem?.productImageUrl || firstItem?.imageUrl || null;
                  const createdLabel = s.createdAt
                    ? new Date(s.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';

                  return (
                    <tr
                      key={`seller-sh-${s.id}`}
                      className="hover:bg-[#F6F4EF]/60 dark:hover:bg-[#232C29]/40 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <span className="font-black text-sm text-[#181A18] dark:text-[#F6F4EF] font-mono block">
                          #EGY-{s.orderId}
                        </span>
                        <span className="text-[11px] text-[#858C88] dark:text-[#6E7874] block mt-0.5">
                          {createdLabel || `#${s.id}`}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-[#E7EFEA] dark:bg-[#232C29] p-1.5 flex items-center justify-center flex-shrink-0 overflow-hidden">
                            {rawImg ? (
                              <img
                                src={getImageUrl(rawImg)}
                                alt=""
                                onError={handleImageError}
                                className="w-full h-full object-contain dark:brightness-95"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-[#858C88]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-[#181A18] dark:text-[#F6F4EF] block truncate max-w-[200px]">
                              {firstItem?.productName || (isRTL ? `شحنة #${s.id}` : `Parcel #${s.id}`)}
                            </span>
                            {extraCount > 0 && (
                              <span className="text-[11px] text-[#858C88]">
                                {isRTL ? `+ ${extraCount} منتج آخر` : `+ ${extraCount} more`}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-[#525855] dark:text-[#A6B0AC] font-semibold">
                        {s.recipientFirstName || (isRTL ? 'مشتري معتمد' : 'Verified Buyer')} •{' '}
                        {s.recipientCity || (isRTL ? 'القاهرة' : 'Cairo')}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-black text-sm text-[#113932] dark:text-[#48A996] block">
                          {formatCurrency(s.codAmount)}
                        </span>
                        <span className="text-[11px] text-[#858C88] dark:text-[#6E7874]">
                          {isRTL ? 'عند الاستلام' : 'COD'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold ${
                            canHandover
                              ? 'bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]'
                              : 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
                          }`}
                        >
                          {getShipmentStatusLabel(s.status, t)}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {canHandover ? (
                            <button
                              type="button"
                              onClick={() => handleHandoverToCarrier(s.id)}
                              disabled={isUpdating}
                              className="px-3.5 py-2 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#0C2924] dark:hover:bg-[#2B806E] text-white font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>
                                {isUpdating
                                  ? isRTL ? 'جاري...' : 'Saving...'
                                  : isRTL ? 'تسليم للمندوب' : 'Handover'}
                              </span>
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => setWaybillShipment(s)}
                            className="px-3.5 py-2 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-bold text-xs inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{isRTL ? 'البوليصة' : 'Waybill'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* MODAL: PRINTABLE WAYBILL */}
      {waybillShipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm print:p-0 print:bg-white print:static print:inset-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 max-h-[90vh] overflow-y-auto print:max-h-none print:shadow-none print:border-none print:p-0 print:w-full" role="dialog" aria-modal="true" aria-label="بوليصة الشحن / Waybill">
            {/* Header & Actions */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-black text-slate-900 tracking-tight">
                    {isRTL ? 'بوليصة شحن بوسطة' : 'Bosta Waybill'}
                  </span>
                  <span className="bg-orange-100 text-orange-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {isRTL ? 'شحن سريع' : 'Express'}
                  </span>
                </div>
                <span className="text-xs text-slate-500 font-mono mt-0.5 block">
                  {t('invoice.orderNumber')}: #{waybillShipment.orderId} | {isRTL ? 'شحنة' : 'Shipment'}: #{waybillShipment.id}
                </span>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-orange-500/20"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t('invoice.print')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWaybillShipment(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tracking Barcode Representation */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <div className="font-mono tracking-widest text-lg font-black text-slate-900">
                {waybillShipment.trackingNumber || `EGM-SH-${waybillShipment.id}-BSTA`}
              </div>
              <div className="h-10 bg-slate-900 flex items-center justify-center rounded">
                <div className="h-6 w-full flex items-center justify-center gap-1 px-4">
                  {[...Array(32)].map((_, i) => (
                    <div
                      key={i}
                      className={`h-full bg-white ${i % 3 === 0 ? 'w-1' : i % 5 === 0 ? 'w-1.5' : 'w-0.5'}`}
                    />
                  ))}
                </div>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {isRTL ? 'امسح الباركود عند تسليم الطرد للمندوب' : 'Scan barcode upon courier handover'}
              </span>
            </div>

            {/* Routing Grid */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl border border-slate-100 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 block font-bold">{t('invoice.seller')}</span>
                <strong className="text-slate-900 block">{isRTL ? 'التاجر المعتمد' : 'Verified Merchant'}</strong>
                <span className="text-slate-500">{isRTL ? 'مصر' : 'Egypt'}</span>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 block font-bold">{t('invoice.buyer')}</span>
                <strong className="text-slate-900 block">
                  {waybillShipment.recipientFirstName || (isRTL ? 'مشتري معتمد' : 'Verified Buyer')}
                </strong>
                <span className="text-slate-700 font-semibold block">
                  {waybillShipment.recipientCity || (isRTL ? 'القاهرة' : 'Cairo')}
                </span>
                {waybillShipment.landmark && (
                  <span className="text-slate-600 block text-[11px]">
                    <span className="font-bold text-slate-400">{isRTL ? 'معلم: ' : 'Landmark: '}</span>{waybillShipment.landmark}
                  </span>
                )}
                {waybillShipment.buildingNumber && (
                  <span className="text-slate-600 block text-[11px]">
                    {isRTL ? `عقار ${waybillShipment.buildingNumber}` : `Bldg ${waybillShipment.buildingNumber}`}
                    {waybillShipment.floor ? (isRTL ? `، دور ${waybillShipment.floor}` : `, Fl ${waybillShipment.floor}`) : ''}
                    {waybillShipment.apartment ? (isRTL ? `، شقة ${waybillShipment.apartment}` : `, Apt ${waybillShipment.apartment}`) : ''}
                  </span>
                )}
              </div>
            </div>

            {/* Inspection Badge (GAP-BUY-01) */}
            <div className={`p-3 rounded-2xl border flex items-center gap-2 text-xs font-bold ${
              waybillShipment.allowInspection !== false
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}>
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {waybillShipment.allowInspection !== false
                  ? (isRTL ? 'معاينة الطرد عند الاستلام أمام المندوب مسموحة وموصى بها' : 'Open-box inspection upon delivery permitted and recommended')
                  : (isRTL ? 'ممنوع فتح الطرد قبل الاستلام والسداد' : 'No inspection permitted prior to delivery')}
              </span>
            </div>

            {/* Package Contents Table */}
            <div>
              <span className="text-xs font-bold text-slate-700 block mb-2">{isRTL ? 'محتويات الطرد:' : 'Package Items:'}</span>
              <table className="w-full text-xs text-start">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold">
                    <th className="py-2 text-start">{t('invoice.item')}</th>
                    <th className="py-2 text-center">{t('invoice.quantity')}</th>
                    <th className="py-2 text-end">{t('invoice.total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(waybillShipment.items || []).map((it, idx) => (
                    <tr key={`wb-it-${idx}`}>
                      <td className="py-2.5 font-bold text-slate-800">{it.productName}</td>
                      <td className="py-2.5 text-center font-mono">{it.quantity}</td>
                      <td className="py-2.5 text-end font-mono font-bold text-slate-900">
                        {formatCurrency(it.unitPrice * it.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* COD Net Collection Box */}
            <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-orange-950 block">{t('invoice.codNetDue')}:</span>
                <span className="text-[11px] text-orange-700">
                  {isRTL ? 'مطلوب تحصيل هذا المبلغ نقداً من العميل' : 'Collect this amount in cash from recipient'}
                </span>
              </div>
              <span className="text-lg font-black text-orange-600 font-mono">
                {formatCurrency(waybillShipment.codAmount)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
