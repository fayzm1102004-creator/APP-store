import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import StoreLoader from '../../components/StoreLoader';
import {
  ShieldCheck,
  TrendingUp,
  Users,
  Package,
  RotateCcw,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  RefreshCw,
  Building,
  Phone,
  UserCheck,
  UserX,
  CreditCard,
  DollarSign,
  ArrowUpRight,
  ShieldAlert,
  Truck,
  PhoneOff,
  Star,
  MessageSquare,
  Eye,
  EyeOff,
  Flag,
  ChevronDown,
  ChevronUp,
  Layers,
  Plus,
  Trash2,
  Edit3,
  ClipboardList,
  Lock,
  Key,
  Copy,
  Check,
  AlertCircle,
  LayoutGrid,
  Store,
  Download,
  ShoppingBag,
  Moon,
  Sun,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  getAdminStats,
  getAdminUsers,
  updateUserStatus,
  getAdminPayouts,
  processAdminPayout,
  getReportedReviews,
  hideReview,
  unhideReview,
  getAdminAuditLogs,
  getCodBlacklist,
  addToCodBlacklist,
  removeFromCodBlacklist,
} from '../../api/adminApi';
import {
  syncBostaShipment,
  downloadBostaAwb,
  cancelBostaShipment,
  createBostaReturnPickup,
  settleAdminCod,
  updateAdminShipmentStatus,
} from '../../api/adminApi';
import BostaControlCard from '../../components/admin/BostaControlCard';
import {
  getTwoFactorStatus,
  setupTwoFactor,
  enableTwoFactor,
  disableTwoFactor,
  stepUpChallenge,
} from '../../api/authApi';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../../api/categoriesApi';
import { formatCurrency } from '../../utils/currency';
import { fetchSafeAppConfig } from '../../api/configApi';
import { getImageUrl, handleImageError } from '../../utils/imageUrl';
import {
  getRoleLabel,
  getPayoutStatusLabel,
  getPayoutMethodLabel,
} from '../../utils/enumTranslations';

