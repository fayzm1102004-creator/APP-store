import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RotateCcw,
  AlertCircle,
  ShieldCheck,
  Package,
  Eye,
  MessageSquare,
  Search,
  Info,
  CheckCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  getSellerReturns,
  resolveReturn,
  confirmReturnReceived,
  disputeReturn,
} from '../../api/returnsApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl, handleImageError } from '../../utils/imageUrl';

export default function SellerReturnsPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [returnsList, setReturnsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Action / Modal State
  const [resolvingItem, setResolvingItem] = useState(null);
  const [actionType, setActionType] = useState('Approved');
  const [sellerNote, setSellerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Confirm Received Modal State
  const [confirmingItem, setConfirmingItem] = useState(null);
  const [confirmNote, setConfirmNote] = useState('');
  const [submittingConfirm, setSubmittingConfirm] = useState(false);

  // Dispute Modal State
  const [disputingItem, setDisputingItem] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidenceUrl, setDisputeEvidenceUrl] = useState('');
  const [submittingDispute, setSubmittingDispute] = useState(false);

  // Details & Policy Modals
  const [detailsItem, setDetailsItem] = useState(null);
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const fetchReturns = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSellerReturns();
      setReturnsList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load seller returns', err);
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, []);

  const openResolveModal = (item, type) => {
    setResolvingItem(item);
    setActionType(type);
    setSellerNote(
      type === 'Approved'
        ? isRTL
          ? 'تم قبول طلب الاسترجاع وتجهيز بوليصة بوسطة'
          : 'Return accepted and Bosta return pickup initiated'
        : isRTL
        ? 'تم رفض طلب الاسترجاع لعدم استيفاء الشروط'
        : 'Return rejected due to policy non-compliance'
    );
    setActionError(null);
  };

  const handleConfirmResolve = async (e) => {
    e.preventDefault();
    if (submitting || !resolvingItem) return;
    try {
      setSubmitting(true);
      setActionError(null);
      await resolveReturn(resolvingItem.id, {
        status: actionType,
        sellerNote: sellerNote.trim(),
      });
      setResolvingItem(null);
      await fetchReturns();
    } catch (err) {
      console.error('Failed to resolve return', err);
      setActionError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          t('common.error')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceivedSubmit = async (e) => {
    e.preventDefault();
    if (submittingConfirm || !confirmingItem) return;
    try {
      setSubmittingConfirm(true);
      setActionError(null);
      await confirmReturnReceived(confirmingItem.id, {
        note: confirmNote.trim() || undefined,
      });
      setConfirmingItem(null);
      setConfirmNote('');
      await fetchReturns();
    } catch (err) {
      console.error('Failed to confirm return received', err);
      setActionError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          t('common.error')
      );
    } finally {
      setSubmittingConfirm(false);
    }
  };

  const handleDisputeSubmit = async (e) => {
    e.preventDefault();
    if (submittingDispute || !disputingItem) return;
    if (!disputeReason.trim()) {
      setActionError(
        isRTL ? 'يرجى كتابة سبب النزاع' : 'Please specify dispute reason'
      );
      return;
    }
    try {
      setSubmittingDispute(true);
      setActionError(null);
      const evidence = disputeEvidenceUrl.trim()
        ? [disputeEvidenceUrl.trim()]
        : [];
      await disputeReturn(disputingItem.id, {
        reason: disputeReason.trim(),
        evidenceUrls: evidence,
      });
      setDisputingItem(null);
      setDisputeReason('');
      setDisputeEvidenceUrl('');
      await fetchReturns();
    } catch (err) {
      console.error('Failed to dispute return', err);
      setActionError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          t('common.error')
      );
    } finally {
      setSubmittingDispute(false);
    }
  };

  const counts = useMemo(() => {
    const pending = returnsList.filter((r) => r.status === 'Pending').length;
    const inTransit = returnsList.filter(
      (r) => r.status === 'ApprovedAwaitingReturn'
    ).length;
    const completed = returnsList.filter(
      (r) => r.status === 'Completed' || r.status === 'Approved'
    ).length;
    const rejected = returnsList.filter((r) => r.status === 'Rejected').length;
    const disputed = returnsList.filter((r) => r.isDisputed).length;
    return { pending, inTransit, completed, rejected, disputed };
  }, [returnsList]);

  const filteredReturns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return returnsList.filter((item) => {
      if (activeFilter === 'Pending' && item.status !== 'Pending') return false;
      if (
        activeFilter === 'ApprovedAwaitingReturn' &&
        item.status !== 'ApprovedAwaitingReturn'
      )
        return false;
      if (
        activeFilter === 'Completed' &&
        item.status !== 'Completed' &&
        item.status !== 'Approved'
      )
        return false;
      if (activeFilter === 'Rejected' && item.status !== 'Rejected')
        return false;
      if (activeFilter === 'Disputed' && !item.isDisputed) return false;

      if (!q) return true;
      const hay = `#ret-${item.id} #egy-${item.orderId} ${item.id} ${item.orderId} ${
        item.productName || ''
      } ${item.buyerName || ''} ${item.reason || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [returnsList, activeFilter, searchQuery]);

  const filterTabs = [
    {
      key: 'All',
      label: isRTL ? `الكل (${returnsList.length})` : `All (${returnsList.length})`,
    },
    {
      key: 'Pending',
      label: isRTL
        ? `قيد المراجعة (${counts.pending})`
        : `Pending (${counts.pending})`,
    },
    {
      key: 'ApprovedAwaitingReturn',
      label: isRTL
        ? `في الطريق (${counts.inTransit})`
        : `In Transit (${counts.inTransit})`,
    },
    {
      key: 'Completed',
      label: isRTL
        ? `تم الاسترداد (${counts.completed})`
        : `Refunded (${counts.completed})`,
    },
    {
      key: 'Rejected',
      label: isRTL ? `مرفوض (${counts.rejected})` : `Rejected (${counts.rejected})`,
    },
  ];

  const getStatusBadge = (item) => {
    if (item.isDisputed) {
      return {
        label: isRTL ? 'قيد النزاع' : 'Disputed',
        cls: 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]',
      };
    }
    if (item.status === 'Pending') {
      return {
        label: isRTL ? 'قيد المراجعة' : 'Pending Review',
        cls: 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]',
      };
    }
    if (item.status === 'ApprovedAwaitingReturn') {
      return {
        label: isRTL ? 'في الطريق عبر بوسطة' : 'In Transit via Bosta',
        cls: 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]',
      };
    }
    if (item.status === 'Completed' || item.status === 'Approved') {
      return {
        label: isRTL ? 'تم الاسترداد' : 'Refunded',
        cls: 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]',
      };
    }
    return {
      label: isRTL ? 'مرفوض' : 'Rejected',
      cls: 'bg-[#F6F4EF] dark:bg-[#252A28] text-[#6E7874] dark:text-[#8F9995]',
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
              {isRTL ? 'إدارة المرتجعات' : 'Returns Management'}
            </h1>
            {counts.pending > 0 && (
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]">
                {isRTL
                  ? `${counts.pending} بانتظار المراجعة`
                  : `${counts.pending} Awaiting Review`}
              </span>
            )}
          </div>
          <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-1">
            {isRTL
              ? 'مراجعة طلبات الاسترجاع والاستبدال وفحص الشحنات المرتجعة وفقاً لقانون 181/2018'
              : 'Review buyer return requests and inspect returned Bosta parcels'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Pill */}
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isRTL ? 'ابحث برقم المرتجع أو الطلب...' : 'Search return or order #...'
              }
              className="w-full rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] ps-10 pe-4 py-2 text-xs text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
            />
          </div>

          {/* 14-Day Policy Pill */}
          <button
            type="button"
            onClick={() => setShowPolicyModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] hover:opacity-90 text-xs font-extrabold transition-opacity"
          >
            <Info className="w-3.5 h-3.5" />
            <span>{isRTL ? 'سياسة الاسترجاع (14 يوم)' : 'Return Policy (14 Days)'}</span>
          </button>

          <button
            type="button"
            onClick={fetchReturns}
            className="p-2 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996]"
            title={t('common.refresh')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Pending Review (Top Terracotta Border) */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] border-t-[3px] border-t-[#D95D39] dark:border-t-[#E56B47] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'طلبات قيد المراجعة' : 'Pending Review'}
          </p>
          <p className="text-3xl font-black text-[#D95D39] dark:text-[#E56B47] mt-2">
            {counts.pending}
          </p>
        </div>

        {/* KPI 2: In Transit via Bosta */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'في الطريق للمتجر (بوسطة)' : 'In Transit (Bosta)'}
          </p>
          <p className="text-3xl font-black text-[#113932] dark:text-[#48A996] mt-2">
            {counts.inTransit}
          </p>
        </div>

        {/* KPI 3: Completed This Month */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'مكتمل ومسترد' : 'Completed & Refunded'}
          </p>
          <p className="text-3xl font-black text-[#111413] dark:text-[#F6F4EF] mt-2">
            {counts.completed}
          </p>
        </div>

        {/* KPI 4: Total Requests / Status */}
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm">
          <p className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
            {isRTL ? 'إجمالي طلبات الاسترجاع' : 'Total Return Requests'}
          </p>
          <div className="flex items-center gap-2.5 mt-2">
            <p className="text-3xl font-black text-[#113932] dark:text-[#48A996]">
              {returnsList.length}
            </p>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]">
              {counts.pending === 0
                ? isRTL
                  ? 'ممتاز'
                  : 'Clear'
                : isRTL
                ? 'نشط'
                : 'Active'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Pills Row */}
      <div className="flex flex-wrap items-center gap-2">
        {filterTabs.map((tab) => {
          const isSelected = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-extrabold transition-colors ${
                isSelected
                  ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] shadow-sm'
                  : 'bg-white dark:bg-[#1A1F1D] text-[#5C6662] dark:text-[#A6B0AC] border border-[#113932]/10 dark:border-[#2A332F] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Returns Table Card */}
      <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-16 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] animate-pulse"
              />
            ))}
          </div>
        ) : filteredReturns.length === 0 ? (
          <div className="p-14 text-center space-y-3">
            <ShieldCheck className="w-12 h-12 text-[#6E7874] mx-auto opacity-50" />
            <h3 className="text-base font-black text-[#111413] dark:text-[#F6F4EF]">
              {isRTL
                ? 'لا توجد طلبات إرجاع مطابقة'
                : 'No return requests found'}
            </h3>
            <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC]">
              {isRTL
                ? 'ستظهر هنا أي طلبات استرجاع يقدمها المشترون لمنتجات متجرك.'
                : 'Buyer return requests for your store will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-[#F6F4EF] dark:bg-[#141918] border-b border-[#113932]/10 dark:border-[#2A332F] text-[11px] font-extrabold text-[#6E7874] dark:text-[#A6B0AC]">
                  <th className="py-3.5 px-5 text-start">
                    {isRTL ? 'رقم المرتجع' : 'Return #'}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {isRTL ? 'المنتج والعميل' : 'Product & Buyer'}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {isRTL ? 'سبب الاسترجاع' : 'Reason'}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {isRTL ? 'المبلغ' : 'Amount'}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {isRTL ? 'الحالة' : 'Status'}
                  </th>
                  <th className="py-3.5 px-5 text-end">
                    {isRTL ? 'إجراء' : 'Action'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#113932]/10 dark:divide-[#2A332F] text-xs">
                {filteredReturns.map((item) => {
                  const badge = getStatusBadge(item);
                  const thumb = item.productImageUrl || item.defectImageUrl || null;
                  const imgSrc = thumb ? getImageUrl(thumb) : null;
                  const isPending = item.status === 'Pending';
                  const isAwaitingReturn = item.status === 'ApprovedAwaitingReturn';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F6F4EF]/50 dark:hover:bg-[#202724] transition-colors"
                    >
                      {/* Return # & Order # */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <p className="font-black text-[#111413] dark:text-[#F6F4EF]">
                          #RET-{item.id}
                        </p>
                        <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                          #EGY-{item.orderId} •{' '}
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleDateString(
                                isRTL ? 'ar-EG' : 'en-US'
                              )
                            : '—'}
                        </p>
                      </td>

                      {/* Product & Buyer */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="w-11 h-11 rounded-xl bg-[#E7EFEA] dark:bg-[#232C29] border border-[#113932]/10 dark:border-[#2A332F] overflow-hidden shrink-0 flex items-center justify-center p-1">
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.productName}
                                className="w-full h-full object-contain dark:brightness-95"
                                onError={handleImageError}
                              />
                            ) : (
                              <Package className="w-4 h-4 text-[#6E7874]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#111413] dark:text-[#F6F4EF] truncate max-w-[220px]">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-0.5">
                              {item.buyerName || item.variantSummary || `${item.quantity} ${isRTL ? 'قطعة' : 'pcs'}`}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Reason */}
                      <td className="py-4 px-4 max-w-[240px]">
                        <p className="text-[#111413] dark:text-[#F6F4EF] line-clamp-2 font-medium">
                          {item.reason || '—'}
                        </p>
                      </td>

                      {/* Amount */}
                      <td className="py-4 px-4 whitespace-nowrap font-black text-[#111413] dark:text-[#48A996]">
                        {formatCurrency(item.refundAmount)}
                      </td>

                      {/* Status Pill */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 whitespace-nowrap text-end">
                        <div className="inline-flex items-center gap-2">
                          {isPending ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openResolveModal(item, 'Approved')}
                                className="px-3.5 py-1.5 rounded-xl bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-xs transition-colors"
                              >
                                {isRTL ? 'قبول' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openResolveModal(item, 'Rejected')}
                                className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:bg-[#FDF2EE] dark:hover:bg-[#321F1A] hover:text-[#D95D39] dark:hover:text-[#E55C5C] font-extrabold text-xs transition-colors"
                              >
                                {isRTL ? 'رفض' : 'Reject'}
                              </button>
                            </>
                          ) : isAwaitingReturn ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingItem(item);
                                  setConfirmNote('');
                                  setActionError(null);
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] hover:opacity-90 font-extrabold text-xs transition-opacity"
                              >
                                {isRTL ? 'تأكيد الاستلام' : 'Confirm Receipt'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDisputingItem(item);
                                  setDisputeReason('');
                                  setDisputeEvidenceUrl('');
                                  setActionError(null);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-[#D95D39] dark:text-[#E56B47] font-extrabold text-xs"
                              >
                                {isRTL ? 'نزاع' : 'Dispute'}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDetailsItem(item)}
                              className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-[#111413] dark:text-[#F6F4EF] hover:border-[#113932]/40 font-extrabold text-xs transition-colors"
                            >
                              {isRTL ? 'التفاصيل' : 'Details'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Resolve (Approve / Reject) Modal */}
      {resolvingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202724] rounded-3xl max-w-md w-full p-6 border border-[#113932]/15 dark:border-[#2A332F] shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {actionType === 'Approved'
                  ? isRTL
                    ? `قبول المرتجع #RET-${resolvingItem.id}`
                    : `Approve Return #RET-${resolvingItem.id}`
                  : isRTL
                  ? `رفض المرتجع #RET-${resolvingItem.id}`
                  : `Reject Return #RET-${resolvingItem.id}`}
              </h3>
              <button
                type="button"
                onClick={() => setResolvingItem(null)}
                className="w-8 h-8 rounded-full bg-[#F6F4EF] dark:bg-[#1A1F1D] text-[#6E7874] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] rounded-2xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmResolve} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'ملاحظة التاجر للمشتري' : 'Seller Note to Buyer'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={sellerNote}
                  onChange={(e) => setSellerNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF] dark:bg-[#141918] text-xs text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996] resize-none"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setResolvingItem(null)}
                  className="flex-1 py-2.5 rounded-full border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#5C6662] dark:text-[#A6B0AC]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 py-2.5 rounded-full text-white font-extrabold text-xs transition-colors disabled:opacity-50 ${
                    actionType === 'Approved'
                      ? 'bg-[#113932] dark:bg-[#236B5C]'
                      : 'bg-[#D95D39] dark:bg-[#E56B47]'
                  }`}
                >
                  {submitting
                    ? t('common.loading')
                    : actionType === 'Approved'
                    ? isRTL
                      ? 'تأكيد القبول'
                      : 'Confirm Approval'
                    : isRTL
                    ? 'تأكيد الرفض'
                    : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Received Modal */}
      {confirmingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202724] rounded-3xl max-w-md w-full p-6 border border-[#113932]/15 dark:border-[#2A332F] shadow-xl space-y-4">
            <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF] flex items-center gap-2">
              <CheckCheck className="w-5 h-5 text-[#113932] dark:text-[#48A996]" />
              <span>
                {isRTL
                  ? 'تأكيد استلام الطرد المرتجع'
                  : 'Confirm Return Parcel Receipt'}
              </span>
            </h3>

            <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] leading-relaxed">
              {isRTL
                ? `هل تم استلام الطرد وفحصه بحالة سليمة؟ سيتم إعادة ${confirmingItem.quantity} قطعة للمخزون واسترداد ${formatCurrency(confirmingItem.refundAmount)}.`
                : `Confirm receipt and inspection of the returned parcel (${confirmingItem.quantity} pcs, ${formatCurrency(confirmingItem.refundAmount)}).`}
            </p>

            {actionError && (
              <div className="p-3 bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] rounded-2xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmReceivedSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'ملاحظات الفحص (اختياري)' : 'Inspection Notes (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF] dark:bg-[#141918] text-xs text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996] resize-none"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmingItem(null)}
                  className="flex-1 py-2.5 rounded-full border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#5C6662] dark:text-[#A6B0AC]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingConfirm}
                  className="flex-1 py-2.5 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] font-extrabold text-xs disabled:opacity-50"
                >
                  {submittingConfirm
                    ? t('common.loading')
                    : isRTL
                    ? 'تأكيد الاستلام'
                    : 'Confirm Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Open Dispute Modal */}
      {disputingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202724] rounded-3xl max-w-md w-full p-6 border border-[#113932]/15 dark:border-[#2A332F] shadow-xl space-y-4">
            <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#D95D39] dark:text-[#E56B47]" />
              <span>
                {isRTL ? 'فتح نزاع بشأن المرتجع' : 'Dispute Returned Parcel'}
              </span>
            </h3>

            {actionError && (
              <div className="p-3 bg-[#FDF2EE] dark:bg-[#321F1A] border border-[#D95D39]/30 text-[#B84323] dark:text-[#F28C6E] rounded-2xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleDisputeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'سبب النزاع والتلف *' : 'Dispute Reason *'}
                </label>
                <textarea
                  required
                  rows={3}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF] dark:bg-[#141918] text-xs text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                  {isRTL ? 'رابط صورة الإثبات (اختياري)' : 'Evidence Image URL (Optional)'}
                </label>
                <input
                  type="url"
                  value={disputeEvidenceUrl}
                  onChange={(e) => setDisputeEvidenceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#113932]/15 dark:border-[#2A332F] bg-[#F6F4EF] dark:bg-[#141918] text-xs text-[#111413] dark:text-[#F6F4EF] outline-none focus:border-[#48A996]"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDisputingItem(null)}
                  className="flex-1 py-2.5 rounded-full border border-[#113932]/15 dark:border-[#2A332F] text-xs font-extrabold text-[#5C6662] dark:text-[#A6B0AC]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingDispute}
                  className="flex-1 py-2.5 rounded-full bg-[#D95D39] dark:bg-[#E56B47] text-white font-extrabold text-xs disabled:opacity-50"
                >
                  {submittingDispute
                    ? t('common.loading')
                    : isRTL
                    ? 'إرسال النزاع'
                    : 'Submit Dispute'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailsItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202724] rounded-3xl max-w-md w-full p-6 border border-[#113932]/15 dark:border-[#2A332F] shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? `تفاصيل المرتجع #RET-${detailsItem.id}` : `Return #RET-${detailsItem.id}`}
              </h3>
              <button
                type="button"
                onClick={() => setDetailsItem(null)}
                className="w-8 h-8 rounded-full bg-[#F6F4EF] dark:bg-[#1A1F1D] text-[#6E7874] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs bg-[#F6F4EF] dark:bg-[#141918] p-4 rounded-2xl border border-[#113932]/10 dark:border-[#2A332F]">
              <p className="font-extrabold text-[#111413] dark:text-[#F6F4EF]">
                {detailsItem.productName}
              </p>
              <p className="text-[#6E7874] dark:text-[#A6B0AC]">
                {isRTL ? 'السبب:' : 'Reason:'} {detailsItem.reason}
              </p>
              {detailsItem.sellerNote && (
                <p className="text-[#6E7874] dark:text-[#A6B0AC] flex items-start gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{detailsItem.sellerNote}</span>
                </p>
              )}
              {detailsItem.defectImageUrl && (
                <a
                  href={getImageUrl(detailsItem.defectImageUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#D95D39] dark:text-[#E56B47] font-extrabold hover:underline pt-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isRTL ? 'معاينة صورة العيب المرفقة' : 'View Defect Image'}</span>
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDetailsItem(null)}
              className="w-full py-2.5 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] font-extrabold text-xs"
            >
              {isRTL ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {/* 14-Day Return Policy Info Modal */}
      {showPolicyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202724] rounded-3xl max-w-md w-full p-6 border border-[#113932]/15 dark:border-[#2A332F] shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'سياسة الاسترجاع (14 يوم)' : '14-Day Return Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                className="w-8 h-8 rounded-full bg-[#F6F4EF] dark:bg-[#1A1F1D] text-[#6E7874] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#5C6662] dark:text-[#A6B0AC]">
              {isRTL
                ? 'وفقاً لقانون حماية المستهلك المصري رقم 181 لسنة 2018، يحق للمشتري طلب استرجاع المنتج خلال 14 يوماً من تاريخ الاستلام بحالته الأصلية. عند قبول الطلب يتم جدولة استلام الشحنة عبر بوسطة ثم تأكيد الاستلام لإتمام الاسترداد.'
                : 'Under Egyptian Consumer Protection Law 181/2018, buyers may request returns within 14 days of delivery in original condition. Once approved, Bosta picks up the return parcel for seller inspection.'}
            </p>
            <button
              type="button"
              onClick={() => setShowPolicyModal(false)}
              className="w-full py-2.5 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] font-extrabold text-xs"
            >
              {isRTL ? 'فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
