import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search,
  MessageCircle,
  Phone,
  Ticket,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Truck,
  RotateCcw,
  CreditCard,
  ShieldCheck,
  ClipboardList,
  Heart,
  MapPin,
  HelpCircle,
  Settings,
  X,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

function getInitials(user) {
  const raw = user?.fullName || user?.name || user?.email || 'ES';
  const parts = String(raw).trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(raw).slice(0, 2).toUpperCase();
}

const FAQ_ITEMS = [
  {
    id: 'track-bosta',
    topic: 'orders',
    qAr: 'كيف أتتبع شحنتي عبر بوسطة؟',
    qEn: 'How do I track my Bosta shipment?',
    aAr: 'يمكنك متابعة حالة شحنتك لحظة بلحظة من صفحة «طلباتي»؛ تبدأ المراحل بتجهيز التاجر للطلب ثم تنتقل تلقائياً لتحديثات مندوب بوسطة المباشرة حتى التسليم.',
    aEn: 'Open "My Orders" to view real-time hybrid tracking: first seller preparation updates, then live Bosta courier milestones until delivery.',
  },
  {
    id: 'return-policy',
    topic: 'returns',
    qAr: 'ما هي سياسة الاسترجاع خلال 14 يوم؟',
    qEn: 'What is the 14-day return policy?',
    aAr: 'يمكنك طلب استرجاع أي منتج بحالته الأصلية خلال 14 يوماً من تاريخ الاستلام مباشرة من تفاصيل الطلب، مع مراجعة سريعة واسترداد كامل للمبلغ.',
    aEn: 'You can request a return for eligible items in original condition within 14 days of delivery directly from your order details.',
  },
  {
    id: 'payment-methods',
    topic: 'payment',
    qAr: 'ما هي طرق الدفع المتاحة؟',
    qEn: 'What payment methods are available?',
    aAr: 'نوفر حالياً الدفع الآمن عند الاستلام (نقداً لمندوب الشحن) لجميع الطلبات داخل مصر لضمان راحتك ومعاينة الشحنة قبل الدفع.',
    aEn: 'We currently support secure Cash on Delivery (COD) across Egypt so you can pay safely when your order arrives.',
  },
  {
    id: 'sell-on-egyshop',
    topic: 'account',
    qAr: 'كيف أبدأ البيع كتاجر على ايجي شوب؟',
    qEn: 'How do I start selling on EgyShop?',
    aAr: 'اضغط على «ابدأ البيع كتاجر» في الشريط العلوي وأنشئ حساب تاجر؛ بعد تفعيل المتجر يمكنك إضافة منتجاتك وإدارة الشحن عبر بوسطة من لوحة التاجر.',
    aEn: 'Click "Sell on EgyShop" in the top bar to register a seller account. Once active, you can list products and ship with Bosta from your seller portal.',
  },
  {
    id: 'account-security',
    topic: 'account',
    qAr: 'كيف أحمي حسابي وبياناتي الشخصية؟',
    qEn: 'How do I keep my account secure?',
    aAr: 'استخدم كلمة مرور قوية ولا تشارك رمز التحقق (OTP) مع أي شخص. يمكنك تحديث بياناتك وكلمة المرور في أي وقت من «إعدادات الحساب».',
    aEn: 'Use a strong password and never share your OTP code. You can update your credentials anytime in Account Settings.',
  },
];

const TOPICS = [
  {
    key: 'orders',
    icon: Truck,
    labelAr: 'الطلبات والشحن',
    labelEn: 'Orders & Shipping',
  },
  {
    key: 'returns',
    icon: RotateCcw,
    labelAr: 'الاسترجاع والاسترداد',
    labelEn: 'Returns & Refunds',
  },
  {
    key: 'payment',
    icon: CreditCard,
    labelAr: 'طرق الدفع',
    labelEn: 'Payment Methods',
  },
  {
    key: 'account',
    icon: ShieldCheck,
    labelAr: 'الحساب والأمان',
    labelEn: 'Account & Security',
  },
];

