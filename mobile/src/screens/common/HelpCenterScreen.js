import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Linking,
  Platform,
  StatusBar,
  I18nManager,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openWhatsApp } from '../../utils/whatsapp';
import { getSupportEmail, getSupportPhone } from '../../utils/appLinks';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const SUPPORT_PHONE = getSupportPhone();
const SUPPORT_EMAIL = getSupportEmail();

export default function HelpCenterScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language?.startsWith('ar') || I18nManager.isRTL;
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [expandedFaqId, setExpandedFaqId] = useState(null);
  const [showAllFaqs, setShowAllFaqs] = useState(false);

  // Support Ticket Modal State
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [ticketOrderNo, setTicketOrderNo] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  const topics = useMemo(
    () => [
      {
        key: 'shipping',
        label: t('helpCenter.topicShipping', 'الشحن والتوصيل'),
        icon: 'truck-fast-outline',
      },
      {
        key: 'returns',
        label: t('helpCenter.topicReturns', 'الاسترجاع'),
        icon: 'keyboard-return',
      },
      {
        key: 'payment',
        label: t('helpCenter.topicPayment', 'الدفع والمحفظة'),
        icon: 'credit-card-outline',
      },
      {
        key: 'account',
        label: t('helpCenter.topicAccount', 'حسابي'),
        icon: 'account-circle-outline',
      },
    ],
    [t]
  );

  const allFaqs = useMemo(
    () => [
      {
        id: 'delivery-time',
        topic: 'shipping',
        q: t('helpCenter.faqDeliveryTimeQ', 'كم تستغرق مدة التوصيل؟'),
        a: t(
          'helpCenter.faqDeliveryTimeA',
          'يتم التوصيل عبر بوسطة إكسبريس خلال 1 إلى 2 يوم عمل داخل القاهرة والجيزة، ومن 2 إلى 5 أيام عمل لباقي المحافظات.'
        ),
      },
      {
        id: 'return-request',
        topic: 'returns',
        q: t('helpCenter.faqReturnRequestQ', 'كيف أطلب استرجاع منتج؟'),
        a: t(
          'helpCenter.faqReturnRequestA',
          'افتح صفحة طلباتي، اختر الطلب المستلم، ثم اضغط على «طلب إرجاع» خلال 14 يوماً من الاستلام.'
        ),
      },
      {
        id: 'cod-available',
        topic: 'payment',
        q: t('helpCenter.faqCodAvailableQ', 'هل الدفع عند الاستلام متاح؟'),
        a: t(
          'helpCenter.faqCodAvailableA',
          'نعم، يمكنك الدفع نقداً عند الاستلام بعد فحص الطرد ظاهرياً مع مندوب التوصيل.'
        ),
      },
      {
        id: 'track-order',
        topic: 'shipping',
        q: t('helpCenter.faqTrackOrderQ', 'كيف أتابع حالة شحنتي؟'),
        a: t(
          'helpCenter.faqTrackOrderA',
          'من صفحة حسابي أو طلباتي يمكنك متابعة خطوات الشحنة لحظياً ومعرفة رقم بوليصة بوسطة.'
        ),
      },
      {
        id: 'edit-account',
        topic: 'account',
        q: t('helpCenter.faqEditAccountQ', 'كيف أعدّل بيانات حسابي أو عناويني؟'),
        a: t(
          'helpCenter.faqEditAccountA',
          'من صفحة حسابي يمكنك تعديل الاسم، إضافة أو تحديث العناوين المحفوظة، وتغيير كلمة المرور.'
        ),
      },
    ],
    [t]
  );

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allFaqs.filter((item) => {
      const matchesTopic = !selectedTopic || item.topic === selectedTopic;
      const matchesQuery =
        !q || item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
      return matchesTopic && matchesQuery;
    });
    if (!showAllFaqs && !selectedTopic && !q) {
      return list.slice(0, 3);
    }
    return list;
  }, [allFaqs, searchQuery, selectedTopic, showAllFaqs]);

  const handleOpenWhatsApp = async (customMessage = null) => {
    const message =
      customMessage ||
      (isRTL
        ? 'مرحباً فريق دعم Egy-Shop، أحتاج مساعدة بخصوص حسابي أو طلبي.'
        : 'Hello Egy-Shop support team, I need assistance with my account or order.');
    const opened = await openWhatsApp(SUPPORT_PHONE, message);
    if (!opened) {
      Alert.alert(
        t('helpCenter.whatsapp', 'واتساب'),
        `${SUPPORT_PHONE}\n${SUPPORT_EMAIL}`
      );
    }
  };

  const handleCallSupport = async () => {
    try {
      const url = `tel:${SUPPORT_PHONE}`;
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t('helpCenter.callUs', 'اتصل بنا'), SUPPORT_PHONE);
      }
    } catch {
      Alert.alert(t('helpCenter.callUs', 'اتصل بنا'), SUPPORT_PHONE);
    }
  };

  const handleEmailSupport = async () => {
    try {
      const subject = encodeURIComponent(
        isRTL ? 'استفسار دعم فني - Egy-Shop' : 'Support Inquiry - Egy-Shop'
      );
      const url = `mailto:${SUPPORT_EMAIL}?subject=${subject}`;
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t('helpCenter.emailUs', 'راسلنا'), SUPPORT_EMAIL);
      }
    } catch {
      Alert.alert(t('helpCenter.emailUs', 'راسلنا'), SUPPORT_EMAIL);
    }
  };

  const handleSubmitTicket = async () => {
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      Alert.alert(
        t('common.error'),
        t('helpCenter.ticketFillRequired', 'يرجى إدخال عنوان وتفاصيل المشكلة')
      );
      return;
    }

    const formatted = [
      isRTL ? 'تذكرة دعم فني - Egy-Shop' : 'Support Ticket - Egy-Shop',
      ticketOrderNo.trim()
        ? `${t('helpCenter.ticketOrderNumber', 'رقم الطلب')}: ${ticketOrderNo.trim()}`
        : null,
      `${t('helpCenter.ticketSubject', 'العنوان')}: ${ticketSubject.trim()}`,
      `${t('helpCenter.ticketMessage', 'التفاصيل')}: ${ticketMessage.trim()}`,
    ]
      .filter(Boolean)
      .join('\n');

    setTicketModalVisible(false);
    setTicketOrderNo('');
    setTicketSubject('');
    setTicketMessage('');

    const opened = await openWhatsApp(SUPPORT_PHONE, formatted);
    if (!opened) {
      Alert.alert(
        t('common.success'),
        t('helpCenter.ticketSentSuccess', 'تم تجهيز تذكرتك وتحويلك لفريق الدعم الفني.')
      );
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.screenBg}
      />

      {/* ─── 0. Top Integrated Header ─── */}
      <View
        style={[
          styles.topHeaderBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 14 : 12) + 6,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={[styles.topHeaderStart, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={t('common.back', 'رجوع')}
            onPress={() => navigation.goBack()}
            style={styles.backCircleBtn}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={isRTL ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.textPrimary}
            />
          </TouchableOpacity>

          <Text style={styles.topHeaderTitle}>{t('helpCenter.title', 'مركز المساعدة')}</Text>
        </View>

        <View style={[styles.onlinePill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlinePillText}>{t('helpCenter.onlineNow', 'متاح الآن')}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ─── 1. Greeting & Search Input ─── */}
        <Text style={[styles.greetingText, { textAlign: isRTL ? 'right' : 'left' }]}>
          {t('helpCenter.greeting', 'كيف نقدر نساعدك اليوم؟')}
        </Text>

        <View style={[styles.searchBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textPrimary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('helpCenter.searchPlaceholder', 'ابحث عن سؤالك أو رقم الطلب...')}
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { textAlign: isRTL ? 'right' : 'left' }]}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* ─── 2. Live Chat Hero Banner ─── */}
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.9}
          onPress={() => handleOpenWhatsApp()}
          style={[styles.liveChatCard, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          <View style={[styles.liveChatStart, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.liveChatIconCircle}>
              <MaterialCommunityIcons name="chat-processing-outline" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.liveChatTitle}>
                {t('helpCenter.liveChatTitle', 'المحادثة المباشرة')}
              </Text>
              <Text style={styles.liveChatSub}>
                {t('helpCenter.liveChatSub', 'متوسط الرد أقل من دقيقتين')}
              </Text>
            </View>
          </View>

          <View style={styles.liveChatCtaPill}>
            <Text style={styles.liveChatCtaText}>{t('helpCenter.startNow', 'ابدأ الآن')}</Text>
          </View>
        </TouchableOpacity>

        {/* ─── 3. 3 Quick Contact Channel Cards ─── */}
        <View style={[styles.contactGridRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.82}
            onPress={() => handleOpenWhatsApp()}
            style={styles.contactCard}
          >
            <View style={styles.contactIconCircle}>
              <MaterialCommunityIcons name="whatsapp" size={22} color={colors.primary} />
            </View>
            <Text style={styles.contactLabel}>{t('helpCenter.whatsapp', 'واتساب')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.82}
            onPress={handleCallSupport}
            style={styles.contactCard}
          >
            <View style={styles.contactIconCircle}>
              <MaterialCommunityIcons name="phone-outline" size={21} color={colors.primary} />
            </View>
            <Text style={styles.contactLabel}>{t('helpCenter.callUs', 'اتصل بنا')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            activeOpacity={0.82}
            onPress={handleEmailSupport}
            style={styles.contactCard}
          >
            <View style={styles.contactIconCircle}>
              <MaterialCommunityIcons name="email-outline" size={21} color={colors.primary} />
            </View>
            <Text style={styles.contactLabel}>{t('helpCenter.emailUs', 'راسلنا')}</Text>
          </TouchableOpacity>
        </View>

        {/* ─── 4. Popular Topics 2×2 Grid ─── */}
        <Text style={[styles.sectionTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
          {t('helpCenter.popularTopics', 'المواضيع الشائعة')}
        </Text>

        <View style={[styles.topicsGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {topics.map((topic) => {
            const isSelected = selectedTopic === topic.key;
            return (
              <TouchableOpacity
                key={topic.key}
                accessible={true}
                accessibilityRole="button"
                activeOpacity={0.82}
                onPress={() => setSelectedTopic((prev) => (prev === topic.key ? null : topic.key))}
                style={[
                  styles.topicCard,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  isSelected && styles.topicCardActive,
                ]}
              >
                <View style={styles.topicIconBox}>
                  <MaterialCommunityIcons name={topic.icon} size={19} color={colors.primary} />
                </View>
                <Text
                  style={[styles.topicLabel, { textAlign: isRTL ? 'right' : 'left' }]}
                  numberOfLines={1}
                >
                  {topic.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ─── 5. Frequently Asked Questions Accordion ─── */}
        <View style={[styles.faqHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Text style={styles.sectionTitleInline}>
            {t('helpCenter.faqTitle', 'الأسئلة الشائعة')}
          </Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => {
              setSelectedTopic(null);
              setSearchQuery('');
              setShowAllFaqs((prev) => !prev);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.viewAllLink}>{t('helpCenter.viewAll', 'عرض الكل')}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.faqCard}>
          {filteredFaqs.length === 0 ? (
            <View style={styles.noFaqBox}>
              <Text style={styles.noFaqText}>
                {t(
                  'helpCenter.noFaqMatch',
                  'لم نجد إجابة مطابقة لبحثك. تواصل معنا مباشرة أو افتح تذكرة دعم.'
                )}
              </Text>
            </View>
          ) : (
            filteredFaqs.map((faq, idx) => {
              const isExpanded = expandedFaqId === faq.id;
              return (
                <View
                  key={faq.id}
                  style={[idx < filteredFaqs.length - 1 && styles.faqItemDivider]}
                >
                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    activeOpacity={0.75}
                    onPress={() => setExpandedFaqId((prev) => (prev === faq.id ? null : faq.id))}
                    style={[styles.faqRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                  >
                    <Text
                      style={[styles.faqQuestion, { textAlign: isRTL ? 'right' : 'left' }]}
                    >
                      {faq.q}
                    </Text>
                    <MaterialCommunityIcons
                      name={isExpanded ? 'chevron-up' : isRTL ? 'chevron-left' : 'chevron-right'}
                      size={20}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>

                  {isExpanded && (
                    <Text style={[styles.faqAnswer, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {faq.a}
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ─── 6. Sticky Bottom Support Ticket Strip ─── */}
      <View
        style={[
          styles.bottomTicketBar,
          {
            paddingBottom: Math.max(insets.bottom, 14),
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Text style={styles.bottomTicketPrompt} numberOfLines={1}>
          {t('helpCenter.needOrderHelp', 'تحتاج مساعدة في طلب معين؟')}
        </Text>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          activeOpacity={0.82}
          onPress={() => setTicketModalVisible(true)}
          style={styles.openTicketPill}
        >
          <Text style={styles.openTicketPillText}>{t('helpCenter.openTicket', 'فتح تذكرة')}</Text>
        </TouchableOpacity>
      </View>

      {/* ─── MODAL: Open Support Ticket ─── */}
      <Modal
        visible={ticketModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTicketModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.modalTitle}>
                {t('helpCenter.ticketModalTitle', 'فتح تذكرة دعم جديدة')}
              </Text>
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => setTicketModalVisible(false)}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('helpCenter.ticketOrderNumber', 'رقم الطلب (اختياري)')}
            </Text>
            <TextInput
              value={ticketOrderNo}
              onChangeText={setTicketOrderNo}
              placeholder={t('helpCenter.ticketOrderPlaceholder', 'مثال: #1042')}
              placeholderTextColor={colors.textMuted}
              style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
            />

            <Text style={[styles.modalLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('helpCenter.ticketSubject', 'عنوان المشكلة')} *
            </Text>
            <TextInput
              value={ticketSubject}
              onChangeText={setTicketSubject}
              placeholder={t('helpCenter.ticketSubjectPlaceholder', 'مثال: تأخر توصيل الشحنة')}
              placeholderTextColor={colors.textMuted}
              style={[styles.modalInput, { textAlign: isRTL ? 'right' : 'left' }]}
            />

            <Text style={[styles.modalLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('helpCenter.ticketMessage', 'تفاصيل المشكلة')} *
            </Text>
            <TextInput
              value={ticketMessage}
              onChangeText={setTicketMessage}
              placeholder={t(
                'helpCenter.ticketMessagePlaceholder',
                'اشرح لنا كيف يمكننا مساعدتك بالتفصيل...'
              )}
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={[
                styles.modalInput,
                styles.modalTextArea,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
            />

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              activeOpacity={0.85}
              onPress={handleSubmitTicket}
              style={styles.modalSubmitBtn}
            >
              <Text style={styles.modalSubmitBtnText}>
                {t('helpCenter.ticketSendBtn', 'إرسال التذكرة')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  root: {
    flex: 1,
    backgroundColor: c.screenBg,
  },
  topHeaderBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: c.screenBg,
  },
  topHeaderStart: {
    alignItems: 'center',
    gap: 12,
  },
  backCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: c.cardBg,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.05,
        shadowRadius: 5,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  topHeaderTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: c.textPrimary,
  },
  onlinePill: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: isDark ? '#172E26' : c.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: isDark ? '#34B387' : c.success,
  },
  onlinePillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: isDark ? '#34B387' : c.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
  },
  greetingText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 10,
  },
  searchBar: {
    alignItems: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    height: 48,
    paddingHorizontal: 14,
    gap: 10,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.04,
        shadowRadius: 6,
      },
      android: { elevation: 1.5 },
      default: {},
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: c.textPrimary,
  },
  liveChatCard: {
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: c.promoBg,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    gap: 12,
    borderWidth: isDark ? 1 : 0,
    borderColor: c.promoBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#113932',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: isDark ? 0.35 : 0.16,
        shadowRadius: 12,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  liveChatStart: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  liveChatIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveChatTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  liveChatSub: {
    fontSize: 12,
    color: isDark ? c.textSecondary : 'rgba(229, 237, 233, 0.85)',
    marginTop: 2,
  },
  liveChatCtaPill: {
    backgroundColor: c.accent,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  liveChatCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  contactGridRow: {
    gap: 10,
    marginBottom: 20,
  },
  contactCard: {
    flex: 1,
    backgroundColor: c.cardBg,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.border,
    gap: 8,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.04,
        shadowRadius: 6,
      },
      android: { elevation: 1.5 },
      default: {},
    }),
  },
  contactIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
    marginBottom: 10,
  },
  sectionTitleInline: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
  },
  topicsGrid: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 20,
  },
  topicCard: {
    width: '48.2%',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.cardBg,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.04,
        shadowRadius: 5,
      },
      android: { elevation: 1.5 },
      default: {},
    }),
  },
  topicCardActive: {
    borderColor: c.primary,
    borderWidth: 1.6,
  },
  topicIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: c.textPrimary,
  },
  faqHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  viewAllLink: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
  faqCard: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.2 : 0.04,
        shadowRadius: 6,
      },
      android: { elevation: 1.5 },
      default: {},
    }),
  },
  faqItemDivider: {
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  faqRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    gap: 10,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: c.textPrimary,
  },
  faqAnswer: {
    fontSize: 12.5,
    lineHeight: 20,
    color: c.textSecondary,
    paddingBottom: 14,
  },
  noFaqBox: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  noFaqText: {
    fontSize: 13,
    color: c.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  bottomTicketBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: c.elevatedBg,
    borderTopWidth: 1,
    borderTopColor: c.border,
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 10,
  },
  bottomTicketPrompt: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: c.textSecondary,
  },
  openTicketPill: {
    backgroundColor: c.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  openTicketPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.primary,
  },
  // Ticket Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: c.cardBg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: c.textPrimary,
  },
  modalLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: c.textPrimary,
    marginTop: 10,
    marginBottom: 4,
  },
  modalInput: {
    backgroundColor: c.screenBg,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: c.textPrimary,
  },
  modalTextArea: {
    minHeight: 96,
  },
  modalSubmitBtn: {
    backgroundColor: c.primary,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  modalSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
}));
