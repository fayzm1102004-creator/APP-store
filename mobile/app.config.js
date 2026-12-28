const isEasProductionBuild = process.env.EAS_BUILD_PROFILE === 'production';

const isProduction =
  process.env.NODE_ENV === 'production' ||
  process.env.APP_ENV === 'production' ||
  isEasProductionBuild;

const allowCleartext =
  process.env.ALLOW_CLEARTEXT === '1' ||
  process.env.EXPO_PUBLIC_ALLOW_CLEARTEXT === '1';

const MAPS_KEY_PLACEHOLDER = 'YOUR_ANDROID_GOOGLE_MAPS_API_KEY';
const googleMapsApiKeyAndroid =
  (process.env.GOOGLE_MAPS_API_KEY_ANDROID || '').trim() || MAPS_KEY_PLACEHOLDER;

const DEFAULT_PUBLIC_HOST = 'https://app-store-production-9fa6c1b1.up.railway.app';

const privacyPolicyUrl =
  (process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL || '').trim() ||
  `${DEFAULT_PUBLIC_HOST}/privacy`;
const termsUrl =
  (process.env.EXPO_PUBLIC_TERMS_URL || '').trim() ||
  `${DEFAULT_PUBLIC_HOST}/privacy`;
const accountDeletionUrl =
  (process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL || '').trim() ||
  `${DEFAULT_PUBLIC_HOST}/delete-account`;
const supportEmail =
  (process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '').trim() || 'fayzm1102004@gmail.com';
const supportPhone =
  (process.env.EXPO_PUBLIC_SUPPORT_PHONE || '').trim() || '+201029698766';

// ─── Production Build Guard (Security MOB-013 & Play Store Readiness) ──
if (isProduction) {
  if (allowCleartext) {
    throw new Error(
      '[SECURITY VIOLATION] ALLOW_CLEARTEXT=1 cannot be enabled in a production build (MOB-013).'
    );
  }
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (apiUrl && !apiUrl.startsWith('https://')) {
    throw new Error(
      `[SECURITY VIOLATION] Insecure production API URL '${apiUrl}'. Production builds must use HTTPS exclusively (MOB-013).`
    );
  }
}

if (isEasProductionBuild) {
  if (!googleMapsApiKeyAndroid || googleMapsApiKeyAndroid === MAPS_KEY_PLACEHOLDER) {
    throw new Error(
      '[PLAY STORE READINESS] GOOGLE_MAPS_API_KEY_ANDROID must be configured in EAS environment variables before building a production release.'
    );
  }
  if (!privacyPolicyUrl.startsWith('https://')) {
    throw new Error(
      `[PLAY STORE READINESS] EXPO_PUBLIC_PRIVACY_POLICY_URL must use HTTPS in production (got '${privacyPolicyUrl}').`
    );
  }
  if (!accountDeletionUrl.startsWith('https://')) {
    throw new Error(
      `[PLAY STORE READINESS] EXPO_PUBLIC_ACCOUNT_DELETION_URL must use HTTPS in production (got '${accountDeletionUrl}').`
    );
  }
}

const FACE_ID_PERMISSION_TEXT =
  'السماح بالدخول السريع والآمن بالبصمة / Allow Face ID for quick and secure biometric login';

const PHOTOS_PERMISSION_TEXT =
  'يحتاج التطبيق للوصول إلى الصور لرفع صور المنتجات وصور طلبات الاسترجاع / Allow access to your photos to upload product images and return defect photos.';

const CAMERA_PERMISSION_TEXT =
  'يحتاج التطبيق للوصول إلى الكاميرا لالتقاط صور المنتجات وصور طلبات الاسترجاع / Allow access to your camera to take product and return defect photos.';

const LOCATION_PERMISSION_TEXT =
  'يحتاج التطبيق للوصول إلى موقعك لتحديد عنوان التوصيل بدقة وحساب تكلفة الشحن / Allow location access to pinpoint your delivery address and calculate shipping fees accurately.';

module.exports = {
  expo: {
    name: 'Egy-Shop',
    slug: 'MarketplaceMobile',
    version: '1.0.0',
    scheme: 'marketplacemobile',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#123830',
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: {
      url: 'https://u.expo.dev/29c03258-b731-4ab9-870f-ea3571f77f3f',
      fallbackToCacheTimeout: 0,
    },
    ios: {
      bundleIdentifier: 'com.egyptianmarketplace.app',
      supportsTablet: true,
      infoPlist: {
        NSFaceIDUsageDescription: FACE_ID_PERMISSION_TEXT,
        NSPhotoLibraryUsageDescription: PHOTOS_PERMISSION_TEXT,
        NSCameraUsageDescription: CAMERA_PERMISSION_TEXT,
        NSLocationWhenInUseUsageDescription: LOCATION_PERMISSION_TEXT,
      },
    },
    android: {
      package: 'com.egyptianmarketplace.app',
      versionCode: 1,
      permissions: [
        'android.permission.INTERNET',
        'android.permission.CAMERA',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
      ],
      config: {
        googleMaps: {
          apiKey: googleMapsApiKeyAndroid,
        },
      },
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_MEDIA_AUDIO',
        'android.permission.ACCESS_BACKGROUND_LOCATION',
        ...(isProduction ? ['android.permission.SYSTEM_ALERT_WINDOW'] : []),
      ],
      adaptiveIcon: {
        backgroundColor: '#123830',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      './plugins/withMobileSecurity',
      'expo-image',
      'expo-web-browser',
      'expo-font',
      'expo-status-bar',
      [
        'expo-local-authentication',
        {
          faceIDPermission: FACE_ID_PERMISSION_TEXT,
        },
      ],
      [
        'expo-secure-store',
        {
          faceIDPermission: FACE_ID_PERMISSION_TEXT,
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission: PHOTOS_PERMISSION_TEXT,
          cameraPermission: CAMERA_PERMISSION_TEXT,
          microphonePermission: false,
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission: LOCATION_PERMISSION_TEXT,
        },
      ],
    ],
    extra: {
      supportsRTL: true,
      privacyPolicyUrl,
      termsUrl,
      accountDeletionUrl,
      supportEmail,
      supportPhone,
      eas: {
        projectId: '29c03258-b731-4ab9-870f-ea3571f77f3f',
      },
    },
  },
};