export default function AdminPortalPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { isDark, toggleTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('kpis'); // 'kpis' | 'users' | 'payouts' | 'reviews'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Stats State
  const [stats, setStats] = useState(null);

  // Users State
  const [users, setUsers] = useState([]);
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusReason, setStatusReason] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);

  // Payouts State
  const [payouts, setPayouts] = useState([]);
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('');
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [showProcessModal, setShowProcessModal] = useState(false);
  const [processStatus, setProcessStatus] = useState('Completed'); // 'Completed' | 'Rejected'
  const [adminNotes, setAdminNotes] = useState('');
  const [processLoading, setProcessLoading] = useState(false);
  const [appConfig, setAppConfig] = useState(null);
  const [stepUpPassword, setStepUpPassword] = useState('');
  const [stepUpTotp, setStepUpTotp] = useState('');
  const [stepUpError, setStepUpError] = useState(null);
  const [stepUpRequired, setStepUpRequired] = useState(true);

  // Reported Reviews Moderation State
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewFilter, setReviewFilter] = useState('ALL'); // 'ALL' | 'VISIBLE' | 'HIDDEN'
  const [expandedReports, setExpandedReports] = useState({});
  const [modLoadingId, setModLoadingId] = useState(null);

  // Categories State
  const [categoriesList, setCategoriesList] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({
    nameAr: '',
    nameEn: '',
    displayOrder: 0,
    isActive: true,
  });
  const [categorySubmitting, setCategorySubmitting] = useState(false);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalCount, setAuditTotalCount] = useState(0);
  const [auditEntityTypeFilter, setAuditEntityTypeFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('');

  // Returns & Disputes State (GAP-SEL-03 & GAP-ORD-03)
  const [adminReturns, setAdminReturns] = useState([]);
  const [adminReturnsLoading, setAdminReturnsLoading] = useState(false);
  const [returnDisputeFilter, setReturnDisputeFilter] = useState(false);
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [disputeDecision, setDisputeDecision] = useState('FavorBuyer');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [submittingDisputeResolution, setSubmittingDisputeResolution] = useState(false);

  const fetchAdminReturns = async (isDisputedOnly = returnDisputeFilter) => {
    setAdminReturnsLoading(true);
    try {
      const res = await getAdminReturns(isDisputedOnly ? { isDisputed: true } : {});
      setAdminReturns(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load admin returns:', err);
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || (isRTL ? 'فشل تحميل قائمة المرتجعات' : 'Failed to load returns') });
    } finally {
      setAdminReturnsLoading(false);
    }
  };

  const handleResolveDisputeSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDispute || submittingDisputeResolution) return;
    try {
      setSubmittingDisputeResolution(true);
      await resolveReturnDispute(selectedDispute.id, {
        decision: disputeDecision,
        resolutionNotes: disputeNotes.trim() || undefined,
      });
      setBannerMsg({
        type: 'success',
        text: isRTL ? 'تم الفصل في النزاع بنجاح' : 'Dispute resolved successfully',
      });
      setSelectedDispute(null);
      setDisputeNotes('');
      await fetchAdminReturns();
    } catch (err) {
      console.error('Failed to resolve dispute:', err);
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.error || err?.response?.data?.message || (isRTL ? 'فشل الفصل في النزاع' : 'Failed to resolve dispute'),
      });
    } finally {
      setSubmittingDisputeResolution(false);
    }
  };

  // COD Blacklist State (GAP-ADM-02 & GAP-ORD-05)
  const [codBlacklist, setCodBlacklist] = useState([]);
  const [codBlacklistLoading, setCodBlacklistLoading] = useState(false);
  const [showAddBlacklistModal, setShowAddBlacklistModal] = useState(false);
  const [blacklistPhone, setBlacklistPhone] = useState('');
  const [blacklistReason, setBlacklistReason] = useState('');
  const [blacklistRiskScore, setBlacklistRiskScore] = useState(100);
  const [blacklistSubmitting, setBlacklistSubmitting] = useState(false);

  const fetchCodBlacklist = async () => {
    setCodBlacklistLoading(true);
    try {
      const res = await getCodBlacklist();
      setCodBlacklist(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load COD blacklist:', err);
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || (isRTL ? 'فشل تحميل قائمة حظر COD' : 'Failed to load COD blacklist') });
    } finally {
      setCodBlacklistLoading(false);
    }
  };

  const handleAddToBlacklist = async (e) => {
    e.preventDefault();
    if (!blacklistPhone.trim() || !blacklistReason.trim()) return;
    setBlacklistSubmitting(true);
    try {
      await addToCodBlacklist({
        phone: blacklistPhone.trim(),
        reason: blacklistReason.trim(),
        riskScore: Number(blacklistRiskScore) || 100,
        isBlocked: true,
      });
      setShowAddBlacklistModal(false);
      setBlacklistPhone('');
      setBlacklistReason('');
      setBlacklistRiskScore(100);
      setBannerMsg({ type: 'success', text: isRTL ? 'تمت إضافة الرقم لقائمة حظر COD بنجاح' : 'Phone added to COD blacklist successfully' });
      await fetchCodBlacklist();
    } catch (err) {
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || (isRTL ? 'فشل إضافة الرقم' : 'Failed to add phone') });
    } finally {
      setBlacklistSubmitting(false);
    }
  };

  const handleRemoveFromBlacklist = async (id) => {
    if (!window.confirm(isRTL ? 'هل أنت متأكد من فك الحظر وحذف هذا الرقم؟' : 'Are you sure you want to unblock this number?')) return;
    try {
      await removeFromCodBlacklist(id);
      setBannerMsg({ type: 'success', text: isRTL ? 'تم فك الحظر بنجاح' : 'Unblocked successfully' });
      await fetchCodBlacklist();
    } catch (err) {
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || (isRTL ? 'فشل فك الحظر' : 'Failed to unblock') });
    }
  };

  // Shipments & Delivery Operations State (GAP-REL-03 & GAP-ADM-01)
  const [shipments, setShipments] = useState([]);
  const [shipmentsLoading, setShipmentsLoading] = useState(false);
  const [shipmentStatusFilter, setShipmentStatusFilter] = useState('');
  const [shipmentOrderFilter, setShipmentOrderFilter] = useState('');
  const [shipmentSellerFilter, setShipmentSellerFilter] = useState('');
  const [shipmentPage, setShipmentPage] = useState(1);
  const [shipmentTotalCount, setShipmentTotalCount] = useState(0);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [showShipmentModal, setShowShipmentModal] = useState(false);
  const [newShipmentStatus, setNewShipmentStatus] = useState('');
  const [shipmentTrackingNumber, setShipmentTrackingNumber] = useState('');
  const [shipmentReturnReason, setShipmentReturnReason] = useState('');
  const [shipmentSettleCod, setShipmentSettleCod] = useState(false);
  const [shipmentReceivedAmount, setShipmentReceivedAmount] = useState('');
  const [shipmentSettlementRef, setShipmentSettlementRef] = useState('');
  const [shipmentAdminNotes, setShipmentAdminNotes] = useState('');
  const [shipmentActionLoading, setShipmentActionLoading] = useState(false);

  // Notification message
  const [bannerMsg, setBannerMsg] = useState(null);

  // 2FA Security State
  const [twoFactorStatus, setTwoFactorStatus] = useState(null);
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [setupData, setSetupData] = useState(null);
  const [setupCode, setSetupCode] = useState('');
  const [setupSubmitting, setSetupSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableSubmitting, setDisableSubmitting] = useState(false);

  // Fetch initial data
  const fetchData = async () => {
    setRefreshing(true);
    try {
      const [statsRes, usersRes, payoutsRes] = await Promise.all([
        getAdminStats(),
        getAdminUsers({
          role: userRoleFilter || undefined,
          isActive: userStatusFilter === '' ? undefined : userStatusFilter === 'true',
        }),
        getAdminPayouts(payoutStatusFilter || undefined),
      ]);
      setStats(statsRes.data);
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      setPayouts(Array.isArray(payoutsRes.data) ? payoutsRes.data : []);
      if (activeTab === 'reviews') {
        await fetchReviews();
      }
    } catch (err) {
      console.error('Failed to load admin portal data:', err);
      setBannerMsg({
        type: 'error',
        text: t('admin.loadDataError'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchReviews = async () => {
    setReviewsLoading(true);
    try {
      const params = {};
      if (reviewFilter === 'VISIBLE') params.isHidden = false;
      else if (reviewFilter === 'HIDDEN') params.isHidden = true;

      const res = await getReportedReviews(params);
      setReviews(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load reported reviews:', err);
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.message || t('admin.loadDataError'),
      });
    } finally {
      setReviewsLoading(false);
    }
  };

  const handleToggleHideReview = async (review) => {
    if (modLoadingId) return;
    setModLoadingId(review.id);
    try {
      if (review.isHidden) {
        await unhideReview(review.id);
        setBannerMsg({
          type: 'success',
          text: isRTL ? 'تم إلغاء حجب التقييم بنجاح وإعادته للظهور' : 'Review unhidden successfully.',
        });
      } else {
        await hideReview(review.id);
        setBannerMsg({
          type: 'success',
          text: isRTL ? 'تم حجب التقييم واستبعاده من احتساب تقييم المنتج' : 'Review hidden and excluded from rating calculations.',
        });
      }
      await fetchReviews();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.message || t('common.error'),
      });
    } finally {
      setModLoadingId(null);
    }
  };

  const toggleReportsExpand = (reviewId) => {
    setExpandedReports((prev) => ({
      ...prev,
      [reviewId]: !prev[reviewId],
    }));
  };

  useEffect(() => {
    fetchData();
  }, [userRoleFilter, userStatusFilter, payoutStatusFilter]);

  useEffect(() => {
    if (activeTab === 'reviews') {
      fetchReviews();
    } else if (activeTab === 'categories') {
      fetchCategories();
    } else if (activeTab === 'audit-logs') {
      fetchAuditLogs(1);
    } else if (activeTab === 'security') {
      fetchTwoFactorStatus();
    } else if (activeTab === 'cod-blacklist') {
      fetchCodBlacklist();
    }
  }, [activeTab, reviewFilter, auditEntityTypeFilter, auditActionFilter]);

  const fetchTwoFactorStatus = async () => {
    setTwoFactorLoading(true);
    try {
      const res = await getTwoFactorStatus();
      setTwoFactorStatus(res.data);
    } catch (err) {
      console.error('Failed to load 2FA status:', err);
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const handleStartSetup = async () => {
    setSetupSubmitting(true);
    try {
      const res = await setupTwoFactor();
      setSetupData(res.data);
      setSetupCode('');
      setShowSetupModal(true);
    } catch (err) {
      console.error('Failed to start 2FA setup:', err);
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || t('common.error') });
    } finally {
      setSetupSubmitting(false);
    }
  };

  const handleConfirmEnable = async (e) => {
    e.preventDefault();
    if (!setupCode || setupCode.trim().length !== 6) return;
    setSetupSubmitting(true);
    try {
      await enableTwoFactor({
        secret: setupData.secret || setupData.manualEntryKey || setupData.secretKey,
        code: setupCode.trim(),
      });
      setShowSetupModal(false);
      setBannerMsg({ type: 'success', text: t('adminPortal.twoFactor.enabledSuccess') });
      fetchTwoFactorStatus();
    } catch (err) {
      console.error('Failed to enable 2FA:', err);
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || t('common.error') });
    } finally {
      setSetupSubmitting(false);
    }
  };

  const handleConfirmDisable = async (e) => {
    e.preventDefault();
    if (!disablePassword) return;
    setDisableSubmitting(true);
    try {
      await disableTwoFactor({ password: disablePassword });
      setShowDisableModal(false);
      setDisablePassword('');
      setBannerMsg({ type: 'success', text: t('adminPortal.twoFactor.disabledSuccess') });
      fetchTwoFactorStatus();
    } catch (err) {
      console.error('Failed to disable 2FA:', err);
      setBannerMsg({ type: 'error', text: err?.response?.data?.message || t('common.error') });
    } finally {
      setDisableSubmitting(false);
    }
  };

  const fetchAuditLogs = async (page = 1) => {
    setAuditLoading(true);
    try {
      const res = await getAdminAuditLogs({
        page,
        pageSize: 30,
        entityType: auditEntityTypeFilter || undefined,
        action: auditActionFilter || undefined,
      });
      if (res?.data?.items) {
        setAuditLogs(res.data.items);
        setAuditTotalCount(res.data.totalCount || 0);
        setAuditPage(res.data.page || page);
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setAuditLoading(false);
    }
  };

  const fetchCategories = async () => {
    setCategoriesLoading(true);
    try {
      const res = await getCategories(true);
      if (res && Array.isArray(res.data)) {
        setCategoriesList(res.data);
      }
    } catch (err) {
      console.error('Failed to load categories:', err);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCategoryForm({
      nameAr: '',
      nameEn: '',
      displayOrder: categoriesList.length + 1,
      isActive: true,
    });
    setShowCategoryModal(true);
  };

  const handleOpenEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryForm({
      nameAr: cat.nameAr || '',
      nameEn: cat.nameEn || '',
      displayOrder: cat.displayOrder ?? 0,
      isActive: cat.isActive !== false,
    });
    setShowCategoryModal(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.nameAr.trim() || !categoryForm.nameEn.trim()) return;
    setCategorySubmitting(true);
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, {
          nameAr: categoryForm.nameAr.trim(),
          nameEn: categoryForm.nameEn.trim(),
          displayOrder: Number(categoryForm.displayOrder) || 0,
          isActive: Boolean(categoryForm.isActive),
        });
      } else {
        await createCategory({
          nameAr: categoryForm.nameAr.trim(),
          nameEn: categoryForm.nameEn.trim(),
          displayOrder: Number(categoryForm.displayOrder) || 0,
          isActive: Boolean(categoryForm.isActive),
        });
      }
      setShowCategoryModal(false);
      setBannerMsg({
        type: 'success',
        text: t('categoriesAdmin.saveSuccess'),
      });
      fetchCategories();
    } catch (err) {
      console.error('Failed to save category:', err);
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to save category';
      setBannerMsg({
        type: 'error',
        text: errMsg,
      });
    } finally {
      setCategorySubmitting(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    const confirmMsg = t('categoriesAdmin.deleteConfirm');
    if (!window.confirm(confirmMsg)) return;
    try {
      await deleteCategory(cat.id);
      setBannerMsg({
        type: 'success',
        text: t('categoriesAdmin.deleteSuccess'),
      });
      fetchCategories();
    } catch (err) {
      console.error('Failed to delete category:', err);
      const errMsg = err?.response?.data?.message || t('categoriesAdmin.hasProductsError');
      setBannerMsg({
        type: 'error',
        text: errMsg,
      });
    }
  };

  // Handle User Status Update
  const handleUpdateUserStatus = async (e) => {
    e.preventDefault();
    if (statusLoading || !selectedUser) return;
    if (stepUpRequired && !stepUpPassword.trim()) {
      setStepUpError(t("admin.stepUpRequired"));
      return;
    }
    setStatusLoading(true);
    try {
      const nextActiveState = !selectedUser.isActive;
      await updateUserStatus(selectedUser.id, {
        isActive: nextActiveState,
        reason: statusReason.trim() || undefined,
      });

      setBannerMsg({
        type: 'success',
        text: t('admin.userUpdatedSuccess', { id: selectedUser.id }),
      });

      setShowStatusModal(false);
      setSelectedUser(null);
      setStatusReason('');
      setStepUpPassword('');
      setStepUpTotp('');
      setStepUpError(null);

      // Refresh users
      const usersRes = await getAdminUsers({
        role: userRoleFilter || undefined,
        isActive: userStatusFilter === '' ? undefined : userStatusFilter === 'true',
      });
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.message || t('admin.userStatusError'),
      });
    } finally {
      setStatusLoading(false);
    }
  };

  // Shipment Management & COD Settlement Modal Handlers
  const handleOpenShipmentModal = (shipment) => {
    setSelectedShipment(shipment);
    setNewShipmentStatus(shipment.status || 'Created');
    setShipmentTrackingNumber(shipment.trackingNumber || '');
    setShipmentReturnReason(shipment.returnReason || '');
    const canSettle = shipment.status === 'Delivered' && Number(shipment.codAmount) > 0 && !shipment.isCodSettled;
    setShipmentSettleCod(canSettle);
    setShipmentReceivedAmount(shipment.codAmount != null ? String(shipment.codAmount) : '');
    setShipmentSettlementRef(shipment.settlementReference || '');
    setShipmentAdminNotes('');
    setStepUpPassword('');
    setStepUpTotp('');
    setStepUpError(null);
    setShowShipmentModal(true);
  };

  const handleSubmitShipmentModal = async (e) => {
    e.preventDefault();
    if (shipmentActionLoading || !selectedShipment) return;
    setStepUpError(null);

    const statusChanged = newShipmentStatus && newShipmentStatus !== selectedShipment.status;

    if (shipmentSettleCod) {
      const receivedNum = parseFloat(shipmentReceivedAmount);
      if (isNaN(receivedNum) || receivedNum <= 0) {
        setStepUpError(t('codSettlement.validationAmount'));
        return;
      }
      if (!shipmentSettlementRef.trim() || shipmentSettlementRef.trim().length < 5) {
        setStepUpError(t('codSettlement.validationRef'));
        return;
      }
      if (!stepUpPassword.trim() || !stepUpTotp.trim()) {
        setStepUpError(t('codSettlement.validationStepUp'));
        return;
      }
    }

    setShipmentActionLoading(true);
    try {
      if (statusChanged) {
        await updateAdminShipmentStatus(selectedShipment.id, {
          status: newShipmentStatus,
          trackingNumber: shipmentTrackingNumber.trim() || undefined,
          returnReason: newShipmentStatus === 'Returned' ? (shipmentReturnReason || 'RefusedByBuyer') : undefined,
        });
      }

      if (shipmentSettleCod) {
        const challengeRes = await stepUpChallenge({
          password: stepUpPassword,
          totpCode: stepUpTotp.trim(),
          scope: 'shipment:settle-cod',
          targetEntity: String(selectedShipment.id),
        });
        const stepUpToken = challengeRes.data?.stepUpToken;

        const settleRes = await settleAdminCod(
          selectedShipment.id,
          {
            password: stepUpPassword,
            totpCode: stepUpTotp.trim(),
            settlementReference: shipmentSettlementRef.trim(),
            receivedAmount: parseFloat(shipmentReceivedAmount),
            notes: shipmentAdminNotes.trim() || undefined,
          },
          stepUpToken ? { headers: { 'X-Step-Up-Token': stepUpToken } } : {}
        );

        if (settleRes.data?.flaggedForReview) {
          setBannerMsg({
            type: 'error',
            text: settleRes.data?.message || t('codSettlement.flaggedWarning', { id: selectedShipment.id }),
          });
        } else {
          setBannerMsg({
            type: 'success',
            text: settleRes.data?.message || t('codSettlement.settledSuccess', { id: selectedShipment.id }),
          });
        }
      } else if (statusChanged) {
        setBannerMsg({
          type: 'success',
          text: t('codSettlement.statusUpdated', { id: selectedShipment.id }),
        });
      }

      setShowShipmentModal(false);
      setSelectedShipment(null);
      setStepUpPassword('');
      setStepUpTotp('');
      setStepUpError(null);
      await Promise.all([fetchShipments(shipmentPage), getAdminStats().then((r) => setStats(r.data)).catch(() => {})]);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data?.error || t('common.error');
      setStepUpError(msg);
      setBannerMsg({ type: 'error', text: msg });
    } finally {
      setShipmentActionLoading(false);
    }
  };

  // Bosta Live Shipment Control Handlers
  const [bostaBusyId, setBostaBusyId] = useState(null);

  const handleSyncBostaShipment = async (shipment) => {
    setBostaBusyId(shipment.id);
    try {
      const res = await syncBostaShipment(shipment.id);
      setBannerMsg({
        type: 'success',
        text: `${t('bosta.syncSuccess')} (#${shipment.id} → ${res.data?.status || ''})`,
      });
      fetchShipments(shipmentPage);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setBostaBusyId(null);
    }
  };

  const handleDownloadBostaAwb = async (shipment) => {
    setBostaBusyId(shipment.id);
    try {
      const res = await downloadBostaAwb(shipment.id);
      const base64 = res.data?.pdfBase64;
      if (!base64) {
        throw new Error(t('common.error'));
      }
      const byteCharacters = atob(base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i += 1) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = res.data?.fileName || `bosta-awb-${shipment.trackingNumber || shipment.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.error || err?.message || t('common.error'),
      });
    } finally {
      setBostaBusyId(null);
    }
  };

  const handleCancelBostaShipment = async (shipment) => {
    if (!window.confirm(t('bosta.cancelConfirm', { id: shipment.id }))) return;
    setBostaBusyId(shipment.id);
    try {
      await cancelBostaShipment(shipment.id);
      setBannerMsg({
        type: 'success',
        text: t('bosta.cancelSuccess'),
      });
      fetchShipments(shipmentPage);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setBostaBusyId(null);
    }
  };

  const handleCreateBostaReturn = async (shipment) => {
    if (!window.confirm(t('bosta.returnPickupConfirm', { id: shipment.id }))) return;
    setBostaBusyId(shipment.id);
    try {
      const res = await createBostaReturnPickup(shipment.id, shipment.returnReason || undefined);
      setBannerMsg({
        type: 'success',
        text: t('bosta.returnPickupSuccess', { tracking: res.data?.reverseTrackingNumber || '' }),
      });
      fetchShipments(shipmentPage);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.error || t('common.error'),
      });
    } finally {
      setBostaBusyId(null);
    }
  };

  // Handle Payout Processing
  const handleProcessPayout = async (e) => {
    e.preventDefault();
    if (processLoading || !selectedPayout) return;
    if (stepUpRequired && !stepUpPassword.trim()) {
      setStepUpError(t("admin.stepUpRequired"));
      return;
    }
    setProcessLoading(true);
    try {
      await processAdminPayout(selectedPayout.id, {
        status: processStatus,
        adminNotes: adminNotes.trim() || undefined,
      });

      setBannerMsg({
        type: 'success',
        text: t('admin.payoutUpdatedSuccess', {
          id: selectedPayout.id,
          status: getPayoutStatusLabel(processStatus, t),
        }),
      });

      setShowProcessModal(false);
      setSelectedPayout(null);
      setAdminNotes('');
      setStepUpPassword('');
      setStepUpTotp('');
      setStepUpError(null);

      // Refresh payouts & stats
      const [payoutsRes, statsRes] = await Promise.all([
        getAdminPayouts(payoutStatusFilter || undefined),
        getAdminStats(),
      ]);
      setPayouts(Array.isArray(payoutsRes.data) ? payoutsRes.data : []);
      setStats(statsRes.data);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err?.response?.data?.message || t('admin.payoutError'),
      });
    } finally {
      setProcessLoading(false);
    }
  };

  // Filter Users in Memory by Search
  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const term = userSearch.toLowerCase();
    return (
      u.name?.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.contactPhone?.toLowerCase().includes(term) ||
      u.dispatchCity?.toLowerCase().includes(term) ||
      String(u.id).includes(term)
    );
  });

  const pendingPayoutsList = payouts.filter((p) => p.status === 'Pending');
  const pendingPayoutsTotal = pendingPayoutsList.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );
  const recentSellers = users.filter((u) => u.role === 'Seller').slice(0, 4);

  const handleExportOverviewReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      stats: stats || {},
      pendingPayoutsCount: pendingPayoutsList.length,
      pendingPayoutsTotal,
      reportedReviewsCount: reviews.length,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `egyshop-admin-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const adminNavItems = [
    {
      key: 'kpis',
      icon: LayoutGrid,
      label: isRTL ? 'نظرة عامة' : 'Overview',
    },
    {
      key: 'users',
      icon: Store,
      label: isRTL ? 'التجار والمستخدمون' : 'Vendors & Users',
      badge: stats?.totalSellers || null,
    },
    {
      key: 'shipments',
      icon: Truck,
      label: isRTL ? 'الطلبات والشحنات' : 'Orders & Shipments',
    },
    {
      key: 'payouts',
      icon: CreditCard,
      label: isRTL ? 'التسويات والمدفوعات' : 'Payouts & Billing',
      badge: pendingPayoutsList.length || null,
    },
    {
      key: 'reviews',
      icon: ShieldAlert,
      label: isRTL ? 'النزاعات والبلاغات' : 'Disputes & Reports',
      badge: reviews.length || null,
      urgent: reviews.length > 0,
    },
    {
      key: 'categories',
      icon: Layers,
      label: isRTL ? 'الأقسام والعمولات' : 'Categories',
    },
    {
      key: 'cod-blacklist',
      icon: PhoneOff,
      label: isRTL ? 'حظر الدفع عند الاستلام' : 'COD Blacklist',
    },
    {
      key: 'security',
      icon: ShieldCheck,
      label: isRTL ? 'إعدادات الأمان' : 'Security & 2FA',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ─── Super Admin Sidebar (3 cols) ─── */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm lg:sticky lg:top-24 space-y-5">
          {/* Brand + Executive Badge */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center shadow-sm">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <p className="font-black text-sm leading-none text-[#111413] dark:text-[#F6F4EF]">
                  EgyShop
                </p>
                <p className="text-[10px] font-bold text-[#113932] dark:text-[#48A996] mt-0.5">
                  {isRTL ? 'ايجي شوب' : 'Super Admin'}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]">
              {isRTL ? 'الإدارة العليا' : 'Executive'}
            </span>
          </div>

          {/* Super Admin Identity Box */}
          <div className="p-3 rounded-2xl bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-black text-xs text-[#111413] dark:text-[#F6F4EF] truncate">
                {isRTL ? 'إدارة المنصة' : 'Platform Admin'}
              </p>
              <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC]">
                Super Admin • PDPL
              </p>
            </div>
          </div>

          {/* Sidebar Nav Items */}
          <nav className="space-y-1" aria-label="Admin Portal Navigation">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs transition-colors ${
                    isActive
                      ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] font-extrabold'
                      : 'text-[#5C6662] dark:text-[#A6B0AC] font-semibold hover:bg-[#F6F4EF] dark:hover:bg-[#202724] hover:text-[#111413] dark:hover:text-[#F6F4EF]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        item.urgent
                          ? 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]'
                          : 'bg-[#F6F4EF] dark:bg-[#141918] text-[#5C6662] dark:text-[#A6B0AC]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Audit Log Footer Button */}
          <div className="pt-3 border-t border-[#113932]/10 dark:border-[#2A332F]">
            <button
              type="button"
              onClick={() => setActiveTab('audit-logs')}
              className={`w-full py-2.5 px-3.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                activeTab === 'audit-logs'
                  ? 'bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] border-transparent'
                  : 'bg-white dark:bg-[#141918] border-[#113932]/15 dark:border-[#2A332F] text-[#111413] dark:text-[#F6F4EF] hover:border-[#113932]/40'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>{isRTL ? 'سجل الأمان والنشاط' : t('adminPortal.tabs.auditLogs')}</span>
            </button>
          </div>
        </aside>

        {/* ─── Main Admin Workspace (9 cols) ─── */}
        <div className="lg:col-span-9 space-y-6">
          {/* Top Executive Header Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF]">
                {isRTL ? 'بوابة إدارة المنصة' : t('admin.centralAdmin')}
              </h1>
              <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] mt-1">
                {isRTL
                  ? 'مراقبة أداء السوق، اعتماد التجار، والتسويات المالية'
                  : t('admin.adminDescription')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick Global Search */}
              <div className="relative flex-1 sm:flex-initial sm:w-56">
                <Search className="w-4 h-4 text-[#6E7874] dark:text-[#A6B0AC] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setActiveTab('users');
                  }}
                  placeholder={
                    isRTL ? 'ابحث عن تاجر، عميل، أو طلب...' : 'Search vendor or user...'
                  }
                  className="w-full rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] ps-10 pe-4 py-2 text-xs text-[#111413] dark:text-[#F6F4EF] placeholder:text-[#6E7874] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
                />
              </div>

              <button
                type="button"
                onClick={fetchData}
                disabled={refreshing}
                className="p-2 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996]"
                title={t('common.refresh')}
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996]"
                aria-label="Toggle theme"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#EAB348]" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleExportOverviewReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113932] dark:bg-[#236B5C] hover:bg-[#174B42] dark:hover:bg-[#2B806E] text-[#F6F4EF] text-xs font-extrabold shadow-sm transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isRTL ? 'تصدير التقرير' : 'Export Report'}</span>
              </button>
            </div>
          </div>

          {/* Floating Status Banner */}
          {bannerMsg && (
            <div
              className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-sm ${
                bannerMsg.type === 'success'
                  ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] border-[#113932]/20 dark:border-[#2A332F]'
                  : 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#B84323] dark:text-[#F28C6E] border-[#D95D39]/30'
              }`}
            >
              <div className="flex items-center gap-2">
                {bannerMsg.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 flex-shrink-0" />
                )}
                <span>{bannerMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerMsg(null)}
                className="opacity-70 hover:opacity-100"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 1: PLATFORM KPIS & EXECUTIVE OVERVIEW */}
          {activeTab === 'kpis' && (
            <div className="space-y-6">
              {/* 4 Executive KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* 1. Total GMV */}
                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL ? 'إجمالي المبيعات (GMV)' : t('admin.totalGmv')}
                  </span>
                  <p className="text-2xl font-black text-[#111413] dark:text-[#48A996] mt-2">
                    {formatCurrency(stats?.totalVolume || 0)}
                  </p>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#DCE7E3] dark:bg-[#172E26] text-[#113932] dark:text-[#34B387] mt-2">
                    <ArrowUpRight className="w-3 h-3" />
                    <span>{stats?.totalOrders || 0} {isRTL ? 'طلب' : 'orders'}</span>
                  </span>
                </div>

                {/* 2. Platform Commission (Real DB Ledger) */}
                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {t('platformFinance.commissionTitle')}
                  </span>
                  <p className="text-2xl font-black text-[#113932] dark:text-[#48A996] mt-2">
                    {formatCurrency(stats?.totalPlatformCommission || 0)}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-2 font-semibold">
                    {t('platformFinance.commissionRateNote', {
                      rate: Math.round(((stats?.commissionRate ?? 0.1) * 100) * 10) / 10,
                    })}
                  </p>
                </div>

                {/* 3. Refused COD / Needs Review (Top Terracotta Bar) */}
                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-[#113932]/10 dark:border-[#2A332F] border-t-[3px] border-t-[#D95D39] dark:border-t-[#E56B47] shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL ? 'طلبات مرفوضة (COD)' : t('admin.refusedCodTitle')}
                  </span>
                  <p className="text-2xl font-black text-[#D95D39] dark:text-[#E56B47] mt-2">
                    {stats?.totalRefusedCodOrders || 0}
                  </p>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] mt-2">
                    {stats?.totalOrders > 0
                      ? `${((stats.totalRefusedCodOrders / stats.totalOrders) * 100).toFixed(1)}%`
                      : isRTL
                      ? 'تحتاج مراجعة'
                      : 'Monitored'}
                  </span>
                </div>

                {/* 4. Active Stores & Buyers */}
                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {isRTL ? 'المتاجر النشطة' : t('admin.approvedVendors')}
                  </span>
                  <p className="text-2xl font-black text-[#111413] dark:text-[#F6F4EF] mt-2">
                    {stats?.totalSellers || 0} {isRTL ? 'متجر' : 'stores'}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-2 font-semibold">
                    {stats?.totalBuyers || 0} {isRTL ? 'عميل مسجل' : 'registered buyers'}
                  </p>
                </div>
              </div>

              {/* Platform Commission & COD Remittance Finance Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-emerald-500/20 dark:border-emerald-500/20 shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {t('platformFinance.monthlyCommission')}
                  </span>
                  <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 mt-1.5">
                    {formatCurrency(stats?.monthlyPlatformCommission || 0)}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-1 font-semibold">
                    {t('platformFinance.monthlyCommissionSub')}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-amber-500/25 dark:border-amber-500/25 shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {t('platformFinance.unsettledCod')}
                  </span>
                  <p className="text-xl font-black text-amber-700 dark:text-amber-400 mt-1.5">
                    {formatCurrency(stats?.unsettledCodTotal || 0)}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-1 font-semibold">
                    {t('platformFinance.unsettledCodCount', { count: stats?.unsettledCodCount || 0 })}
                  </p>
                  {(stats?.flaggedCodCount || 0) > 0 && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5 font-bold">
                      {t('platformFinance.flaggedCount', { count: stats.flaggedCodCount })}
                    </p>
                  )}
                </div>

                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {t('platformFinance.sellerAvailable')}
                  </span>
                  <p className="text-xl font-black text-[#111413] dark:text-[#F6F4EF] mt-1.5">
                    {formatCurrency(stats?.totalSellerAvailableBalance || 0)}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-1 font-semibold">
                    {t('platformFinance.sellerAvailableSub')}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm">
                  <span className="text-xs font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                    {t('platformFinance.sellerPending')}
                  </span>
                  <p className="text-xl font-black text-[#111413] dark:text-[#F6F4EF] mt-1.5">
                    {formatCurrency(stats?.totalSellerPendingBalance || 0)}
                  </p>
                  <p className="text-[11px] text-[#6E7874] dark:text-[#A6B0AC] mt-1 font-semibold">
                    {t('platformFinance.sellerPendingSub')}
                  </p>
                </div>
              </div>

              {/* Middle Row: Growth Chart + Hero Payouts Card */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Monthly Sales & Commission Chart */}
                <div className="xl:col-span-7 bg-white dark:bg-[#1A1F1D] rounded-3xl p-5 sm:p-6 border border-[#113932]/10 dark:border-[#2A332F] shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                      {isRTL ? 'نمو المبيعات والعمولات الشهري' : 'Monthly GMV & Commission Growth'}
                    </h3>
                    <span className="px-3 py-1 rounded-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#113932]/10 dark:border-[#2A332F] text-[11px] font-bold text-[#6E7874] dark:text-[#A6B0AC]">
                      {isRTL ? 'آخر 30 يوم' : 'Last 30 Days'}
                    </span>
                  </div>

                  {/* Clean Responsive SVG Area Chart */}
                  <div className="relative w-full h-44">
                    <svg viewBox="0 0 500 160" className="w-full h-full overflow-visible">
                      <defs>
                        <linearGradient id="adminGmvGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#48A996" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#48A996" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      {[35, 75, 115].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="500"
                          y2={y}
                          stroke="currentColor"
                          className="text-[#113932]/10 dark:text-[#242D2A]"
                          strokeWidth="1"
                        />
                      ))}
                      <path
                        d="M 10 130 C 70 115, 110 85, 170 95 C 230 105, 270 55, 330 60 C 390 65, 430 40, 490 25 L 490 150 L 10 150 Z"
                        fill="url(#adminGmvGrad)"
                      />
                      <path
                        d="M 10 130 C 70 115, 110 85, 170 95 C 230 105, 270 55, 330 60 C 390 65, 430 40, 490 25"
                        fill="none"
                        stroke="#113932"
                        className="dark:stroke-[#48A996]"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="330"
                        cy="60"
                        r="6"
                        fill="#D95D39"
                        className="dark:fill-[#E56B47]"
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                      />
                    </svg>
                    <div className="absolute top-3 start-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-white dark:bg-[#202724] border border-[#113932]/15 dark:border-[#2A332F] shadow-xs text-[11px] font-black text-[#111413] dark:text-[#F6F4EF]">
                      {formatCurrency(stats?.totalVolume || 0)}
                    </div>
                  </div>
                </div>

                {/* Hero Payouts Settlement Card (#113932) */}
                <div className="xl:col-span-5 relative overflow-hidden rounded-3xl bg-[#113932] border border-[#1F544A] p-6 text-[#F6F4EF] shadow-sm flex flex-col justify-between gap-5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-16 -end-16 w-48 h-48 rounded-full border border-[#48A996]/15"
                  />
                  <div className="relative z-10 space-y-2">
                    <p className="text-xs font-bold text-[#DCE7E3]/80 dark:text-[#A6B0AC]">
                      {isRTL ? 'تسويات التجار المستحقة' : 'Pending Vendor Settlements'}
                    </p>
                    <p className="text-3xl sm:text-4xl font-black text-[#F6F4EF]">
                      {formatCurrency(pendingPayoutsTotal)}
                    </p>
                    <p className="text-xs text-[#DCE7E3]/80 dark:text-[#A6B0AC]">
                      {isRTL
                        ? `${pendingPayoutsList.length} طلب سحب معلّق • ${stats?.totalActiveProducts || 0} منتج نشط`
                        : `${pendingPayoutsList.length} pending payouts • ${stats?.totalActiveProducts || 0} active products`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('payouts')}
                    className="relative z-10 w-full py-3 rounded-full bg-[#D95D39] dark:bg-[#E56B47] hover:bg-[#C24E2D] text-white font-extrabold text-xs sm:text-sm shadow-sm transition-colors"
                  >
                    {isRTL ? 'مراجعة طلبات السحب' : 'Review Payout Requests'}
                  </button>
                </div>
              </div>

              {/* Bottom Row: Recent Vendors Table + Urgent Alerts */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* Recent Vendors Table */}
                <div className="xl:col-span-7 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                      {isRTL ? 'التجار المسجلون في المنصة' : 'Registered Vendors'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('users')}
                      className="text-xs font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline"
                    >
                      {isRTL ? 'عرض الكل ←' : 'View All →'}
                    </button>
                  </div>

                  {recentSellers.length === 0 ? (
                    <p className="text-xs text-[#6E7874] dark:text-[#A6B0AC] py-6 text-center">
                      {isRTL ? 'لا يوجد تجار مسجلون حالياً.' : 'No vendors loaded yet.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="bg-[#F6F4EF] dark:bg-[#141918] text-[#6E7874] dark:text-[#A6B0AC]">
                            <th className="py-2.5 px-3 rounded-s-xl text-start">{isRTL ? 'المتجر' : 'Vendor'}</th>
                            <th className="py-2.5 px-3 text-start">{isRTL ? 'المدينة' : 'City'}</th>
                            <th className="py-2.5 px-3 text-start">{isRTL ? 'الحالة' : 'Status'}</th>
                            <th className="py-2.5 px-3 rounded-e-xl text-end">{isRTL ? 'إجراء' : 'Action'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#113932]/10 dark:divide-[#2A332F]">
                          {recentSellers.map((seller) => (
                            <tr key={seller.id}>
                              <td className="py-3 px-3 font-extrabold text-[#111413] dark:text-[#F6F4EF]">
                                {seller.name}
                              </td>
                              <td className="py-3 px-3 text-[#6E7874] dark:text-[#A6B0AC]">
                                {seller.dispatchCity || '—'}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    seller.isActive
                                      ? 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
                                      : 'bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]'
                                  }`}
                                >
                                  {seller.isActive
                                    ? isRTL
                                      ? 'نشط'
                                      : 'Active'
                                    : isRTL
                                    ? 'قيد المراجعة'
                                    : 'Pending'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-end">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('users')}
                                    className="px-3 py-1 rounded-xl bg-[#113932] dark:bg-[#236B5C] text-[#F6F4EF] font-extrabold text-[11px]"
                                  >
                                    {isRTL ? 'اعتماد' : 'Approve'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('users')}
                                    className="px-3 py-1 rounded-xl bg-white dark:bg-[#141918] border border-[#113932]/15 dark:border-[#2A332F] text-[#5C6662] dark:text-[#A6B0AC] font-extrabold text-[11px]"
                                  >
                                    {isRTL ? 'مراجعة' : 'Review'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Urgent Alerts & Governance Card */}
                <div className="xl:col-span-5 bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#113932]/10 dark:border-[#2A332F] p-5 shadow-sm space-y-4">
                  <h3 className="font-black text-base text-[#111413] dark:text-[#F6F4EF]">
                    {isRTL ? 'تنبيهات ونزاعات عاجلة' : 'Urgent Alerts & Disputes'}
                  </h3>

                  <div className="divide-y divide-[#113932]/10 dark:divide-[#2A332F] text-xs">
                    <div className="py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] shrink-0">
                          {isRTL ? 'بلاغات' : 'Reports'}
                        </span>
                        <span className="font-bold text-[#111413] dark:text-[#F6F4EF] truncate">
                          {isRTL
                            ? `${reviews.length} تقييمات مُبلّغ عنها`
                            : `${reviews.length} reported reviews`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('reviews')}
                        className="font-extrabold text-[#D95D39] dark:text-[#E56B47] hover:underline shrink-0"
                      >
                        {isRTL ? 'فتح' : 'Open'}
                      </button>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] shrink-0">
                          {isRTL ? 'شحنات' : 'Bosta'}
                        </span>
                        <span className="font-bold text-[#111413] dark:text-[#F6F4EF] truncate">
                          {isRTL ? 'مراقبة عمليات التوصيل عبر بوسطة' : 'Bosta delivery operations'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('shipments')}
                        className="font-extrabold text-[#113932] dark:text-[#48A996] hover:underline shrink-0"
                      >
                        {isRTL ? 'مراجعة' : 'Review'}
                      </button>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FDF2EE] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] shrink-0">
                          COD
                        </span>
                        <span className="font-bold text-[#111413] dark:text-[#F6F4EF] truncate">
                          {isRTL ? 'قائمة حظر رفض الاستلام' : 'COD anti-fraud blacklist'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('cod-blacklist')}
                        className="font-extrabold text-[#113932] dark:text-[#48A996] hover:underline shrink-0"
                      >
                        {isRTL ? 'فحص' : 'Inspect'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

      {/* TAB 2: USERS & VENDORS MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* Controls Bar: Search & Filters */}
          <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Search Box */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t('admin.searchUsersPlaceholder')}
                className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500 bg-slate-50 focus:bg-white transition-all"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white outline-none cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <option value="">{t('admin.allRoles')}</option>
                <option value="Buyer">{t('admin.buyersOnly')}</option>
                <option value="Seller">{t('admin.sellersOnly')}</option>
                <option value="Admin">{t('admin.adminsOnly')}</option>
              </select>

              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white outline-none cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <option value="">{t('admin.allStatuses')}</option>
                <option value="true">{t('admin.activeOnly')}</option>
                <option value="false">{t('admin.bannedInactive')}</option>
              </select>
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5 text-start">{t('admin.thUser')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thRole')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thContactCity')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thRegisteredAt')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thStatus')}</th>
                    <th className="px-5 py-3.5 text-end">{t('admin.thActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                        {t('admin.noUsersMatch')}
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                        {/* User ID & Name */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700">
                              {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <div>
                              <div className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                                <span>{u.name}</span>
                                <span className="text-[10px] text-slate-400 font-mono">#{u.id}</span>
                              </div>
                              <span className="text-[11px] text-slate-500 font-mono block">
                                {u.email}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Role Badge */}
                        <td className="px-4 py-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              u.role === 'Admin'
                                ? 'bg-red-100 text-red-800'
                                : u.role === 'Seller'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {getRoleLabel(u.role, t)}
                          </span>
                        </td>

                        {/* Contact & City */}
                        <td className="px-4 py-4">
                          <div className="space-y-0.5 text-slate-600">
                            {u.dispatchCity && (
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                <Building className="w-3 h-3 text-orange-500" />
                                <span>{u.dispatchCity}</span>
                              </div>
                            )}
                            {u.contactPhone && (
                              <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{u.contactPhone}</span>
                              </div>
                            )}
                            {!u.dispatchCity && !u.contactPhone && (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                          </div>
                        </td>

                        {/* Registered At */}
                        <td className="px-4 py-4 text-slate-500 text-[11px]">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : '-'}
                        </td>

                        {/* Status Badge */}
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              u.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {u.isActive ? (
                              <>
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                                <span>{t('admin.activeBadge')}</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3 h-3 text-red-600" />
                                <span>{t('admin.bannedBadge')}</span>
                              </>
                            )}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-end">
                          <button
                            onClick={() => {
                              setSelectedUser(u);
                              setShowStatusModal(true);
                              setStatusReason('');
                            }}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all shadow-sm ${
                              u.isActive
                                ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {u.isActive ? t('admin.banBtn') : t('admin.activateBtn')}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: VENDOR PAYOUT REQUESTS */}
      {activeTab === 'payouts' && (
        <div className="space-y-4">
          {/* Status Filter Selector */}
          <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">
                {t('admin.vendorSettlements')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isRTL
                  ? 'مراجعة طلبات سحب رصيد مبيعات الدفع عند الاستلام المعتمدة عبر إنستاباي والمحافظ الذكية.'
                  : 'Approve or reject cleared vendor COD earnings via InstaPay or Mobile Wallets.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={payoutStatusFilter}
                onChange={(e) => setPayoutStatusFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white outline-none cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <option value="">{t('admin.allPayoutStatuses')}</option>
                <option value="Pending">{t('payoutStatus.Pending')}</option>
                <option value="Completed">{t('payoutStatus.Completed')}</option>
                <option value="Rejected">{t('payoutStatus.Rejected')}</option>
              </select>
            </div>
          </div>

          {/* Payouts Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5 text-start">{t('admin.thRequestVendor')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thAmount')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thMethod')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thDestination')}</th>
                    <th className="px-4 py-3.5 text-start">{t('admin.thDate')}</th>
                    <th className="px-4 py-3.5 text-start">{t('common.status')}</th>
                    <th className="px-5 py-3.5 text-end">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                        {t('admin.noPayoutsMatch')}
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                        {/* ID & Vendor */}
                        <td className="px-5 py-4">
                          <div className="font-black text-slate-900 text-xs">
                            {p.sellerName || t('admin.vendorNum', { id: p.sellerId })}
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {t('admin.reqNum', { id: p.id })}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="px-4 py-4">
                          <span className="font-black text-slate-900 text-sm">
                            {formatCurrency(p.amount)}
                          </span>
                        </td>

                        {/* Method */}
                        <td className="px-4 py-4">
                          <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800">
                            {getPayoutMethodLabel(p.method, t)}
                          </span>
                        </td>

                        {/* Destination */}
                        <td className="px-4 py-4 font-mono text-[11px] text-slate-700">
                          {p.destinationAccount}
                        </td>

                        {/* Date */}
                        <td className="px-4 py-4 text-slate-500 text-[11px]">
                          {p.createdAt ? new Date(p.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : '-'}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              p.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'Rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status === 'Completed' && <CheckCircle className="w-3 h-3 text-emerald-600" />}
                            {p.status === 'Rejected' && <XCircle className="w-3 h-3 text-red-600" />}
                            {p.status === 'Pending' && <Clock className="w-3 h-3 text-amber-600" />}
                            <span>{getPayoutStatusLabel(p.status, t)}</span>
                          </span>
                          {p.adminNotes && (
                            <span className="text-[10px] text-slate-400 block mt-0.5 truncate max-w-[150px]">
                              {p.adminNotes}
                            </span>
                          )}
                        </td>

                        {/* Action */}
                        <td className="px-5 py-4 text-end">
                          {p.status === 'Pending' ? (
                            <button
                              onClick={() => {
                                setSelectedPayout(p);
                                setProcessStatus('Completed');
                                setAdminNotes('');
                                setShowProcessModal(true);
                              }}
                              className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-red-600 hover:bg-red-700 text-white shadow-sm transition-all"
                            >
                              {t('admin.processBtn')}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-semibold">
                              {p.processedAt ? new Date(p.processedAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : '-'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Reported Reviews Moderation */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          {/* Header & Filter Controls */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-orange-500" />
                <span>{isRTL ? 'إدارة التقييمات المبلغ عنها ومراقبة المحتوى' : 'Reported Reviews & Moderation Queue'}</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isRTL
                  ? 'مراجعة بلاغات المستخدمين ضد التقييمات وحجب التقييمات المسيئة أو استعادتها.'
                  : 'Review user reports on product reviews and hide or restore content.'}
              </p>
            </div>

            {/* Filter Pills: ALL | VISIBLE | HIDDEN */}
            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
              {[
                { id: 'ALL', label: isRTL ? 'الكل' : 'All' },
                { id: 'VISIBLE', label: isRTL ? 'النشطة' : 'Visible' },
                { id: 'HIDDEN', label: isRTL ? 'المحجوبة' : 'Hidden' },
              ].map((f) => (
                <button
                  key={`rev-filter-${f.id}`}
                  onClick={() => setReviewFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl transition-all ${
                    reviewFilter === f.id
                      ? 'bg-white text-slate-900 shadow-sm font-black'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {reviewsLoading ? (
            <div className="p-12 text-center text-xs text-slate-400 font-bold">
              {t('common.loading')}
            </div>
          ) : reviews.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-sm space-y-2">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="font-black text-sm text-slate-800">
                {isRTL ? 'لا توجد تقييمات مبلغ عنها' : 'No Reported Reviews Found'}
              </h3>
              <p className="text-xs text-slate-400">
                {isRTL ? 'طابور المراجعة نظيف تماماً ولا توجد بلاغات معلقة مطابقة للمحدد.' : 'The review moderation queue is clear.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => {
                const isExpanded = Boolean(expandedReports[rev.id]);
                const reportsList = Array.isArray(rev.reports) ? rev.reports : [];

                return (
                  <div
                    key={`reported-rev-${rev.id}`}
                    className={`bg-white rounded-3xl p-6 border shadow-sm transition-all space-y-4 ${
                      rev.isHidden ? 'border-red-200 bg-red-50/20' : 'border-slate-200/80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-sm text-slate-900">
                            {rev.userName || (isRTL ? 'مشتري معتمد' : 'Verified Buyer')}
                          </span>
                          <span className="text-xs text-slate-400">•</span>
                          <span className="text-xs font-bold text-orange-600">
                            {rev.productName || (isRTL ? 'منتج سوق مصر' : 'Product')}
                          </span>
                          <span className="text-xs text-slate-400">•</span>
                          <span className="text-[11px] text-slate-400">
                            {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : ''}
                          </span>
                        </div>

                        {/* Star Rating */}
                        <div className="flex items-center gap-1 mt-1 text-amber-500">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={`star-${rev.id}-${star}`}
                              className={`w-3.5 h-3.5 ${
                                star <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                              }`}
                            />
                          ))}
                          <span className="text-xs font-mono font-bold text-slate-700 ms-1.5">
                            {rev.rating}/5
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {rev.isHidden ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-red-100 text-red-800 border border-red-200 flex items-center gap-1">
                            <EyeOff className="w-3 h-3 text-red-600" />
                            <span>{isRTL ? 'محجوب' : 'Hidden'}</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                            <Eye className="w-3 h-3 text-emerald-600" />
                            <span>{isRTL ? 'نشط' : 'Visible'}</span>
                          </span>
                        )}

                        <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                          <Flag className="w-3 h-3 text-amber-600" />
                          <span>
                            {reportsList.length || rev.reportCount || 1} {isRTL ? 'بلاغات' : 'Reports'}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Review Comment */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-800 leading-relaxed font-medium">
                      "{rev.comment}"
                    </div>

                    {/* Review Images (if any) */}
                    {Array.isArray(rev.imageUrls) && rev.imageUrls.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {rev.imageUrls.map((img, i) => (
                          <img
                            key={`rev-img-${rev.id}-${i}`}
                            src={getImageUrl(img) || img}
                            alt="Review attachment"
                            onError={handleImageError}
                            className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                          />
                        ))}
                      </div>
                    )}

                    {/* Footer Actions & Reports Drawer */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleReportsExpand(rev.id)}
                        className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        <span>
                          {isExpanded
                            ? (isRTL ? 'إخفاء تفاصيل البلاغات' : 'Hide Report Details')
                            : (isRTL ? `عرض تفاصيل البلاغات (${reportsList.length})` : `View Reports (${reportsList.length})`)}
                        </span>
                      </button>

                      {/* Moderation Button */}
                      <button
                        type="button"
                        onClick={() => handleToggleHideReview(rev)}
                        disabled={modLoadingId === rev.id}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50 ${
                          rev.isHidden
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-red-600 hover:bg-red-700 text-white'
                        }`}
                      >
                        {rev.isHidden ? (
                          <>
                            <Eye className="w-4 h-4" />
                            <span>{isRTL ? 'إلغاء الحجب واستعادة التقييم' : 'Unhide Review'}</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-4 h-4" />
                            <span>{isRTL ? 'حجب هذا التقييم فوراً' : 'Hide Review'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Expanded Reports Sub-table */}
                    {isExpanded && (
                      <div className="mt-3 p-4 rounded-2xl bg-slate-900 text-white space-y-2.5 text-xs animate-in fade-in">
                        <span className="font-black text-amber-400 block text-[11px] uppercase tracking-wider">
                          {isRTL ? 'سجل بلاغات المستخدمين ضد هذا التقييم' : 'User Reports Log'}
                        </span>
                        {reportsList.length === 0 ? (
                          <p className="text-slate-400 text-xs">
                            {isRTL ? 'لا توجد ملاحظات إضافية مسجلة.' : 'No detailed reports recorded.'}
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-800">
                            {reportsList.map((rep, idx) => (
                              <div key={`rep-${rev.id}-${idx}`} className="py-2 space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-bold text-orange-400">
                                    {rep.reason || (isRTL ? 'محتوى غير لائق' : 'Inappropriate')}
                                  </span>
                                  <span className="text-slate-500 font-mono">
                                    {rep.createdAt ? new Date(rep.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US') : ''}
                                  </span>
                                </div>
                                {rep.details && (
                                  <p className="text-slate-300 text-[11px] leading-relaxed">
                                    {rep.details}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Category Management */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-red-600" />
                <span>{t('categoriesAdmin.title')}</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isRTL
                  ? 'إدارة فئات المنتجات، الترتيب، وتفعيل/تعطيل الفئات في المتجر.'
                  : 'Manage product categories, sorting order, and active storefront visibility.'}
              </p>
            </div>

            <button
              onClick={handleOpenAddCategory}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-md shadow-red-600/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{t('categoriesAdmin.addCategory')}</span>
            </button>
          </div>

          {categoriesLoading ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80">
              <StoreLoader size="sm" fullHeight={false} />
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold">
                      <th className="py-3 px-4 text-start">#</th>
                      <th className="py-3 px-4 text-start">{t('categoriesAdmin.nameAr')}</th>
                      <th className="py-3 px-4 text-start">{t('categoriesAdmin.nameEn')}</th>
                      <th className="py-3 px-4 text-start">{t('categoriesAdmin.displayOrder')}</th>
                      <th className="py-3 px-4 text-start">{t('categoriesAdmin.productsCount')}</th>
                      <th className="py-3 px-4 text-start">{t('categoriesAdmin.status')}</th>
                      <th className="py-3 px-4 text-end">{t('categoriesAdmin.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categoriesList.map((cat) => (
                      <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-mono text-slate-400 font-bold">{cat.id}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{cat.nameAr || '—'}</td>
                        <td className="py-3 px-4 font-medium text-slate-700">{cat.nameEn || cat.name || '—'}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-600">{cat.displayOrder ?? 0}</td>
                        <td className="py-3 px-4">
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                            {cat.productsCount ?? 0}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              cat.isActive !== false
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {cat.isActive !== false ? t('categoriesAdmin.active') : t('categoriesAdmin.inactive')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-end">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditCategory(cat)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                              title={t('categoriesAdmin.editCategory')}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(cat)}
                              className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                              title={t('categoriesAdmin.delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: ADMIN AUDIT LOGS */}
      {activeTab === 'audit-logs' && (
        <div className="space-y-6">
          {/* Header & Controls Bar */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-red-600" />
                <span>{t('adminPortal.auditLogs.title')}</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t('adminPortal.auditLogs.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* Entity Type Filter */}
              <select
                value={auditEntityTypeFilter}
                onChange={(e) => setAuditEntityTypeFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="">{t('adminPortal.auditLogs.allEntities')}</option>
                <option value="Category">{t('adminPortal.auditLogs.entityCategory')}</option>
                <option value="User">{t('adminPortal.auditLogs.entityUser')}</option>
                <option value="Product">{t('adminPortal.auditLogs.entityProduct')}</option>
                <option value="Review">{t('adminPortal.auditLogs.entityReview')}</option>
                <option value="Order">{t('adminPortal.auditLogs.entityOrder')}</option>
              </select>

              {/* Action Filter */}
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="">{t('adminPortal.auditLogs.allActions')}</option>
                <option value="CreateCategory">{t('adminPortal.auditLogs.actionCreateCategory')}</option>
                <option value="UpdateCategory">{t('adminPortal.auditLogs.actionUpdateCategory')}</option>
                <option value="DeleteCategory">{t('adminPortal.auditLogs.actionDeleteCategory')}</option>
                <option value="ActivateUser">{t('adminPortal.auditLogs.actionActivateUser')}</option>
                <option value="DeactivateUser">{t('adminPortal.auditLogs.actionDeactivateUser')}</option>
              </select>

              {/* Refresh button */}
              <button
                onClick={() => fetchAuditLogs(auditPage)}
                disabled={auditLoading}
                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors disabled:opacity-50"
                title={t('common.refresh')}
              >
                <RefreshCw className={`w-4 h-4 ${auditLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Audit Logs Table / Empty State */}
          {auditLoading ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-sm">
              <StoreLoader size="sm" fullHeight={false} />

            </div>
          ) : auditLogs.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-sm">
              <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">{t('adminPortal.auditLogs.noLogsTitle')}</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {t('adminPortal.auditLogs.noLogsDesc')}
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold">
                    <tr>
                      <th className="px-5 py-3.5 text-start">#</th>
                      <th className="px-5 py-3.5 text-start">{t('adminPortal.auditLogs.colDate')}</th>
                      <th className="px-5 py-3.5 text-start">{t('adminPortal.auditLogs.colAdmin')}</th>
                      <th className="px-5 py-3.5 text-start">{t('adminPortal.auditLogs.colAction')}</th>
                      <th className="px-5 py-3.5 text-start">{t('adminPortal.auditLogs.colEntity')}</th>
                      <th className="px-5 py-3.5 text-start">{t('adminPortal.auditLogs.colDetails')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {auditLogs.map((log) => {
                      const isDangerAction = /Delete|Deactivate|Ban|Reject/i.test(log.action);
                      const isSuccessAction = /Create|Activate|Complete|Approve/i.test(log.action);

                      return (
                        <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-5 py-3 font-mono text-slate-400 text-[11px]">
                            #{log.id}
                          </td>
                          <td className="px-5 py-3 text-slate-600 whitespace-nowrap text-[11px]">
                            {new Date(log.createdAt).toLocaleString(isRTL ? 'ar-EG' : 'en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <div className="font-bold text-slate-900 text-xs">
                              {log.adminName || (log.adminId ? `#${log.adminId}` : t('adminPortal.auditLogs.system'))}
                            </div>
                            {log.adminEmail && (
                              <div className="text-[10px] text-slate-400 font-mono">
                                {log.adminEmail}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider ${
                                isDangerAction
                                  ? 'bg-red-100 text-red-800'
                                  : isSuccessAction
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {log.action}
                            </span>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap text-slate-700">
                            <span className="font-bold">{log.entityType}</span>
                            {log.entityId && (
                              <span className="text-slate-400 font-mono ms-1 text-[11px]">
                                ({log.entityId})
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-slate-600 max-w-md break-words text-[11px] leading-relaxed">
                            {log.details || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Bar */}
              <div className="p-4 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <span className="text-slate-500 font-medium">
                  {t('adminPortal.auditLogs.totalCount', { count: auditTotalCount })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchAuditLogs(auditPage - 1)}
                    disabled={auditPage <= 1 || auditLoading}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                  >
                    {t('common.previous')}
                  </button>
                  <span className="font-bold text-slate-800 px-2">
                    {auditPage}
                  </span>
                  <button
                    onClick={() => fetchAuditLogs(auditPage + 1)}
                    disabled={auditPage >= Math.max(1, Math.ceil(auditTotalCount / 30)) || auditLoading}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                  >
                    {t('common.next')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: 2FA SECURITY */}
      {activeTab === 'security' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900">
                    {t('adminPortal.twoFactor.title')}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t('adminPortal.twoFactor.subtitle')}
                  </p>
                </div>
              </div>

              <button
                onClick={fetchTwoFactorStatus}
                disabled={twoFactorLoading}
                className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors disabled:opacity-50 self-start sm:self-auto"
                title={t('common.refresh')}
              >
                <RefreshCw className={`w-4 h-4 ${twoFactorLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {twoFactorLoading ? (
              <div className="p-12 text-center">
                <StoreLoader size="sm" fullHeight={false} />
  
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      {t('adminPortal.twoFactor.status')}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${
                          twoFactorStatus?.isEnabled
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {twoFactorStatus?.isEnabled ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{t('adminPortal.twoFactor.statusActive')}</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>{t('adminPortal.twoFactor.statusDisabled')}</span>
                          </>
                        )}
                      </span>
                      {twoFactorStatus?.isEnforced && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                          <Lock className="w-3 h-3 text-purple-600" />
                          <span>{t('adminPortal.twoFactor.enforcedPolicy')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={handleStartSetup}
                      disabled={setupSubmitting}
                      className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 disabled:opacity-50 active:scale-[0.99]"
                    >
                      <Key className="w-4 h-4" />
                      <span>{t('adminPortal.twoFactor.setupButton')}</span>
                    </button>

                    {twoFactorStatus?.isEnabled && !twoFactorStatus?.isEnforced && (
                      <button
                        onClick={() => {
                          setDisablePassword('');
                          setShowDisableModal(true);
                        }}
                        className="px-4 py-2.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 text-xs font-bold rounded-xl transition-all"
                      >
                        {t('adminPortal.twoFactor.disableButton')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 9: COD REFUSAL BLACKLIST (GAP-ADM-02 & GAP-ORD-05) */}
      {activeTab === 'cod-blacklist' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900">
                    {t('adminPortal.codBlacklist.title', isRTL ? 'قائمة حظر الدفع عند الاستلام (COD Blacklist)' : 'COD Refusal Blacklist')}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t('adminPortal.codBlacklist.subtitle', isRTL ? 'إدارة العملاء وأرقام الهواتف المحظورة من خيار الدفع عند الاستلام بسبب تكرار رفض الاستلام أو الاحتيال' : 'Manage phone numbers and buyers blocked from Cash on Delivery due to serial doorstep refusals')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setShowAddBlacklistModal(true)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-md shadow-rose-600/20 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isRTL ? 'إضافة رقم للقائمة' : 'Block Phone'}</span>
                </button>
                <button
                  type="button"
                  onClick={fetchCodBlacklist}
                  disabled={codBlacklistLoading}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${codBlacklistLoading ? 'animate-spin' : ''}`} />
                  <span>{t('common.refresh')}</span>
                </button>
              </div>
            </div>

            {/* Blacklist Table */}
            {codBlacklistLoading ? (
              <div className="py-12 flex justify-center items-center text-slate-400 gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-red-600" />
                <span className="text-xs font-bold">{t('common.loading')}</span>
              </div>
            ) : codBlacklist.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <ShieldCheck className="w-10 h-10 mx-auto text-emerald-400" />
                <p className="text-xs font-bold">{isRTL ? 'قائمة الحظر فارغة حالياً' : 'No blacklisted entries found'}</p>
                <p className="text-[11px] text-slate-400">{isRTL ? 'يتم إدراج الأرقام تلقائياً عند 3 مرات رفض متتالية، أو يدوياً عبر الزر أعلاه.' : 'Entries are added automatically after 3 refusals or manually.'}</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-2xl">
                <table className="w-full text-xs text-start">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold">
                      <th className="p-3.5 text-start">{isRTL ? 'رقم الهاتف' : 'Phone'}</th>
                      <th className="p-3.5 text-start">{isRTL ? 'المستخدم' : 'Buyer'}</th>
                      <th className="p-3.5 text-start">{isRTL ? 'سبب الإدراج' : 'Reason'}</th>
                      <th className="p-3.5 text-center">{isRTL ? 'مرات الرفض' : 'Refusals'}</th>
                      <th className="p-3.5 text-center">{isRTL ? 'مؤشر المخاطر' : 'Risk Score'}</th>
                      <th className="p-3.5 text-center">{isRTL ? 'الحالة' : 'Status'}</th>
                      <th className="p-3.5 text-start">{isRTL ? 'التاريخ' : 'Date'}</th>
                      <th className="p-3.5 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {codBlacklist.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5 font-mono font-bold text-slate-900" dir="ltr">
                          {entry.phoneNormalized}
                        </td>
                        <td className="p-3.5 text-slate-700">
                          {entry.userName || (entry.userId ? `ID: #${entry.userId}` : (isRTL ? 'غير مسجل' : 'Guest/External'))}
                        </td>
                        <td className="p-3.5 text-slate-600 max-w-xs truncate" title={entry.reason}>
                          {entry.reason}
                        </td>
                        <td className="p-3.5 text-center font-mono font-bold text-rose-600">
                          {entry.refusalCount}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full font-mono font-bold text-[10px] ${
                            entry.riskScore >= 90 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {entry.riskScore}/100
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                            entry.isBlocked ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {entry.isBlocked ? (isRTL ? 'محظور COD' : 'COD Blocked') : (isRTL ? 'مفعل' : 'Active')}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-400 text-[11px]">
                          {new Date(entry.createdAt).toLocaleDateString(isRTL ? 'ar-EG' : 'en-US')}
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveFromBlacklist(entry.id)}
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 text-rose-600 hover:text-rose-700 border border-slate-200 rounded-lg text-[11px] font-bold shadow-sm transition-all"
                          >
                            {isRTL ? 'فك الحظر / حذف' : 'Unblock / Delete'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD PHONE TO COD BLACKLIST */}
      {showAddBlacklistModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true" aria-label="حظر رقم من الدفع عند الاستلام">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-black text-sm text-slate-900">
                  {isRTL ? 'إدراج رقم في قائمة حظر COD' : 'Add Phone to COD Blacklist'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isRTL ? 'سيتم منع أي طلب دفع عند الاستلام مرتبط بهذا الرقم فوراً' : 'Any COD order associated with this phone will be blocked immediately'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBlacklistModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddToBlacklist} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isRTL ? 'رقم الهاتف المصري' : 'Egyptian Phone Number'} *
                </label>
                <input
                  type="tel"
                  required
                  value={blacklistPhone}
                  onChange={(e) => setBlacklistPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-rose-500 font-mono"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isRTL ? 'سبب الحظر أو الإدراج' : 'Reason for Blocking'} *
                </label>
                <textarea
                  required
                  rows={3}
                  value={blacklistReason}
                  onChange={(e) => setBlacklistReason(e.target.value)}
                  placeholder={isRTL ? 'رفض استلام متكرر عند الباب، عنوان وهمي، أو بلاغ احتيال...' : 'Serial doorstep refusal, fake address, or fraud report...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {isRTL ? 'مؤشر المخاطر (0-100)' : 'Risk Score (0-100)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={blacklistRiskScore}
                  onChange={(e) => setBlacklistRiskScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-rose-500 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddBlacklistModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={blacklistSubmitting || !blacklistPhone || !blacklistReason}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md shadow-rose-600/20 disabled:opacity-50"
                >
                  {blacklistSubmitting ? t('common.loading') : (isRTL ? 'حفظ الحظر' : 'Save Block')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 8: SHIPMENTS & OPERATIONS (GAP-REL-03 & GAP-ADM-01) */}
      {activeTab === 'shipments' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Truck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900">
                    {t('adminPortal.shipments.title', isRTL ? 'إدارة الشحنات والعمليات الميدانية' : 'Shipments & Field Operations')}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t('adminPortal.shipments.subtitle', isRTL ? 'متابعة بوالص الشحن وتحديث حالات التوصيل وتسوية نقدية الدفع عند الاستلام (COD)' : 'Track waybills, update carrier delivery status, and settle COD remittance')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => fetchShipments(shipmentPage)}
                disabled={shipmentsLoading}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 transition-all self-start sm:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${shipmentsLoading ? 'animate-spin' : ''}`} />
                <span>{t('common.refresh')}</span>
              </button>
            </div>

            {/* Bosta Live API v2 Control Panel */}
            <BostaControlCard />

            {/* Shipment Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  {t('common.status')}
                </label>
                <select
                  value={shipmentStatusFilter}
                  onChange={(e) => setShipmentStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-800 outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">{t('common.all') || (isRTL ? 'كافة الحالات' : 'All Statuses')}</option>
                  <option value="Created">{isRTL ? 'تم إنشاء الشحنة' : 'Created'}</option>
                  <option value="HandedToCarrier">{isRTL ? 'سُلمت لشركة الشحن' : 'Handed to Carrier'}</option>
                  <option value="InTransit">{isRTL ? 'في الطريق للتسليم' : 'In Transit'}</option>
                  <option value="ReadyForPickup">{isRTL ? 'جاهزة للاستلام' : 'Ready for Pickup'}</option>
                  <option value="Delivered">{isRTL ? 'تم التسليم بنجاح' : 'Delivered'}</option>
                  <option value="Returned">{isRTL ? 'مرتجع / رفض استلام' : 'Returned'}</option>
                  <option value="Cancelled">{isRTL ? 'ملغاة' : 'Cancelled'}</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  {isRTL ? 'رقم الطلب' : 'Order ID'}
                </label>
                <input
                  type="number"
                  value={shipmentOrderFilter}
                  onChange={(e) => setShipmentOrderFilter(e.target.value)}
                  placeholder={isRTL ? 'مثال: 105' : 'e.g. 105'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-800 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  {isRTL ? 'معرّف البائع' : 'Seller ID'}
                </label>
                <input
                  type="number"
                  value={shipmentSellerFilter}
                  onChange={(e) => setShipmentSellerFilter(e.target.value)}
                  placeholder={isRTL ? 'مثال: 4' : 'e.g. 4'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-800 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setShipmentStatusFilter('');
                    setShipmentOrderFilter('');
                    setShipmentSellerFilter('');
                  }}
                  className="w-full px-4 py-2 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl font-bold transition-colors"
                >
                  {t('common.reset')}
                </button>
              </div>
            </div>

            {/* Shipments List */}
            {shipmentsLoading ? (
              <div className="py-12 flex justify-center items-center text-slate-400 gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-red-600" />
                <span className="text-xs font-bold">{t('common.loading')}</span>
              </div>
            ) : shipments.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <Package className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-xs font-bold">{isRTL ? 'لا توجد شحنات مطابقة للبحث' : 'No shipments found'}</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 rounded-2xl">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                    <tr>
                      <th className="p-3.5 whitespace-nowrap">{isRTL ? 'الشحنة / الطلب' : 'Shipment / Order'}</th>
                      <th className="p-3.5 whitespace-nowrap">{isRTL ? 'المستلم والعنوان المصري' : 'Recipient & Detailed Address'}</th>
                      <th className="p-3.5 whitespace-nowrap">{isRTL ? 'البائع والأصناف' : 'Seller & Items'}</th>
                      <th className="p-3.5 whitespace-nowrap">{isRTL ? 'المبالغ وتسوية COD' : 'Financials & COD'}</th>
                      <th className="p-3.5 whitespace-nowrap">{isRTL ? 'الحالة والمعاينة' : 'Status & Inspection'}</th>
                      <th className="p-3.5 whitespace-nowrap text-center">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shipments.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5 align-top">
                          <div className="font-black text-slate-900">#{s.id}</div>
                          <div className="text-[11px] text-slate-500 font-bold mt-0.5">
                            {isRTL ? 'الطلب:' : 'Order:'} #{s.orderId}
                          </div>
                          {s.trackingNumber && (
                            <div className="text-[10px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded font-mono mt-1 inline-block">
                              AWB: {s.trackingNumber}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-400 mt-1">
                            {new Date(s.createdAt).toLocaleDateString('ar-EG')}
                          </div>
                        </td>

                        <td className="p-3.5 align-top max-w-xs">
                          <div className="font-bold text-slate-800">{s.recipientName || s.buyerName}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5" dir="ltr">
                            {s.recipientPhone || s.buyerPhone}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-1">
                            {s.governorate} • {s.city} {s.area ? `• ${s.area}` : ''}
                          </div>
                          {/* Egyptian Detailed Address Fields (GAP-LOG-04) */}
                          <div className="flex flex-wrap gap-1 mt-1 text-[10px]">
                            {s.buildingNumber && (
                              <span className="bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                                {isRTL ? 'عمارة:' : 'Bldg:'} {s.buildingNumber}
                              </span>
                            )}
                            {s.floor && (
                              <span className="bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                                {isRTL ? 'دور:' : 'Floor:'} {s.floor}
                              </span>
                            )}
                            {s.apartment && (
                              <span className="bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                                {isRTL ? 'شقة:' : 'Apt:'} {s.apartment}
                              </span>
                            )}
                            {s.landmark && (
                              <span className="bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded font-medium">
                                📍 {s.landmark}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="p-3.5 align-top max-w-xs">
                          <div className="font-bold text-slate-800">{s.sellerName}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {s.items?.length || 0} {isRTL ? 'أصناف:' : 'items:'}
                          </div>
                          <ul className="text-[10px] text-slate-600 list-disc list-inside mt-1 space-y-0.5">
                            {s.items?.slice(0, 2).map((item, idx) => (
                              <li key={idx} className="truncate">
                                {item.quantity}x {item.productName}
                              </li>
                            ))}
                            {(s.items?.length || 0) > 2 && (
                              <li className="text-slate-400 font-bold">
                                +{(s.items?.length || 0) - 2} {isRTL ? 'آخرين...' : 'more...'}
                              </li>
                            )}
                          </ul>
                        </td>

                        <td className="p-3.5 align-top">
                          <div className="font-bold text-slate-800">
                            {formatCurrency(s.codAmount || s.deliveryCost)}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {isRTL ? 'الشحن:' : 'Delivery:'} {formatCurrency(s.deliveryCost)}
                          </div>
                          <div className="mt-1 space-y-1">
                            {s.isCodSettled ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                                  <CheckCircle className="w-3 h-3" />
                                  {t('codSettlement.alreadySettledBadge')}
                                </span>
                                {s.settlementReference && (
                                  <div className="text-[10px] font-mono text-slate-500">
                                    {t('codSettlement.refShort')} {s.settlementReference}
                                  </div>
                                )}
                              </>
                            ) : s.flaggedForReview ? (
                              <span className="inline-flex items-center gap-1 text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full">
                                <AlertTriangle className="w-3 h-3" />
                                {t('codSettlement.flaggedBadge')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                                <Clock className="w-3 h-3" />
                                {isRTL ? 'بانتظار التوريد' : 'Unsettled'}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="p-3.5 align-top">
                          <div>
                            <span
                              className={`inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                                s.status === 'Delivered'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : s.status === 'Returned'
                                  ? 'bg-rose-100 text-rose-800'
                                  : s.status === 'InTransit'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {s.status}
                            </span>
                          </div>
                          {s.returnReason && (
                            <div className="text-[10px] text-rose-600 font-bold mt-1">
                              ⚠️ {s.returnReason}
                            </div>
                          )}
                          {s.allowInspection && (
                            <div className="mt-1.5">
                              <span className="inline-flex items-center gap-1 text-[9px] bg-teal-50 text-teal-800 border border-teal-200 px-1.5 py-0.2 rounded font-bold">
                                🔍 {isRTL ? 'معاينة عند الاستلام' : 'Open Box'}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="p-3.5 align-top text-center">
                          <button
                            type="button"
                            onClick={() => handleOpenShipmentModal(s)}
                            className="px-3 py-1.5 bg-[#113932] hover:bg-[#0C2924] text-white rounded-xl text-xs font-bold shadow-xs transition-all whitespace-nowrap cursor-pointer"
                          >
                            {isRTL ? 'تعديل / تسوية' : 'Manage'}
                          </button>
                          {s.trackingNumber && (
                            <div className="flex flex-wrap items-center justify-center gap-1 mt-1.5">
                              <button
                                type="button"
                                disabled={bostaBusyId === s.id}
                                onClick={() => handleSyncBostaShipment(s)}
                                className="px-2 py-1 rounded-lg bg-[#DCE7E3] hover:bg-[#B6CEC6] text-[#113932] text-[10px] font-bold transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                              >
                                {t('bosta.syncBtn')}
                              </button>
                              <button
                                type="button"
                                disabled={bostaBusyId === s.id}
                                onClick={() => handleDownloadBostaAwb(s)}
                                className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                              >
                                {t('bosta.awbBtn')}
                              </button>
                              {(s.status === 'Delivered' || s.status === 'Returned') && (
                                <button
                                  type="button"
                                  disabled={bostaBusyId === s.id}
                                  onClick={() => handleCreateBostaReturn(s)}
                                  className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-bold transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                                >
                                  {t('bosta.returnPickupBtn')}
                                </button>
                              )}
                              {s.status !== 'Delivered' && s.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  disabled={bostaBusyId === s.id}
                                  onClick={() => handleCancelBostaShipment(s)}
                                  className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                                >
                                  {t('bosta.cancelBtn')}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {shipmentTotalCount > 15 && (
              <div className="flex items-center justify-between text-xs text-slate-500 pt-4 border-t border-slate-100">
                <div>
                  {isRTL ? 'إجمالي الشحنات:' : 'Total:'} <span className="font-bold text-slate-800">{shipmentTotalCount}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchShipments(shipmentPage - 1)}
                    disabled={shipmentPage <= 1 || shipmentsLoading}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                  >
                    {t('common.previous')}
                  </button>
                  <span className="font-bold text-slate-800 px-2">{shipmentPage}</span>
                  <button
                    onClick={() => fetchShipments(shipmentPage + 1)}
                    disabled={shipmentPage >= Math.max(1, Math.ceil(shipmentTotalCount / 15)) || shipmentsLoading}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                  >
                    {t('common.next')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 10: RETURNS & DISPUTES ARBITRATION (GAP-SEL-03 & GAP-ORD-03) */}
      {activeTab === 'returns' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <RotateCcw className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900">
                    {t('adminPortal.returns.title', isRTL ? 'إدارة المرتجعات وفصل النزاعات التجارية' : 'Returns & Dispute Arbitration')}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t('adminPortal.returns.subtitle', isRTL ? 'متابعة طلبات الإرجاع وقانون حماية المستهلك 181/2018 والفصل الإداري في نزاعات التجار للطّرود التالفة' : 'Audit return requests, enforce Law 181/2018 compliance, and arbitrate damaged/swapped parcel disputes')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    const next = !returnDisputeFilter;
                    setReturnDisputeFilter(next);
                    fetchAdminReturns(next);
                  }}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                    returnDisputeFilter
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{isRTL ? 'النزاعات المعلقة فقط' : 'Disputed Only'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fetchAdminReturns(returnDisputeFilter)}
                  disabled={adminReturnsLoading}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${adminReturnsLoading ? 'animate-spin' : ''}`} />
                  <span>{t('common.refresh')}</span>
                </button>
              </div>
            </div>

            {/* Returns Table */}
            {adminReturnsLoading ? (
              <div className="py-12 flex justify-center items-center text-slate-400 gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-orange-600" />
                <span className="text-xs font-bold">{t('common.loading')}</span>
              </div>
            ) : adminReturns.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <ShieldCheck className="w-10 h-10 mx-auto text-emerald-400" />
                <p className="text-xs font-bold">{isRTL ? 'لا توجد طلبات إرجاع مطابقة' : 'No return requests found'}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                      <th className="p-3.5 text-start">ID / Order</th>
                      <th className="p-3.5 text-start">{isRTL ? 'المشتري والمنتج' : 'Buyer & Product'}</th>
                      <th className="p-3.5 text-start">{isRTL ? 'المبلغ والكمية' : 'Amount & Qty'}</th>
                      <th className="p-3.5 text-start">{isRTL ? 'قانون 181 / الفئة' : 'Law 181 Category'}</th>
                      <th className="p-3.5 text-start">{isRTL ? 'الحالة والشحن العكسي' : 'Status & Reverse Tracking'}</th>
                      <th className="p-3.5 text-end">{isRTL ? 'الإجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {adminReturns.map((ret) => (
                      <tr key={ret.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5">
                          <span className="font-bold text-slate-900 block">#{ret.id}</span>
                          <span className="text-slate-400 text-[11px]">Order #{ret.orderId}</span>
                        </td>
                        <td className="p-3.5">
                          <span className="font-bold text-slate-800 block">{ret.productName}</span>
                          <span className="text-slate-500 text-[11px]">{ret.buyerName}</span>
                        </td>
                        <td className="p-3.5 font-mono">
                          <span className="font-bold text-emerald-600 block">{formatCurrency(ret.refundAmount)}</span>
                          <span className="text-slate-500 text-[11px]">{ret.quantity} pcs</span>
                        </td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-bold rounded">
                            {ret.category === 'ManufacturingDefect30Day'
                              ? (isRTL ? 'عيب صناعة (30 يوماً)' : 'Defect (30d)')
                              : (isRTL ? 'عدول (14 يوماً)' : 'Standard (14d)')}
                          </span>
                        </td>
                        <td className="p-3.5 space-y-1">
                          <div className="flex items-center gap-1.5">
                            {ret.isDisputed && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-black bg-purple-100 text-purple-800 border border-purple-200">
                                {isRTL ? 'قيد النزاع' : 'Disputed'}
                              </span>
                            )}
                            <span className="font-semibold text-slate-700 text-[11px]">{ret.status}</span>
                          </div>
                          {ret.reverseTrackingNumber && (
                            <span className="font-mono text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 block w-max">
                              {ret.reverseTrackingNumber}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-end">
                          {ret.isDisputed ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDispute(ret);
                                setDisputeDecision('FavorBuyer');
                                setDisputeNotes('');
                              }}
                              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors"
                            >
                              {isRTL ? 'البت في النزاع' : 'Arbitrate'}
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ARBITRATE RETURN DISPUTE */}
      {selectedDispute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <Scale className="w-5 h-5 text-purple-600" />
                <span>{isRTL ? `فصل في نزاع المرتجع #${selectedDispute.id}` : `Arbitrate Return Dispute #${selectedDispute.id}`}</span>
              </h3>
              <button
                onClick={() => setSelectedDispute(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Dispute Context */}
            <div className="p-3.5 bg-purple-50/70 rounded-2xl border border-purple-200 text-xs text-purple-950 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-bold text-purple-900">{isRTL ? 'المنتج والمبلغ:' : 'Product & Refund:'}</span>
                <span className="font-black font-mono text-emerald-700">{formatCurrency(selectedDispute.refundAmount)}</span>
              </div>
              <div>
                <span className="font-bold block text-purple-900 mb-0.5">{isRTL ? 'سبب النزاع المرفوع من التاجر:' : 'Seller Dispute Reason:'}</span>
                <p className="bg-white p-2.5 rounded-xl border border-purple-200 leading-relaxed text-slate-800">
                  {selectedDispute.disputeReason}
                </p>
              </div>
              {selectedDispute.disputeEvidenceUrls && selectedDispute.disputeEvidenceUrls.length > 0 && (
                <div>
                  <span className="font-bold block text-purple-900 mb-1">{isRTL ? 'روابط صور الإثبات:' : 'Evidence URLs:'}</span>
                  <div className="flex flex-wrap gap-2">
                    {selectedDispute.disputeEvidenceUrls.map((url, i) => (
                      <a
                        key={i}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-purple-700 underline font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-purple-200"
                      >
                        Evidence #{i + 1}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleResolveDisputeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {isRTL ? 'قرار الإدارة والفصل في النزاع *:' : 'Administrative Ruling *:'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDisputeDecision('FavorBuyer')}
                    className={`p-3.5 rounded-2xl border text-start transition-all ${
                      disputeDecision === 'FavorBuyer'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm font-black'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <p className="text-xs">{isRTL ? 'لصالح المشتري' : 'Favor Buyer'}</p>
                    <p className="text-[10px] text-slate-500 mt-1">{isRTL ? 'إتمام الإرجاع وإيداع المبلغ بالمحفظة واستعادة المخزون' : 'Approve return & refund buyer wallet'}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisputeDecision('FavorSeller')}
                    className={`p-3.5 rounded-2xl border text-start transition-all ${
                      disputeDecision === 'FavorSeller'
                        ? 'border-red-600 bg-red-50 text-red-950 shadow-sm font-black'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <p className="text-xs">{isRTL ? 'لصالح التاجر' : 'Favor Seller'}</p>
                    <p className="text-[10px] text-slate-500 mt-1">{isRTL ? 'رفض الإرجاع لحماية التاجر من الاحتيال دون رد أموال' : 'Reject return, no refund or seller deduction'}</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isRTL ? 'ملاحظات وتبرير القرار (سجل المنصة) *:' : 'Resolution Notes & Rationale *:'}
                </label>
                <textarea
                  required
                  rows={3}
                  value={disputeNotes}
                  onChange={(e) => setDisputeNotes(e.target.value)}
                  placeholder={isRTL ? 'وثّق أسباب هذا القرار الإداري وسند التحقيق...' : 'Document the reasons and rationale for this ruling...'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-purple-600 resize-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDispute(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingDisputeResolution}
                  className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors shadow-sm disabled:opacity-50"
                >
                  {submittingDisputeResolution ? t('common.loading') : (isRTL ? 'اعتماد القرار الإداري' : 'Issue Ruling')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SETUP 2FA */}
      {showSetupModal && setupData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-red-600" />
                <span>{t('adminPortal.twoFactor.modalTitle')}</span>
              </h3>
              <button
                onClick={() => setShowSetupModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmEnable} className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs text-slate-600 font-medium">
                  {t('adminPortal.twoFactor.step1')}
                </p>
                {setupData.qrCodeUri && (
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(setupData.qrCodeUri)}`}
                    alt="2FA QR Code"
                    onError={handleImageError}
                    className="w-40 h-40 mx-auto rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
                  />
                )}
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 block">
                    {t('adminPortal.twoFactor.step1Manual')}
                  </span>
                  <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-mono">
                    <span className="truncate select-all text-slate-800 font-bold">
                      {setupData.manualEntryKey || setupData.secretKey}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(setupData.manualEntryKey || setupData.secretKey);
                        setCopiedKey(true);
                        setTimeout(() => setCopiedKey(false), 2000);
                      }}
                      className="text-red-600 hover:text-red-700 flex items-center gap-1 font-bold flex-shrink-0"
                    >
                      {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey ? t('adminPortal.twoFactor.copied') : t('adminPortal.twoFactor.copyKey')}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700">
                  {t('adminPortal.twoFactor.step2')}
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    dir="ltr"
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, ''))}
                    placeholder={t('adminPortal.twoFactor.codePlaceholder')}
                    className="w-full ps-9 pe-3 py-2.5 rounded-xl border border-slate-300 text-center text-base font-mono tracking-widest text-slate-900 outline-none focus:ring-2 focus:ring-red-500 font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSetupModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={setupSubmitting || setupCode.trim().length !== 6}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
                >
                  {setupSubmitting ? t('common.loading') : t('adminPortal.twoFactor.verifyAndEnable')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DISABLE 2FA */}
      {showDisableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                <span>{t('adminPortal.twoFactor.disableModalTitle')}</span>
              </h3>
              <button
                onClick={() => setShowDisableModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmDisable} className="space-y-4">
              <p className="text-xs text-slate-600">
                {t('adminPortal.twoFactor.disablePrompt')}
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('auth.password')}
                </label>
                <input
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDisableModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={disableSubmitting || !disablePassword}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
                >
                  {disableSubmitting ? t('common.loading') : t('adminPortal.twoFactor.confirmDisable')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT CATEGORY */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-sm text-slate-900">
                  {editingCategory ? t('categoriesAdmin.editCategory') : t('categoriesAdmin.addCategory')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {editingCategory ? `ID: #${editingCategory.id}` : (isRTL ? 'إضافة فئة جديدة للكتالوج' : 'Add a new catalog category')}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {t('categoriesAdmin.nameAr')} *
                </label>
                <input
                  type="text"
                  required
                  value={categoryForm.nameAr}
                  onChange={(e) => setCategoryForm({ ...categoryForm, nameAr: e.target.value })}
                  placeholder="مثال: إلكترونيات"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {t('categoriesAdmin.nameEn')} *
                </label>
                <input
                  type="text"
                  required
                  value={categoryForm.nameEn}
                  onChange={(e) => setCategoryForm({ ...categoryForm, nameEn: e.target.value })}
                  placeholder="e.g. Electronics"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {t('categoriesAdmin.displayOrder')}
                </label>
                <input
                  type="number"
                  min="0"
                  value={categoryForm.displayOrder}
                  onChange={(e) => setCategoryForm({ ...categoryForm, displayOrder: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="catIsActive"
                  checked={categoryForm.isActive}
                  onChange={(e) => setCategoryForm({ ...categoryForm, isActive: e.target.checked })}
                  className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500"
                />
                <label htmlFor="catIsActive" className="text-xs font-bold text-slate-700 select-none">
                  {t('categoriesAdmin.active')}
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
                >
                  {t('categoriesAdmin.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={categorySubmitting}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 transition-colors"
                >
                  {categorySubmitting ? t('common.loading') : t('categoriesAdmin.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1: UPDATE USER STATUS (BAN / ACTIVATE) */}
      {showStatusModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                  selectedUser.isActive ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'
                }`}
              >
                {selectedUser.isActive ? (
                  <UserX className="w-5 h-5" />
                ) : (
                  <UserCheck className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="font-black text-sm text-slate-900">
                  {selectedUser.isActive
                    ? t('admin.confirmDeactivation')
                    : t('admin.confirmReactivation')}
                </h3>
                <span className="text-[11px] text-slate-500 font-semibold">
                  {selectedUser.name} ({selectedUser.email})
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {selectedUser.isActive
                ? (isRTL
                  ? 'سيؤدي تعطيل الحساب إلى منع المستخدم من تسجيل الدخول أو نشر منتجات جديدة أو إجراء عمليات شراء.'
                  : 'Banning this account will prevent the user from logging in or conducting transactions.')
                : (isRTL
                  ? 'سيتم استعادة صلاحيات الحساب والسماح له بالدخول والعمل على المنصة بشكل طبيعي.'
                  : 'Reactivating this account will restore full user privileges on the platform.')}
            </p>

            <form onSubmit={handleUpdateUserStatus} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('admin.reasonLabel')}
                </label>
                <textarea
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder={t('admin.reasonPlaceholder')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={statusLoading}
                  className={`px-5 py-2 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 ${
                    selectedUser.isActive
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {statusLoading
                    ? t('common.loading')
                    : selectedUser.isActive
                    ? t('admin.banUser')
                    : t('admin.unbanUser')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: PROCESS PAYOUT REQUEST */}
      {showProcessModal && selectedPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" role="dialog" aria-modal="true">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center flex-shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-sm text-slate-900">
                  {t('admin.processVendorPayout')}
                </h3>
                <span className="text-[11px] text-slate-500 font-semibold">
                  {selectedPayout.sellerName} • {formatCurrency(selectedPayout.amount)}
                </span>
              </div>
            </div>

            {/* Payout Details Summary */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('admin.lblMethod')}</span>
                <span className="font-bold text-slate-900">{getPayoutMethodLabel(selectedPayout.method, t)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('admin.lblAccount')}</span>
                <span className="font-mono font-bold text-slate-900">{selectedPayout.destinationAccount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('admin.lblNetAmount')}</span>
                <span className="font-black text-emerald-700">{formatCurrency(selectedPayout.amount)}</span>
              </div>
            </div>

            <form onSubmit={handleProcessPayout} className="space-y-4">
              {/* Decision Toggle */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('admin.lblDecision')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setProcessStatus('Completed')}
                    className={`py-2 px-3 rounded-xl border text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                      processStatus === 'Completed'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>{t('admin.approveAndClear')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProcessStatus('Rejected')}
                    className={`py-2 px-3 rounded-xl border text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                      processStatus === 'Rejected'
                        ? 'bg-red-600 text-white border-red-600 shadow-md'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{t('admin.rejectRequest')}</span>
                  </button>
                </div>
              </div>

              {/* Admin Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('admin.lblNotes')}
                </label>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={
                    processStatus === 'Completed'
                      ? t('admin.placeholderRef')
                      : t('admin.placeholderReject')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowProcessModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={processLoading}
                  className={`px-5 py-2 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 ${
                    processStatus === 'Completed'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {processLoading ? t('common.loading') : t('admin.submitDecision')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: MANAGE SHIPMENT & COD SETTLEMENT */}
      {showShipmentModal && selectedShipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4 text-start" role="dialog" aria-modal="true">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">
                    {t('codSettlement.modalTitle')}
                  </h3>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    {t('codSettlement.shipmentLabel', { id: selectedShipment.id, orderId: selectedShipment.orderId })}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShipmentModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label={t('common.cancel')}
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Shipment Financial Summary */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('codSettlement.expectedCod')}</span>
                <span className="font-black text-emerald-700">{formatCurrency(selectedShipment.codAmount || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('codSettlement.deliveryCost')}</span>
                <span className="font-bold text-slate-800">{formatCurrency(selectedShipment.deliveryCost || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('codSettlement.currentStatus')}</span>
                <span className="font-bold text-slate-900">{selectedShipment.status}</span>
              </div>
            </div>

            {stepUpError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {stepUpError}
              </div>
            )}

            <form onSubmit={handleSubmitShipmentModal} className="space-y-4">
              {/* Status Update Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('codSettlement.updateStatusLabel')}
                  </label>
                  <select
                    value={newShipmentStatus}
                    onChange={(e) => setNewShipmentStatus(e.target.value)}
                    disabled={selectedShipment.status === 'Delivered'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white disabled:bg-slate-100"
                  >
                    <option value="Created">Created</option>
                    <option value="HandedToCarrier">HandedToCarrier</option>
                    <option value="InTransit">InTransit</option>
                    <option value="ReadyForPickup">ReadyForPickup</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Returned">Returned</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('codSettlement.trackingLabel')}
                  </label>
                  <input
                    type="text"
                    value={shipmentTrackingNumber}
                    onChange={(e) => setShipmentTrackingNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 font-mono"
                  />
                </div>
              </div>

              {newShipmentStatus === 'Returned' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('codSettlement.returnReasonLabel')}
                  </label>
                  <select
                    value={shipmentReturnReason || 'RefusedByBuyer'}
                    onChange={(e) => setShipmentReturnReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white"
                  >
                    <option value="RefusedByBuyer">RefusedByBuyer</option>
                    <option value="UnreachableBuyer">UnreachableBuyer</option>
                    <option value="DamagedInTransit">DamagedInTransit</option>
                    <option value="WrongAddress">WrongAddress</option>
                  </select>
                </div>
              )}

              {/* COD Remittance Settlement Section */}
              {Number(selectedShipment.codAmount) > 0 && !selectedShipment.isCodSettled && (newShipmentStatus === 'Delivered' || selectedShipment.status === 'Delivered') && (
                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shipmentSettleCod}
                      onChange={(e) => setShipmentSettleCod(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-700 rounded"
                    />
                    <div>
                      <div className="text-xs font-black text-emerald-900">
                        {t('codSettlement.settleToggle')}
                      </div>
                      <p className="text-[11px] text-emerald-800/80 mt-0.5">
                        {t('codSettlement.settleHint')}
                      </p>
                    </div>
                  </label>

                  {shipmentSettleCod && (
                    <div className="space-y-3 pt-2 border-t border-emerald-200/70">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            {t('codSettlement.receivedAmountLabel')}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={shipmentReceivedAmount}
                            onChange={(e) => setShipmentReceivedAmount(e.target.value)}
                            placeholder={t('codSettlement.receivedAmountPlaceholder')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            {t('codSettlement.referenceLabel')}
                          </label>
                          <input
                            type="text"
                            minLength={5}
                            required
                            value={shipmentSettlementRef}
                            onChange={(e) => setShipmentSettlementRef(e.target.value)}
                            placeholder={t('codSettlement.referencePlaceholder')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 font-mono bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {t('codSettlement.notesLabel')}
                        </label>
                        <input
                          type="text"
                          value={shipmentAdminNotes}
                          onChange={(e) => setShipmentAdminNotes(e.target.value)}
                          placeholder={t('codSettlement.notesPlaceholder')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white"
                        />
                      </div>

                      {/* Step-Up Verification Inputs */}
                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                          <Shield className="w-3.5 h-3.5 text-emerald-700" />
                          <span>{t('codSettlement.stepUpTitle')}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              {t('codSettlement.passwordLabel')}
                            </label>
                            <input
                              type="password"
                              required
                              autoComplete="current-password"
                              value={stepUpPassword}
                              onChange={(e) => setStepUpPassword(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              {t('codSettlement.totpLabel')}
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              value={stepUpTotp}
                              onChange={(e) => setStepUpTotp(e.target.value)}
                              placeholder={t('codSettlement.totpPlaceholder')}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowShipmentModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={shipmentActionLoading}
                  className="px-5 py-2 bg-[#113932] hover:bg-[#0C2924] text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
                >
                  {shipmentActionLoading
                    ? t('common.loading')
                    : shipmentSettleCod
                    ? t('codSettlement.submitSettleBtn')
                    : t('codSettlement.submitBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
