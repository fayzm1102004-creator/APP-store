import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  Platform,
  KeyboardAvoidingView,
  StyleSheet,
  I18nManager,
  Share,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSellerWallet, requestPayout, getSellerPayouts } from '../../api/walletApi';
import { fetchSafeAppConfig } from '../../api/configApi';
import { formatCurrency } from '../../utils/currency';
import { isValidEgyptianPhone } from '../../utils/egyptianPhone';
import {
  getWalletTxTypeLabel,
  getPayoutStatusLabel,
  getPayoutMethodLabel,
} from '../../utils/enumTranslations';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';

export default function SellerWalletScreen({ navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 24;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [payoutsEnabled, setPayoutsEnabled] = useState(false);
  const [wallet, setWallet] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'payouts'

  // Payout Request Modal
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('InstaPay'); // 'InstaPay' | 'VodafoneCash' | 'BankTransfer'
  const [destinationAccount, setDestinationAccount] = useState('');
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [payoutError, setPayoutError] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const config = await fetchSafeAppConfig();
      const canShowWallet = Boolean(config.walletEnabled || config.vendorPayoutsEnabled);
      setWalletEnabled(canShowWallet);
      setPayoutsEnabled(Boolean(config.vendorPayoutsEnabled));

      if (!canShowWallet) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const [walletRes, payoutsRes] = await Promise.all([
        getSellerWallet().catch((e) => {
          console.warn('Failed to fetch seller wallet', e);
          return { data: null };
        }),
        getSellerPayouts().catch((e) => {
          console.warn('Failed to fetch seller payouts', e);
          return { data: [] };
        }),
      ]);

      if (walletRes?.data) setWallet(walletRes.data);
      if (Array.isArray(payoutsRes?.data)) setPayouts(payoutsRes.data);
    } catch (err) {
      console.error('Wallet screen load error', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const availableBalance = Number(wallet?.balance ?? wallet?.availableBalance ?? 0);
  const pendingBalance = Number(wallet?.pendingClearanceAmount ?? wallet?.pendingBalance ?? 0);
  const totalEarned = Number(wallet?.totalEarnings ?? wallet?.totalEarned ?? 0);
  const commissionPercent = Number(wallet?.commissionPercent ?? 10);
  const transactions = useMemo(
    () => (Array.isArray(wallet?.transactions) ? wallet.transactions : []),
    [wallet]
  );

  const totalWithdrawn = useMemo(() => {
    return payouts
      .filter((p) => p.status === 'Completed' || p.status === 'Approved')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }, [payouts]);

  const lastPayoutDateLabel = useMemo(() => {
    if (!payouts.length || !payouts[0]?.createdAt) return t('sellerWallet.noPayoutsYet');
    const formatted = new Date(payouts[0].createdAt).toLocaleDateString(
      isRTL ? 'ar-EG' : 'en-US',
      { month: 'short', day: 'numeric' }
    );
    return t('sellerWallet.lastPayoutPrefix', { date: formatted });
  }, [payouts, isRTL, t]);

  const latestPayoutMethod = payouts[0]?.method || payoutMethod || 'InstaPay';
  const latestPayoutMethodLabel = getPayoutMethodLabel(latestPayoutMethod, t);

  const handleOpenPayoutModal = () => {
    setPayoutAmount('');
    setPayoutMethod(latestPayoutMethod);
    setDestinationAccount(payouts[0]?.destinationAccount || '');
    setPayoutError(null);
    setShowPayoutModal(true);
  };

  const handleShareStatement = async () => {
    try {
      const msg = t('sellerWallet.statementSummary', {
        available: formatCurrency(availableBalance),
        pending: formatCurrency(pendingBalance),
        earned: formatCurrency(totalEarned),
        withdrawn: formatCurrency(totalWithdrawn),
      });
      await Share.share({ message: msg });
    } catch {
      // User cancelled share
    }
  };

  const handleSubmitPayout = async () => {
    if (submittingPayout) return;
    setPayoutError(null);

    const amountNum = parseFloat(payoutAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setPayoutError(t('sellerWallet.invalidAmount'));
      return;
    }

    if (amountNum < 50) {
      setPayoutError(t('wallet.minPayoutNotice'));
      return;
    }

    if (amountNum > availableBalance) {
      setPayoutError(t('wallet.insufficientBalance'));
      return;
    }

    if (!destinationAccount.trim()) {
      setPayoutError(t('common.fillAllFields'));
      return;
    }

    if (payoutMethod === 'VodafoneCash' && !isValidEgyptianPhone(destinationAccount.trim())) {
      setPayoutError(t('common.invalidPhone'));
      return;
    }

    setSubmittingPayout(true);
    try {
      await requestPayout({
        amount: amountNum,
        method: payoutMethod,
        destinationAccount: destinationAccount.trim(),
      });
      setShowPayoutModal(false);
      Alert.alert(t('sellerWallet.payoutSubmittedTitle'), t('sellerWallet.payoutSubmittedMsg'));
      loadData();
    } catch (err) {
      console.error('Submit payout error', err);
      setPayoutError(
        err?.response?.data?.error || err?.response?.data?.message || t('common.error')
      );
    } finally {
      setSubmittingPayout(false);
    }
  };

  // Theme tokens (Light + Forest-Charcoal Dark)
  const canvasBg = colors.screenBg;
  const cardBg = colors.cardBg;
  const elevatedBg = isDark ? colors.elevatedBg : '#FFFFFF';
  const inputBg = isDark ? colors.inputBg : '#F5F3EE';
  const primaryCtaBg = isDark ? colors.primaryCta : '#113932';
  const primaryInk = isDark ? colors.primaryLight : '#113932';
  const softPrimaryBg = isDark ? colors.primarySoft : '#DCE7E3';
  const accentColor = isDark ? '#E56B47' : '#C85A38';
  const accentSoftBg = isDark ? colors.accentSoft : '#FBECE7';
  const accentSoftInk = isDark ? '#F28C6E' : '#C85A38';
  const heroBg = '#113932';
  const heroBorder = isDark ? '#1F544A' : '#113932';

  if (loading) {
    return (
      <View style={[styles.centerState, { backgroundColor: canvasBg }]}>
        <StoreLoader />
      </View>
    );
  }

  if (!walletEnabled) {
    return (
      <View style={[styles.centerState, { backgroundColor: canvasBg, paddingHorizontal: 24 }]}>
        {navigation?.canGoBack?.() && (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[
              styles.disabledBackBtn,
              {
                top: Math.max(insets.top, 12) + 12,
                [isRTL ? 'right' : 'left']: 16,
                backgroundColor: cardBg,
                borderColor: colors.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={isRTL ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.textPrimary}
            />
          </TouchableOpacity>
        )}
        <View style={[styles.disabledIconCircle, { backgroundColor: softPrimaryBg }]}>
          <MaterialCommunityIcons name="wallet-off-outline" size={38} color={primaryInk} />
        </View>
        <Text style={[styles.disabledTitle, { color: colors.textPrimary }]}>
          {t('sellerWallet.disabledNotice')}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: canvasBg }}>
      {/* Integrated Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            flexDirection: rowDirection,
            backgroundColor: canvasBg,
          },
        ]}
      >
        <View style={[styles.headerStartGroup, { flexDirection: rowDirection }]}>
          {navigation?.canGoBack?.() && (
            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={() => navigation.goBack()}
              style={[
                styles.circleBtn,
                { backgroundColor: cardBg, borderColor: colors.border },
                !isDark && shadows.soft,
              ]}
            >
              <MaterialCommunityIcons
                name={isRTL ? 'arrow-right' : 'arrow-left'}
                size={20}
                color={colors.textPrimary}
              />
            </TouchableOpacity>
          )}
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            {t('sellerWallet.title')}
          </Text>
        </View>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={handleShareStatement}
          style={[
            styles.statementBtn,
            { flexDirection: rowDirection, backgroundColor: softPrimaryBg },
          ]}
        >
          <MaterialCommunityIcons name="download-outline" size={16} color={primaryInk} />
          <Text style={[styles.statementBtnText, { color: primaryInk }]}>
            {t('sellerWallet.statementBtn')}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 6,
          paddingBottom: floatingNavClearance,
          gap: 14,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[primaryInk]} />
        }
      >
        {/* Hero Balance Card */}
        <View style={[styles.heroCard, { backgroundColor: heroBg, borderColor: heroBorder }]}>
          <View style={[styles.heroTopRow, { flexDirection: rowDirection }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroLabel, { textAlign }]}>
                {t('sellerWallet.availableToWithdraw')}
              </Text>
              <Text style={[styles.heroAmount, { textAlign }]}>
                {formatCurrency(availableBalance)}
              </Text>
            </View>

            <View style={styles.commissionPill}>
              <Text style={styles.commissionPillText}>
                {t('sellerWallet.platformCommission', { percent: commissionPercent })}
              </Text>
            </View>
          </View>

          <View style={styles.heroDivider} />

          <View style={[styles.heroBottomRow, { flexDirection: rowDirection }]}>
            <View>
              <Text style={[styles.heroSubLabel, { textAlign }]}>
                {t('sellerWallet.pendingBalance')}
              </Text>
              <Text style={[styles.heroSubAmount, { textAlign }]}>
                {formatCurrency(pendingBalance)}
              </Text>
            </View>

            {payoutsEnabled && (
              <AnimatedPressable
                accessible={true}
                accessibilityRole="button"
                onPress={handleOpenPayoutModal}
                disabled={availableBalance < 50}
                scaleTo={0.95}
                style={[
                  styles.withdrawBtn,
                  {
                    backgroundColor: availableBalance >= 50 ? accentColor : 'rgba(255,255,255,0.16)',
                  },
                ]}
              >
                <Text style={styles.withdrawBtnText}>{t('sellerWallet.withdrawBtn')}</Text>
              </AnimatedPressable>
            )}
          </View>
        </View>

        {/* 2-Column KPI Cards */}
        <View style={[styles.kpiGrid, { flexDirection: rowDirection }]}>
          {/* Total Earnings */}
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: cardBg, borderColor: colors.border },
              !isDark && shadows.soft,
            ]}
          >
            <View style={[styles.kpiIconCircle, { backgroundColor: softPrimaryBg, alignSelf: isRTL ? 'flex-start' : 'flex-end' }]}>
              <MaterialCommunityIcons name="wallet-outline" size={20} color={primaryInk} />
            </View>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary, textAlign }]}>
              {t('sellerWallet.totalEarnings')}
            </Text>
            <Text style={[styles.kpiValue, { color: isDark ? '#48A996' : colors.textPrimary, textAlign }]}>
              {formatCurrency(totalEarned)}
            </Text>
            <View
              style={[
                styles.kpiPill,
                {
                  backgroundColor: isDark ? '#172E26' : softPrimaryBg,
                  alignSelf: isRTL ? 'flex-end' : 'flex-start',
                },
              ]}
            >
              <Text style={[styles.kpiPillText, { color: isDark ? '#34B387' : primaryInk }]}>
                {t('sellerWallet.statusCompleted')}
              </Text>
            </View>
          </View>

          {/* Total Withdrawn */}
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: cardBg, borderColor: colors.border },
              !isDark && shadows.soft,
            ]}
          >
            <View style={[styles.kpiIconCircle, { backgroundColor: accentSoftBg, alignSelf: isRTL ? 'flex-start' : 'flex-end' }]}>
              <MaterialCommunityIcons name="cash-fast" size={20} color={accentSoftInk} />
            </View>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary, textAlign }]}>
              {t('sellerWallet.totalWithdrawn')}
            </Text>
            <Text style={[styles.kpiValue, { color: colors.textPrimary, textAlign }]}>
              {formatCurrency(totalWithdrawn)}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.kpiSubtext, { color: colors.textMuted, textAlign }]}
            >
              {lastPayoutDateLabel}
            </Text>
          </View>
        </View>

        {/* Default Transfer Account Card */}
        <View
          style={[
            styles.accountCard,
            {
              flexDirection: rowDirection,
              backgroundColor: cardBg,
              borderColor: colors.border,
            },
            !isDark && shadows.soft,
          ]}
        >
          <View style={[styles.accountIconBox, { backgroundColor: softPrimaryBg }]}>
            <MaterialCommunityIcons name="bank-outline" size={22} color={primaryInk} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.accountTitle, { color: colors.textPrimary, textAlign }]}>
              {t('sellerWallet.defaultAccountTitle')}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.accountSub, { color: colors.textSecondary, textAlign }]}
            >
              {t('sellerWallet.defaultAccountSubtitle', { method: latestPayoutMethodLabel })}
            </Text>
          </View>

          {payoutsEnabled && (
            <TouchableOpacity onPress={handleOpenPayoutModal} style={{ padding: 6 }}>
              <Text style={[styles.changeLink, { color: accentColor }]}>
                {t('sellerWallet.changeBtn')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Transactions Section Header & Filter Pills */}
        <View style={[styles.sectionHeaderRow, { flexDirection: rowDirection }]}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            {t('sellerWallet.transactionsTitle')}
          </Text>

          <View style={[styles.filterPillsRow, { flexDirection: rowDirection }]}>
            <TouchableOpacity
              onPress={() => setActiveTab('all')}
              style={[
                styles.filterPill,
                {
                  backgroundColor: activeTab === 'all' ? primaryCtaBg : cardBg,
                  borderColor: activeTab === 'all' ? primaryCtaBg : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  { color: activeTab === 'all' ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {t('sellerWallet.filterAll')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('payouts')}
              style={[
                styles.filterPill,
                {
                  backgroundColor: activeTab === 'payouts' ? primaryCtaBg : cardBg,
                  borderColor: activeTab === 'payouts' ? primaryCtaBg : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  { color: activeTab === 'payouts' ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {t('sellerWallet.filterPayouts')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transactions / Payouts List Card */}
        {activeTab === 'all' ? (
          transactions.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: cardBg, borderColor: colors.border },
                !isDark && shadows.soft,
              ]}
            >
              <MaterialCommunityIcons
                name="clipboard-text-off-outline"
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t('wallet.noTransactions')}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.listCard,
                { backgroundColor: cardBg, borderColor: colors.border },
                !isDark && shadows.soft,
              ]}
            >
              {transactions.map((tx, idx) => {
                const isCredit =
                  tx.isCredit ||
                  tx.type === 'OrderSettlement' ||
                  tx.type === 'Deposit' ||
                  tx.type === 'RefundCredit' ||
                  (tx.amount > 0 &&
                    tx.type !== 'Commission' &&
                    tx.type !== 'Payout' &&
                    tx.type !== 'Refund');
                const isPending = tx.status === 'Pending';
                const txDate = tx.createdAt
                  ? new Date(tx.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
                      month: 'short',
                      day: 'numeric',
                    })
                  : '';

                const iconBg = isPending
                  ? softPrimaryBg
                  : isCredit
                    ? softPrimaryBg
                    : accentSoftBg;
                const iconColor = isPending
                  ? primaryInk
                  : isCredit
                    ? primaryInk
                    : accentSoftInk;
                const iconName = isPending
                  ? 'clock-outline'
                  : isCredit
                    ? 'arrow-bottom-left'
                    : 'arrow-top-right';

                const badgeBg = isPending ? accentSoftBg : softPrimaryBg;
                const badgeInk = isPending ? accentSoftInk : primaryInk;
                const badgeText = isPending
                  ? t('sellerWallet.statusPending')
                  : isCredit
                    ? t('sellerWallet.statusCompleted')
                    : t('sellerWallet.statusTransferred');

                const titleText = tx.shipmentId
                  ? t('orders.orderCodePrefix', { code: `EGY-${tx.shipmentId}` })
                  : getWalletTxTypeLabel(tx.type, t) || tx.description;

                return (
                  <View
                    key={`tx-${tx.id || idx}`}
                    style={[
                      styles.txRow,
                      {
                        flexDirection: rowDirection,
                        borderTopWidth: idx === 0 ? 0 : 1,
                        borderTopColor: colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.txIconCircle, { backgroundColor: iconBg }]}>
                      <MaterialCommunityIcons name={iconName} size={18} color={iconColor} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[styles.txTitle, { color: colors.textPrimary, textAlign }]}
                      >
                        {titleText}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.txSub, { color: colors.textSecondary, textAlign }]}
                      >
                        {txDate ? `${txDate} • ` : ''}
                        {tx.description || t('sellerWallet.netAfterCommission')}
                      </Text>
                    </View>

                    <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
                      <Text
                        style={[
                          styles.txAmount,
                          { color: isPending ? colors.textSecondary : isCredit ? primaryInk : accentColor },
                        ]}
                      >
                        {isCredit ? '+' : '-'}
                        {formatCurrency(Math.abs(tx.amount || 0))}
                      </Text>
                      <View style={[styles.txStatusPill, { backgroundColor: badgeBg }]}>
                        <Text style={[styles.txStatusText, { color: badgeInk }]}>
                          {badgeText}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )
        ) : payouts.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: cardBg, borderColor: colors.border },
              !isDark && shadows.soft,
            ]}
          >
            <MaterialCommunityIcons name="bank-off-outline" size={40} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {t('wallet.noPayouts')}
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.listCard,
              { backgroundColor: cardBg, borderColor: colors.border },
              !isDark && shadows.soft,
            ]}
          >
            {payouts.map((p, idx) => {
              const pDate = p.createdAt
                ? new Date(p.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                  })
                : '';
              const isCompleted = p.status === 'Completed' || p.status === 'Approved';
              const badgeBg = isCompleted ? softPrimaryBg : accentSoftBg;
              const badgeInk = isCompleted ? primaryInk : accentSoftInk;

              return (
                <View
                  key={`payout-${p.id}`}
                  style={[
                    styles.txRow,
                    {
                      flexDirection: rowDirection,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderTopColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.txIconCircle, { backgroundColor: accentSoftBg }]}>
                    <MaterialCommunityIcons
                      name="arrow-top-right"
                      size={18}
                      color={accentSoftInk}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.txTitle, { color: colors.textPrimary, textAlign }]}
                    >
                      {t('sellerWallet.payoutToMethod', {
                        method: getPayoutMethodLabel(p.method, t),
                      })}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.txSub, { color: colors.textSecondary, textAlign }]}
                    >
                      {pDate ? `${pDate} • ` : ''}
                      {p.destinationAccount}
                    </Text>
                  </View>

                  <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
                    <Text style={[styles.txAmount, { color: accentColor }]}>
                      -{formatCurrency(p.amount)}
                    </Text>
                    <View style={[styles.txStatusPill, { backgroundColor: badgeBg }]}>
                      <Text style={[styles.txStatusText, { color: badgeInk }]}>
                        {getPayoutStatusLabel(p.status, t)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Payout Request Modal */}
      <Modal
        visible={showPayoutModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!submittingPayout) setShowPayoutModal(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: elevatedBg, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.modalHeader,
                { flexDirection: rowDirection, borderBottomColor: colors.border },
              ]}
            >
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {t('wallet.requestPayout')}
              </Text>
              <TouchableOpacity
                onPress={() => setShowPayoutModal(false)}
                disabled={submittingPayout}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View
                style={[
                  styles.availBox,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: softPrimaryBg,
                  },
                ]}
              >
                <Text style={[styles.availBoxLabel, { color: primaryInk }]}>
                  {t('wallet.availableBalance')}
                </Text>
                <Text style={[styles.availBoxValue, { color: primaryInk }]}>
                  {formatCurrency(availableBalance)}
                </Text>
              </View>

              {payoutError ? (
                <View
                  style={[
                    styles.errorBanner,
                    { flexDirection: rowDirection, backgroundColor: accentSoftBg },
                  ]}
                >
                  <MaterialCommunityIcons name="alert-circle" size={18} color={accentSoftInk} />
                  <Text style={[styles.errorBannerText, { color: accentSoftInk, textAlign }]}>
                    {payoutError}
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign }]}>
                {t('wallet.amount')} *
              </Text>
              <TextInput
                value={payoutAmount}
                onChangeText={setPayoutAmount}
                keyboardType="decimal-pad"
                placeholder="500"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                    textAlign,
                  },
                ]}
              />
              <Text style={[styles.hintText, { color: colors.textMuted, textAlign }]}>
                {t('wallet.minPayoutNotice')}
              </Text>

              <Text
                style={[styles.fieldLabel, { color: colors.textPrimary, textAlign, marginTop: 14 }]}
              >
                {t('wallet.method')} *
              </Text>
              <View style={[styles.methodsRow, { flexDirection: rowDirection }]}>
                {[
                  { key: 'InstaPay', icon: 'flash-outline' },
                  { key: 'VodafoneCash', icon: 'cellphone' },
                  { key: 'BankTransfer', icon: 'bank-outline' },
                ].map((m) => {
                  const isSelected = payoutMethod === m.key;
                  return (
                    <TouchableOpacity
                      key={m.key}
                      onPress={() => setPayoutMethod(m.key)}
                      style={[
                        styles.methodTile,
                        {
                          backgroundColor: isSelected ? primaryCtaBg : inputBg,
                          borderColor: isSelected ? primaryCtaBg : colors.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={m.icon}
                        size={18}
                        color={isSelected ? '#FFFFFF' : colors.textSecondary}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.methodTileText,
                          { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                        ]}
                      >
                        {getPayoutMethodLabel(m.key, t)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text
                style={[styles.fieldLabel, { color: colors.textPrimary, textAlign, marginTop: 14 }]}
              >
                {t('wallet.destinationAccount')} *
              </Text>
              <TextInput
                value={destinationAccount}
                onChangeText={setDestinationAccount}
                placeholder={
                  payoutMethod === 'VodafoneCash'
                    ? '010XXXXXXXX'
                    : payoutMethod === 'InstaPay'
                      ? 'name@instapay'
                      : 'EGXXXXXXXXXXXXXXXXXXXXXX'
                }
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                    textAlign,
                  },
                ]}
              />

              <AnimatedPressable
                onPress={handleSubmitPayout}
                disabled={submittingPayout}
                scaleTo={0.97}
                style={[
                  styles.submitPayoutBtn,
                  { backgroundColor: submittingPayout ? colors.disabledBg : primaryCtaBg },
                ]}
              >
                {submittingPayout ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitPayoutBtnText}>{t('wallet.requestPayout')}</Text>
                )}
              </AnimatedPressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBackBtn: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  disabledTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerStartGroup: {
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  statementBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  statementBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
  },
  heroTopRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLabel: {
    color: 'rgba(246,244,239,0.78)',
    fontSize: 12,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#F6F4EF',
    fontSize: 30,
    fontWeight: '900',
    marginTop: 4,
  },
  commissionPill: {
    backgroundColor: 'rgba(246,244,239,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  commissionPillText: {
    color: '#F6F4EF',
    fontSize: 11,
    fontWeight: '700',
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(246,244,239,0.14)',
    marginVertical: 14,
  },
  heroBottomRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroSubLabel: {
    color: 'rgba(246,244,239,0.72)',
    fontSize: 11,
    fontWeight: '600',
  },
  heroSubAmount: {
    color: '#F6F4EF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  withdrawBtn: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  withdrawBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  kpiGrid: {
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    padding: 15,
  },
  kpiIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: '900',
    marginTop: 4,
  },
  kpiPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 8,
  },
  kpiPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  kpiSubtext: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
  },
  accountCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    gap: 12,
  },
  accountIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  accountSub: {
    fontSize: 12,
    marginTop: 2,
  },
  changeLink: {
    fontSize: 13,
    fontWeight: '800',
  },
  sectionHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  filterPillsRow: {
    gap: 8,
  },
  filterPill: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  listCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  txRow: {
    padding: 14,
    alignItems: 'center',
    gap: 12,
  },
  txIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  txSub: {
    fontSize: 11,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '900',
  },
  txStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 4,
  },
  txStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 28,
    maxHeight: '85%',
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  availBox: {
    padding: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  availBoxLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  availBoxValue: {
    fontSize: 16,
    fontWeight: '900',
  },
  errorBanner: {
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 11,
    marginTop: 5,
  },
  methodsRow: {
    gap: 8,
  },
  methodTile: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  methodTileText: {
    fontSize: 11,
    fontWeight: '800',
  },
  submitPayoutBtn: {
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  submitPayoutBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
