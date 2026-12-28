import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';

const DEFAULT_PRIVACY_POLICY_URL = 'https://app-store-production-9fa6c1b1.up.railway.app/privacy';
const DEFAULT_TERMS_URL = 'https://app-store-production-9fa6c1b1.up.railway.app/privacy';
const DEFAULT_ACCOUNT_DELETION_URL = 'https://app-store-production-9fa6c1b1.up.railway.app/delete-account';
const DEFAULT_SUPPORT_EMAIL = 'fayzm1102004@gmail.com';
const DEFAULT_SUPPORT_PHONE = '+201029698766';

const getExpoExtra = () => Constants?.expoConfig?.extra || {};

const normalizeHttpsUrl = (value, fallback) => {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.startsWith('https://') ? trimmed : fallback;
};

export const getPrivacyPolicyUrl = () =>
  normalizeHttpsUrl(
    getExpoExtra().privacyPolicyUrl || process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL,
    DEFAULT_PRIVACY_POLICY_URL
  );

export const getTermsUrl = () =>
  normalizeHttpsUrl(
    getExpoExtra().termsUrl || process.env.EXPO_PUBLIC_TERMS_URL,
    DEFAULT_TERMS_URL
  );

export const getAccountDeletionUrl = () =>
  normalizeHttpsUrl(
    getExpoExtra().accountDeletionUrl || process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL,
    DEFAULT_ACCOUNT_DELETION_URL
  );

export const getSupportEmail = () => {
  const configured = getExpoExtra().supportEmail || process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
  return typeof configured === 'string' && configured.trim()
    ? configured.trim()
    : DEFAULT_SUPPORT_EMAIL;
};

export const getSupportPhone = () => {
  const configured = getExpoExtra().supportPhone || process.env.EXPO_PUBLIC_SUPPORT_PHONE;
  return typeof configured === 'string' && configured.trim()
    ? configured.trim()
    : DEFAULT_SUPPORT_PHONE;
};

export const openPolicyUrl = async (url) => {
  const safeUrl = normalizeHttpsUrl(url, DEFAULT_PRIVACY_POLICY_URL);
  return WebBrowser.openBrowserAsync(safeUrl);
};
