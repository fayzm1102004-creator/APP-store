import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Plus,
  Compass,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export default function AddressBookCard({
  addresses = [],
  loading = false,
  onAddNewAddress,
  onEditAddress,
  onDeleteAddress,
  onSetDefault,
}) {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const [showAll, setShowAll] = useState(false);

  const displayedAddresses = showAll ? addresses : addresses.slice(0, 4);

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E4E1D8] shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E4E1D8] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-black text-[#181A18]">
              {t('profile.egyptianAddressBook', 'دفتر العناوين المصري')}
            </h2>
            <p className="text-[11px] text-[#525855]">
              {t('profile.addressesCount', {
                count: addresses.length,
                defaultValue: `${addresses.length} عناوين مسجلة لسرعة التوصيل`,
              })}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddNewAddress}
          className="px-3.5 py-1.5 bg-[#113932] hover:bg-[#0C2924] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('profile.addAddress', 'إضافة عنوان جديد')}</span>
        </button>
      </div>

      {/* Address Grid or Empty State */}
      {loading ? (
        <div className="py-8 text-center text-xs text-[#525855]">
          {t('common.loading', 'جاري التحميل...')}
        </div>
      ) : addresses.length === 0 ? (
        <div className="p-8 text-center bg-[#F6F4EF] rounded-2xl border border-dashed border-[#E4E1D8] space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-white text-slate-400 border border-[#E4E1D8] flex items-center justify-center mx-auto shadow-sm">
            <MapPin className="w-6 h-6" />
          </div>
          <div className="max-w-xs mx-auto">
            <p className="text-xs font-bold text-[#181A18]">
              {isRTL ? 'لم تقم بحفظ أي عنوان بعد' : 'No Saved Addresses Yet'}
            </p>
            <p className="text-[11px] text-[#525855] mt-0.5 leading-relaxed">
              {t('profile.noAddresses', 'لا توجد عناوين مسجلة. أضف عنوانك لاستخدامه تلقائياً في الشحن والدفع.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onAddNewAddress}
            className="px-4 py-2 bg-[#113932] hover:bg-[#0C2924] text-white font-bold text-xs rounded-xl inline-flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('profile.addAddress', 'إضافة عنوان جديد')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedAddresses.map((addr) => (
              <div
                key={`web-addr-${addr.id}`}
                className="bg-[#F6F4EF] rounded-2xl p-4 border border-[#E4E1D8] hover:border-[#113932]/30 shadow-sm transition-all space-y-2.5 relative flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-xs text-[#181A18] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#113932]" />
                      <span>{addr.label || t('profile.defaultDelivery', 'عنوان التوصيل')}</span>
                    </span>

                    {addr.isDefault ? (
                      <span className="bg-[#DCE7E3] text-[#113932] border border-[#B6CEC6] text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {t('profile.defaultBadge', 'افتراضي')}
                      </span>
                    ) : onSetDefault ? (
                      <button
                        type="button"
                        onClick={() => onSetDefault(addr)}
                        className="text-[11px] text-[#525855] hover:text-[#113932] underline font-medium"
                      >
                        {t('profile.setDefault', 'تعيين كافتراضي')}
                      </button>
                    ) : null}
                  </div>

                  <div className="text-xs text-[#525855] space-y-0.5">
                    <p className="font-bold text-[#181A18]">
                      {addr.recipientName} • <span dir="ltr" className="font-mono">{addr.recipientPhone}</span>
                    </p>
                    <p className="text-[#181A18]">
                      {addr.governorate}، {addr.city}، {addr.area}
                    </p>
                    <p className="text-[#525855] text-[11px]">
                      {addr.streetBuilding}
                    </p>
                    {(addr.buildingNumber || addr.floor || addr.apartment || addr.landmark) && (
                      <p className="text-[10px] text-[#858C88]">
                        {[
                          addr.buildingNumber && `${isRTL ? 'مبنى' : 'Bldg'} ${addr.buildingNumber}`,
                          addr.floor && `${isRTL ? 'طابق' : 'Floor'} ${addr.floor}`,
                          addr.apartment && `${isRTL ? 'شقة' : 'Apt'} ${addr.apartment}`,
                          addr.landmark && `${isRTL ? 'علامة مميزة:' : 'Landmark:'} ${addr.landmark}`,
                        ].filter(Boolean).join(' • ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E4E1D8] flex items-center justify-between text-xs">
                  <span className="text-[11px] flex items-center gap-1 text-emerald-700 font-bold">
                    {addr.latitude && addr.longitude && (
                      <>
                        <Compass className="w-3 h-3" />
                        <span>GPS</span>
                      </>
                    )}
                  </span>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onEditAddress(addr)}
                      className="text-xs text-[#113932] hover:text-[#0C2924] font-bold flex items-center gap-1"
                      title={t('common.edit')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>{isRTL ? 'تعديل' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAddress(addr.id)}
                      className="text-xs text-red-600 hover:text-red-700 font-bold flex items-center gap-1"
                      title={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('common.delete')}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {addresses.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="w-full py-2 bg-[#F6F4EF] hover:bg-[#DCE7E3] text-[#113932] font-bold text-xs rounded-xl flex items-center justify-center gap-1 transition-colors"
            >
              <span>{showAll ? (isRTL ? 'عرض أقل' : 'Show Less') : (isRTL ? `عرض كل العناوين (${addresses.length})` : `Show All (${addresses.length})`)}</span>
              {showAll ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