export default function HelpPage() {
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { user } = useAuth();
  const { wishlistIds } = useWishlist();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [openFaqId, setOpenFaqId] = useState('track-bosta');
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketOrderNo, setTicketOrderNo] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSubmitted, setTicketSubmitted] = useState(false);

  const wishlistCount = Array.isArray(wishlistIds)
    ? wishlistIds.length
    : wishlistIds instanceof Set
    ? wishlistIds.size
    : 0;

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (selectedTopic && item.topic !== selectedTopic) return false;
      if (!q) return true;
      const haystack = `${item.qAr} ${item.qEn} ${item.aAr} ${item.aEn}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, selectedTopic]);

  const handleTicketSubmit = (e) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) return;
    setTicketSubmitted(true);
  };

  const resetAndCloseModal = () => {
    setTicketModalOpen(false);
    setTicketSubmitted(false);
    setTicketSubject('');
    setTicketOrderNo('');
    setTicketMessage('');
  };

  const displayName =
    user?.fullName || user?.name || (isRTL ? 'زائر ايجي شوب' : 'EgyShop Guest');
  const displayEmail = user?.email || '';
  const initials = getInitials(user);

  const sidebarLinks = [
    {
      key: 'orders',
      to: '/orders',
      icon: ClipboardList,
      label: isRTL ? 'طلباتي' : 'My Orders',
      active: false,
    },
    {
      key: 'wishlist',
      to: '/wishlist',
      icon: Heart,
      label: isRTL ? `المفضلة (${wishlistCount})` : `Wishlist (${wishlistCount})`,
      active: false,
    },
    {
      key: 'addresses',
      to: '/profile',
      icon: MapPin,
      label: isRTL ? 'العناوين المحفوظة' : 'Saved Addresses',
      active: false,
    },
    {
      key: 'payment',
      to: '/profile',
      icon: CreditCard,
      label: isRTL ? 'طرق الدفع' : 'Payment Methods',
      active: false,
    },
    {
      key: 'help',
      to: '/help',
      icon: HelpCircle,
      label: isRTL ? 'مركز المساعدة' : 'Help Center',
      active: true,
    },
    {
      key: 'settings',
      to: '/profile',
      icon: Settings,
      label: isRTL ? 'إعدادات الحساب' : 'Account Settings',
      active: false,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-120px)] bg-[#F6F4EF] dark:bg-[#111413] py-6 lg:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Account Sidebar */}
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
                return (
                  <Link
                    key={navItem.key}
                    to={navItem.to}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition-colors ${
                      navItem.active
                        ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-extrabold'
                        : 'text-[#5C6662] dark:text-[#A6B0AC] font-semibold hover:bg-[#F6F4EF] dark:hover:bg-[#202724] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{navItem.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* Main Help Column */}
          <main className="lg:col-span-9 space-y-5">
            {/* Page Title & Live Status Pill */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl sm:text-3xl font-black text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'مركز المساعدة والتواصل' : 'Help & Contact Center'}
              </h1>

              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E3F3EC] dark:bg-[#172E26] border border-[#22A06B]/20 text-[#137A55] dark:text-[#34B387] text-xs font-extrabold">
                <span className="w-2 h-2 rounded-full bg-[#22A06B] dark:bg-[#34B387]" />
                <span>
                  {isRTL
                    ? 'الدعم متاح الآن • متوسط الرد دقيقتين'
                    : 'Support Online • Avg reply 2 mins'}
                </span>
              </span>
            </div>

            {/* Hero Support Banner */}
            <section className="relative overflow-hidden rounded-3xl bg-[#113932] border border-[#1F544A] p-6 sm:p-8 text-[#F6F4EF] shadow-sm">
              {/* Subtle geometric rings */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -end-16 w-64 h-64 rounded-full border border-white/10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 end-10 w-72 h-72 rounded-full border border-[#48A996]/15"
              />

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex-1 max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-black text-[#F6F4EF] leading-tight">
                    {isRTL
                      ? 'كيف يمكننا مساعدتك اليوم؟'
                      : 'How can we help you today?'}
                  </h2>
                  <p className="text-sm text-[#DCE7E3]/90 dark:text-[#A6B0AC] mt-2">
                    {isRTL
                      ? 'فريق ايجي شوب جاهز لمساعدتك في طلباتك والشحن والاسترجاع'
                      : 'The EgyShop team is ready to assist with your orders, shipping, and returns.'}
                  </p>

                  {/* Search FAQs Pill */}
                  <div className="mt-5 relative max-w-md">
                    <Search className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isRTL
                          ? 'ابحث في الأسئلة الشائعة...'
                          : 'Search frequently asked questions...'
                      }
                      className="w-full rounded-full bg-white dark:bg-[#1A1F1D] border border-transparent dark:border-[#2A332F] ps-11 pe-4 py-2.5 text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:ring-2 focus:ring-[#48A996]"
                    />
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setTicketModalOpen(true)}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#D95D39] dark:bg-[#E56B47] hover:bg-[#C24E2D] text-white font-extrabold text-sm shadow-md transition-all active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {isRTL ? 'ابدأ محادثة مباشرة' : 'Start Live Chat'}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* 3 Quick Contact Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* WhatsApp */}
              <a
                href="https://wa.me/201000000000"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm hover:border-[#113932]/30 dark:hover:border-[#48A996]/50 transition-all flex items-center gap-4 group"
              >
                <div className="w-12 h-12 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                    {isRTL ? 'واتساب سريع' : 'Quick WhatsApp'}
                  </h3>
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5 truncate">
                    {isRTL ? 'رد فوري على مدار اليوم' : 'Instant reply all day'}
                  </p>
                </div>
              </a>

              {/* Phone Call */}
              <a
                href="tel:19842"
                className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm hover:border-[#113932]/30 dark:hover:border-[#48A996]/50 transition-all flex items-center gap-4 group"
              >
                <div className="w-12 h-12 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                    {isRTL ? 'اتصال هاتفي' : 'Phone Support'}
                  </h3>
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5 truncate">
                    {isRTL
                      ? '19842 • يومياً 9 ص – 11 م'
                      : '19842 • Daily 9 AM – 11 PM'}
                  </p>
                </div>
              </a>

              {/* Support Tickets */}
              <button
                type="button"
                onClick={() => setTicketModalOpen(true)}
                className="text-start bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm hover:border-[#113932]/30 dark:hover:border-[#48A996]/50 transition-all flex items-center gap-4 group"
              >
                <div className="w-12 h-12 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Ticket className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-sm text-[#111413] dark:text-[#F6F4EF]">
                    {isRTL ? 'تذاكر الدعم' : 'Support Tickets'}
                  </h3>
                  <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-0.5 truncate">
                    {isRTL
                      ? 'افتح تذكرة أو تابع حالتها'
                      : 'Open a ticket or track status'}
                  </p>
                </div>
              </button>
            </section>

            {/* Lower Grid: FAQs + Popular Topics */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* FAQs Accordion Card */}
              <div className="lg:col-span-7 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="text-lg font-black text-[#111413] dark:text-[#F6F4EF]">
                    {isRTL ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}
                  </h2>
                  {selectedTopic && (
                    <button
                      type="button"
                      onClick={() => setSelectedTopic(null)}
                      className="text-xs font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                    >
                      {isRTL ? 'عرض الكل' : 'Show All'}
                    </button>
                  )}
                </div>

                {filteredFaqs.length === 0 ? (
                  <p className="text-sm text-[#6E7874] dark:text-[#A6B0AC] py-6 text-center">
                    {isRTL
                      ? 'لم نجد أسئلة مطابقة لبحثك. يمكنك فتح تذكرة دعم وسنرد عليك فوراً.'
                      : 'No matching FAQs found. Open a support ticket and we will help right away.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#113932]/10 dark:divide-[#2A332F]">
                    {filteredFaqs.map((faq) => {
                      const isOpen = openFaqId === faq.id;
                      return (
                        <div key={faq.id} className="py-3.5 first:pt-1 last:pb-1">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFaqId((prev) =>
                                prev === faq.id ? null : faq.id
                              )
                            }
                            className="w-full flex items-center justify-between gap-3 text-start"
                          >
                            <span className="font-bold text-sm text-[#111413] dark:text-[#F6F4EF]">
                              {isRTL ? faq.qAr : faq.qEn}
                            </span>
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 text-[#113932] dark:text-[#48A996] shrink-0" />
                            ) : isRTL ? (
                              <ChevronLeft className="w-4 h-4 text-[#6E7874] shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#6E7874] shrink-0" />
                            )}
                          </button>

                          {isOpen && (
                            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#5C6662] dark:text-[#A6B0AC]">
                              {isRTL ? faq.aAr : faq.aEn}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Popular Topics 2x2 Card */}
              <div className="lg:col-span-5 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 sm:p-6 shadow-sm">
                <h2 className="text-lg font-black text-[#111413] dark:text-[#F6F4EF] mb-4">
                  {isRTL ? 'المواضيع الشائعة' : 'Popular Topics'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TOPICS.map((topic) => {
                    const Icon = topic.icon;
                    const isSelected = selectedTopic === topic.key;
                    return (
                      <button
                        key={topic.key}
                        type="button"
                        onClick={() =>
                          setSelectedTopic((prev) =>
                            prev === topic.key ? null : topic.key
                          )
                        }
                        className={`flex items-center gap-3 p-3.5 rounded-2xl border text-start transition-all ${
                          isSelected
                            ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] border-[#113932] dark:border-[#48A996] text-[#113932] dark:text-[#48A996]'
                            : 'bg-[#F6F4EF] dark:bg-[#232C29] border-[#113932]/10 dark:border-[#2A332F] text-[#111413] dark:text-[#F6F4EF] hover:border-[#113932]/30 dark:hover:border-[#48A996]/40'
                        }`}
                      >
                        <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center shrink-0 shadow-xs">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="font-extrabold text-xs leading-snug">
                          {isRTL ? topic.labelAr : topic.labelEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </main>
        </div>
      </div>

      {/* Support Ticket / Live Message Modal */}
      {ticketModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#202724] rounded-3xl border border-[#113932]/15 dark:border-[#2A332F] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'فتح تذكرة دعم جديدة' : 'Open Support Ticket'}
              </h3>
              <button
                type="button"
                onClick={resetAndCloseModal}
                className="w-8 h-8 rounded-full bg-[#F6F4EF] dark:bg-[#1A1F1D] text-[#6E7874] hover:text-[#111413] dark:hover:text-[#F6F4EF] flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {ticketSubmitted ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-14 h-14 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                  {isRTL
                    ? 'تم استلام رسالتك بنجاح'
                    : 'Your message has been received'}
                </h4>
                <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC]">
                  {isRTL
                    ? 'سيتواصل معك فريق دعم ايجي شوب خلال دقيقتين عبر البريد الإلكتروني أو الهاتف.'
                    : 'Our support team will reach out shortly via email or phone.'}
                </p>
                <button
                  type="button"
                  onClick={resetAndCloseModal}
                  className="mt-2 px-6 py-2.5 rounded-full bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] text-xs font-extrabold"
                >
                  {isRTL ? 'حسناً' : 'Done'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleTicketSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                    {isRTL ? 'موضوع المشكلة' : 'Subject'}
                  </label>
                  <input
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder={
                      isRTL
                        ? 'مثال: استفسار عن موعد التوصيل'
                        : 'e.g. Delivery timing inquiry'
                    }
                    className="w-full rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] px-3.5 py-2.5 text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#48A996]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                    {isRTL ? 'رقم الطلب (اختياري)' : 'Order Number (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={ticketOrderNo}
                    onChange={(e) => setTicketOrderNo(e.target.value)}
                    placeholder="#EGY-4920"
                    className="w-full rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] px-3.5 py-2.5 text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#48A996]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111413] dark:text-[#F6F4EF] mb-1.5">
                    {isRTL ? 'تفاصيل الرسالة' : 'Message Details'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder={
                      isRTL
                        ? 'اكتب تفاصيل استفسارك هنا...'
                        : 'Describe your question or issue...'
                    }
                    className="w-full rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] px-3.5 py-2.5 text-sm text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] focus:outline-none focus:border-[#48A996] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>{isRTL ? 'إرسال للتواصل الفوري' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
