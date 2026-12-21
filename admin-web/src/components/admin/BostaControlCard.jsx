import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Truck, CheckCircle, AlertCircle, RefreshCw, Copy, Check, KeyRound, Link2, CalendarClock, X } from 'lucide-react';
import { getBostaStatus, testBostaConnection, requestBostaPickup } from '../../api/adminApi';

/**
 * Admin Bosta API v2 Control Card.
 * Displays live/mock status, masked API key indicator (never raw secrets),
 * copyable webhook URL, one-click live Bosta connectivity testing,
 * and a modal to schedule Bosta courier pickups (POST /api/admin/bosta/pickups).
 */
export default function BostaControlCard() {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [copied, setCopied] = useState(false);

  // Pickup Request Modal State
  const [showPickupModal, setShowPickupModal] = useState(false);
  const [pickupDate, setPickupDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().split('T')[0];
  });
  const [pickupSlot, setPickupSlot] = useState('10:00 to 13:00');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [packagesCount, setPackagesCount] = useState(1);
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupNotes, setPickupNotes] = useState('');
  const [pickupSubmitting, setPickupSubmitting] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await getBostaStatus();
      setStatus(res.data);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testBostaConnection();
      setStatus(res.data);
      setTestResult(res.data);
    } catch (err) {
      setTestResult({
        connectionOk: false,
        message: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSchedulePickup = async (e) => {
    e.preventDefault();
    if (pickupSubmitting) return;
    setPickupSubmitting(true);
    try {
      const res = await requestBostaPickup({
        scheduledDate: pickupDate ? new Date(`${pickupDate}T10:00:00Z`).toISOString() : undefined,
        scheduledTimeSlot: pickupSlot,
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        addressFirstLine: pickupAddress.trim() || undefined,
        numberOfPackages: Number(packagesCount) || 1,
        notes: pickupNotes.trim() || undefined,
      });
      setTestResult({
        connectionOk: true,
        message: `${t('bosta.pickupSuccess')} (${res.data?.pickupId || pickupDate})`,
      });
      setShowPickupModal(false);
    } catch (err) {
      setTestResult({
        connectionOk: false,
        message: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setPickupSubmitting(false);
    }
  };

  const webhookFullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${status?.webhookPath || '/api/webhooks/bosta'}`
      : '/api/webhooks/bosta';

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookFullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="bg-[#F6F4EF] dark:bg-[#1A1D1B] border border-[#E4E1D8] dark:border-[#2E3532] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#113932] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-[#181A18] dark:text-[#F6F4EF]">
                {t('bosta.title')}
              </h3>
              {!loading && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                    status?.isLive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      status?.isLive ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {status?.isLive ? t('bosta.liveBadge') : t('bosta.mockBadge')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#525855] dark:text-[#A3ABA7] mt-0.5">
              {t('bosta.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowPickupModal(true)}
            className="px-3.5 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4B29] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{t('bosta.requestPickupBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="px-3.5 py-2 rounded-xl bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{testing ? t('bosta.testing') : t('bosta.testConnection')}</span>
          </button>
        </div>
      </div>

      {/* Key & Webhook Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="bg-white dark:bg-[#212523] border border-[#E4E1D8] dark:border-[#2E3532] rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <KeyRound className="w-4 h-4 text-[#113932] dark:text-[#2E8B78] flex-shrink-0" />
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-[#525855] dark:text-[#A3ABA7]">
                {t('bosta.apiKeyLabel')} ({status?.apiUrl || 'https://app.bosta.co'})
              </span>
              <span className="font-mono font-bold text-[#181A18] dark:text-[#F6F4EF] text-xs">
                {status?.hasApiKey
                  ? `${t('bosta.configured')} (${status.maskedApiKey || '••••'})`
                  : t('bosta.notConfigured')}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#212523] border border-[#E4E1D8] dark:border-[#2E3532] rounded-xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-4 h-4 text-[#113932] dark:text-[#2E8B78] flex-shrink-0" />
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-[#525855] dark:text-[#A3ABA7]">
                {t('bosta.webhookUrlLabel')}
              </span>
              <span className="font-mono text-[11px] text-[#181A18] dark:text-[#F6F4EF] truncate block">
                {webhookFullUrl}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyWebhook}
            className="px-2.5 py-1.5 rounded-lg bg-[#F6F4EF] hover:bg-[#DCE7E3] dark:bg-[#2A302D] text-[#113932] dark:text-[#F6F4EF] text-[11px] font-bold flex items-center gap-1 flex-shrink-0 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t('bosta.copied') : t('bosta.copyWebhook')}</span>
          </button>
        </div>
      </div>

      {/* Live Test / Pickup Result Banner */}
      {testResult && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
            testResult.connectionOk
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {testResult.connectionOk ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          )}
          <span>
            {testResult.connectionOk && testResult.citiesCount
              ? t('bosta.citiesSupported', { count: testResult.citiesCount })
              : testResult.message}
          </span>
        </div>
      )}

      {/* Bosta Courier Pickup Request Modal */}
      {showPickupModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('bosta.pickupModalTitle')}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#212523] border border-[#E4E1D8] dark:border-[#2E3532] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E1D8] dark:border-[#2E3532] pb-3">
              <h4 className="font-black text-sm text-[#181A18] dark:text-[#F6F4EF] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#D95D39]" />
                <span>{t('bosta.pickupModalTitle')}</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowPickupModal(false)}
                className="p-1.5 rounded-lg text-[#525855] hover:bg-[#F6F4EF] dark:hover:bg-[#2A302D] cursor-pointer"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSchedulePickup} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupDate')}</label>
                  <input
                    type="date"
                    required
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18] font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupSlot')}</label>
                  <select
                    value={pickupSlot}
                    onChange={(e) => setPickupSlot(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18] font-semibold"
                  >
                    <option value="10:00 to 13:00">10:00 - 13:00</option>
                    <option value="13:00 to 16:00">13:00 - 16:00</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupContactName')}</label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupContactPhone')}</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupPackages')}</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={packagesCount}
                    onChange={(e) => setPackagesCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18] font-bold"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupAddress')}</label>
                  <input
                    type="text"
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#525855] mb-1">{t('bosta.pickupNotes')}</label>
                <input
                  type="text"
                  value={pickupNotes}
                  onChange={(e) => setPickupNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E1D8] bg-[#F6F4EF] text-[#181A18]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPickupModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#F6F4EF] text-[#525855] font-bold cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={pickupSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#113932] hover:bg-[#0C2924] text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  {pickupSubmitting ? t('common.loading') : t('bosta.pickupSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
