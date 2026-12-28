'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('================================================================');
console.log('🧪 TEST SUITE: GOOGLE PLAY STORE READINESS VERIFICATION');
console.log('================================================================\n');

const MOBILE_ROOT = path.resolve(__dirname, '..');
const PLAY_STORE_DIR = path.join(MOBILE_ROOT, 'play-store');
const APP_CONFIG_PATH = path.join(MOBILE_ROOT, 'app.config.js');

let passed = 0;
let failed = 0;

function runTest(desc, fn) {
  try {
    fn();
    console.log(`✅ [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${desc}: ${err.message}`);
    failed++;
  }
}

function loadAppConfigWithEnv(envOverrides = {}) {
  const saved = {};
  const keys = [
    'NODE_ENV',
    'APP_ENV',
    'EAS_BUILD_PROFILE',
    'ALLOW_CLEARTEXT',
    'EXPO_PUBLIC_ALLOW_CLEARTEXT',
    'EXPO_PUBLIC_API_URL',
    'GOOGLE_MAPS_API_KEY_ANDROID',
    'EXPO_PUBLIC_PRIVACY_POLICY_URL',
    'EXPO_PUBLIC_TERMS_URL',
    'EXPO_PUBLIC_ACCOUNT_DELETION_URL',
    'EXPO_PUBLIC_SUPPORT_EMAIL',
    'EXPO_PUBLIC_SUPPORT_PHONE',
  ];

  for (const k of keys) {
    saved[k] = process.env[k];
    if (Object.prototype.hasOwnProperty.call(envOverrides, k)) {
      if (envOverrides[k] === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = envOverrides[k];
      }
    } else {
      delete process.env[k];
    }
  }

  delete require.cache[require.resolve(APP_CONFIG_PATH)];
  try {
    return require(APP_CONFIG_PATH);
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = saved[k];
      }
    }
    delete require.cache[require.resolve(APP_CONFIG_PATH)];
  }
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.strictEqual(buf.subarray(0, 8).equals(pngSig), true, `${path.basename(filePath)} is not a valid PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

// 1. Core Expo Android identity & versioning
runTest('1. app.config.js defines valid Android package, version, versionCode, and icons', () => {
  const cfg = loadAppConfigWithEnv({});
  assert.strictEqual(cfg.expo.name, 'Egy-Shop');
  assert.strictEqual(cfg.expo.android.package, 'com.egyptianmarketplace.app');
  assert.match(cfg.expo.version, /^\d+\.\d+\.\d+$/);
  assert.strictEqual(Number.isInteger(cfg.expo.android.versionCode) && cfg.expo.android.versionCode >= 1, true);
  assert.strictEqual(fs.existsSync(path.join(MOBILE_ROOT, cfg.expo.icon)), true);
  assert.strictEqual(fs.existsSync(path.join(MOBILE_ROOT, cfg.expo.android.adaptiveIcon.foregroundImage)), true);
  assert.strictEqual(fs.existsSync(path.join(MOBILE_ROOT, cfg.expo.android.adaptiveIcon.backgroundImage)), true);
});

// 2. EAS production build guard fails closed when Google Maps key is missing or placeholder
runTest('2. EAS production build fails closed if GOOGLE_MAPS_API_KEY_ANDROID is missing or placeholder', () => {
  assert.throws(
    () =>
      loadAppConfigWithEnv({
        EAS_BUILD_PROFILE: 'production',
        EXPO_PUBLIC_API_URL: 'https://api.marketplace.eg/api',
      }),
    /GOOGLE_MAPS_API_KEY_ANDROID must be configured/
  );

  assert.throws(
    () =>
      loadAppConfigWithEnv({
        EAS_BUILD_PROFILE: 'production',
        EXPO_PUBLIC_API_URL: 'https://api.marketplace.eg/api',
        GOOGLE_MAPS_API_KEY_ANDROID: 'YOUR_ANDROID_GOOGLE_MAPS_API_KEY',
      }),
    /GOOGLE_MAPS_API_KEY_ANDROID must be configured/
  );
});

// 3. EAS production build rejects non-HTTPS privacy/deletion URLs and strips SYSTEM_ALERT_WINDOW
runTest('3. EAS production build enforces HTTPS policy URLs and blocks SYSTEM_ALERT_WINDOW', () => {
  assert.throws(
    () =>
      loadAppConfigWithEnv({
        EAS_BUILD_PROFILE: 'production',
        EXPO_PUBLIC_API_URL: 'https://api.marketplace.eg/api',
        GOOGLE_MAPS_API_KEY_ANDROID: 'TEST_MAPS_API_KEY_UNIT_CHECK_ONLY',
        EXPO_PUBLIC_PRIVACY_POLICY_URL: 'http://insecure.example/privacy',
      }),
    /EXPO_PUBLIC_PRIVACY_POLICY_URL must use HTTPS/
  );

  const prodCfg = loadAppConfigWithEnv({
    EAS_BUILD_PROFILE: 'production',
    EXPO_PUBLIC_API_URL: 'https://api.marketplace.eg/api',
    GOOGLE_MAPS_API_KEY_ANDROID: 'TEST_MAPS_API_KEY_UNIT_CHECK_ONLY',
    EXPO_PUBLIC_PRIVACY_POLICY_URL: 'https://marketplace.eg/privacy',
    EXPO_PUBLIC_ACCOUNT_DELETION_URL: 'https://marketplace.eg/delete-account',
  });

  assert.strictEqual(
    prodCfg.expo.android.blockedPermissions.includes('android.permission.SYSTEM_ALERT_WINDOW'),
    true,
    'SYSTEM_ALERT_WINDOW must be blocked in production'
  );
  assert.strictEqual(prodCfg.expo.extra.privacyPolicyUrl, 'https://marketplace.eg/privacy');
  assert.strictEqual(prodCfg.expo.extra.accountDeletionUrl, 'https://marketplace.eg/delete-account');
});

// 4. eas.json production profile uses app-bundle (.aab), Railway HTTPS legal URLs, and draft internal submit
runTest('4. eas.json configures production Android app-bundle (.aab), HTTPS legal URLs, and draft internal submit', () => {
  const eas = JSON.parse(fs.readFileSync(path.join(MOBILE_ROOT, 'eas.json'), 'utf8'));
  assert.strictEqual(eas.build.production.android.buildType, 'app-bundle');
  assert.strictEqual(eas.build.production.env.EXPO_PUBLIC_API_URL.startsWith('https://'), true);
  assert.strictEqual(eas.build.production.env.EXPO_PUBLIC_PRIVACY_POLICY_URL, 'https://app-store-production-9fa6c1b1.up.railway.app/privacy');
  assert.strictEqual(eas.build.production.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL, 'https://app-store-production-9fa6c1b1.up.railway.app/delete-account');
  assert.strictEqual(eas.submit.production.android.track, 'internal');
  assert.strictEqual(eas.submit.production.android.releaseStatus, 'draft');
});

// 5. .easignore excludes play-store kit from EAS upload bundle
runTest('5. .easignore excludes play-store marketing/legal folder from EAS builds', () => {
  const easignore = fs.readFileSync(path.join(MOBILE_ROOT, '.easignore'), 'utf8');
  assert.strictEqual(easignore.includes('play-store/'), true);
});

// 6. withMobileSecurity plugin blocks SYSTEM_ALERT_WINDOW in production
runTest('6. withMobileSecurity.js strips SYSTEM_ALERT_WINDOW in production builds', () => {
  const pluginSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'plugins/withMobileSecurity.js'), 'utf8');
  assert.strictEqual(pluginSrc.includes('android.permission.SYSTEM_ALERT_WINDOW'), true);
  assert.strictEqual(pluginSrc.includes('PRODUCTION_ONLY_BLOCKED_PERMISSIONS'), true);
});

// 7. In-app privacy policy & support link consistency
runTest('7. RegisterScreen, ProfileScreen, HelpCenterScreen, and OrderTrackingScreen use unified appLinks helper', () => {
  const registerSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src/screens/auth/RegisterScreen.js'), 'utf8');
  const profileSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src/screens/common/ProfileScreen.js'), 'utf8');
  const settingsSrc = fs.readFileSync(
    path.join(MOBILE_ROOT, 'src/components/profile/AccountSettingsSection.js'),
    'utf8'
  );
  const helpSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src/screens/common/HelpCenterScreen.js'), 'utf8');
  const trackingSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src/screens/buyer/OrderTrackingScreen.js'), 'utf8');

  assert.strictEqual(registerSrc.includes('getPrivacyPolicyUrl'), true);
  assert.strictEqual(registerSrc.includes('egyptianmarketplace.eg'), false, 'Stale fallback domain must be removed');
  assert.strictEqual(profileSrc.includes('onOpenPrivacyPolicy={handleOpenPrivacyPolicy}'), true);
  assert.strictEqual(settingsSrc.includes('auth.viewPrivacyPolicy'), true);
  assert.strictEqual(settingsSrc.includes('profile.exportData'), true);
  assert.strictEqual(helpSrc.includes('getSupportEmail()'), true);
  assert.strictEqual(helpSrc.includes('getSupportPhone()'), true);
  assert.strictEqual(trackingSrc.includes('getSupportPhone()'), true);
});

// 8. Play Store compliance HTML pages & submission guide exist
runTest('8. Bilingual privacy policy HTML, account deletion HTML, and submission guide exist', () => {
  const privacyHtmlPath = path.join(PLAY_STORE_DIR, 'privacy-policy.html');
  const deletionHtmlPath = path.join(PLAY_STORE_DIR, 'delete-account.html');
  const guidePath = path.join(PLAY_STORE_DIR, 'GOOGLE_PLAY_SUBMISSION_GUIDE.md');

  assert.strictEqual(fs.existsSync(privacyHtmlPath), true, 'Missing play-store/privacy-policy.html');
  assert.strictEqual(fs.existsSync(deletionHtmlPath), true, 'Missing play-store/delete-account.html');
  assert.strictEqual(fs.existsSync(guidePath), true, 'Missing play-store/GOOGLE_PLAY_SUBMISSION_GUIDE.md');

  const privacyHtml = fs.readFileSync(privacyHtmlPath, 'utf8');
  const deletionHtml = fs.readFileSync(deletionHtmlPath, 'utf8');

  assert.strictEqual(privacyHtml.includes('com.egyptianmarketplace.app'), true);
  assert.strictEqual(privacyHtml.includes('151'), true);
  assert.strictEqual(privacyHtml.includes('fayzm1102004@gmail.com'), true);
  assert.strictEqual(privacyHtml.includes('+201029698766'), true);
  assert.strictEqual(deletionHtml.includes('com.egyptianmarketplace.app'), true);
  assert.strictEqual(deletionHtml.includes('fayzm1102004@gmail.com'), true);
  assert.strictEqual(deletionHtml.includes('+201029698766'), true);
  assert.strictEqual(deletionHtml.includes('delete-account') || deletionHtml.includes('Permanently Delete Account'), true);
});

// 10. Support contact & legal URL defaults are configured cleanly
runTest('10. Support email/phone and Railway legal URL defaults are configured cleanly', () => {
  const cfg = loadAppConfigWithEnv({});
  assert.strictEqual(cfg.expo.extra.supportEmail, 'fayzm1102004@gmail.com');
  assert.strictEqual(cfg.expo.extra.supportPhone, '+201029698766');
  assert.match(cfg.expo.extra.supportPhone, /^\+201[0125]\d{8}$/);
  assert.strictEqual(cfg.expo.extra.privacyPolicyUrl, 'https://app-store-production-9fa6c1b1.up.railway.app/privacy');
  assert.strictEqual(cfg.expo.extra.accountDeletionUrl, 'https://app-store-production-9fa6c1b1.up.railway.app/delete-account');
});

// 9. Play Store graphic assets exact required dimensions
runTest('9. Play Store icon (512x512) and Feature Graphic (1024x500) exist with exact dimensions', () => {
  const icon512 = path.join(PLAY_STORE_DIR, 'assets/play-store-icon-512x512.png');
  const featureGraphic = path.join(PLAY_STORE_DIR, 'assets/feature-graphic-1024x500.png');

  assert.strictEqual(fs.existsSync(icon512), true, 'Missing play-store-icon-512x512.png');
  assert.strictEqual(fs.existsSync(featureGraphic), true, 'Missing feature-graphic-1024x500.png');

  const iconDims = readPngDimensions(icon512);
  assert.strictEqual(iconDims.width, 512, `Expected icon width 512, got ${iconDims.width}`);
  assert.strictEqual(iconDims.height, 512, `Expected icon height 512, got ${iconDims.height}`);

  const bannerDims = readPngDimensions(featureGraphic);
  assert.strictEqual(bannerDims.width, 1024, `Expected feature graphic width 1024, got ${bannerDims.width}`);
  assert.strictEqual(bannerDims.height, 500, `Expected feature graphic height 500, got ${bannerDims.height}`);
});

console.log('\n================================================================');
console.log(`TOTAL: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
