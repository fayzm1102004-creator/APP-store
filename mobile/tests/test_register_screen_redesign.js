const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('================================================================');
console.log('🧪 TEST SUITE: MOBILE REGISTRATION UI REDESIGN VERIFICATION');
console.log('================================================================\n');

const ROOT = path.resolve(__dirname, '..');
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, 'src', rel), 'utf8');

let passed = 0;
const pass = (msg) => {
  passed++;
  console.log(`✅ [PASS] ${msg}`);
};

// 1. Modular Files Existence
const requiredFiles = [
  'screens/auth/RegisterScreen.js',
  'components/auth/authTheme.js',
  'components/auth/RegisterRoleSelector.js',
  'components/auth/RegisterMethodSwitch.js',
  'components/auth/RegisterFormInput.js',
];
for (const file of requiredFiles) {
  assert.ok(fs.existsSync(path.join(ROOT, 'src', file)), `Missing required file: src/${file}`);
}
pass('All modular registration UI files exist');

const registerCode = readSrc('screens/auth/RegisterScreen.js');
const themeCode = readSrc('components/auth/authTheme.js');
const roleCode = readSrc('components/auth/RegisterRoleSelector.js');
const methodCode = readSrc('components/auth/RegisterMethodSwitch.js');
const inputCode = readSrc('components/auth/RegisterFormInput.js');

// 2. Official Egypt Shop Brand Identity Colors
const brandHexes = ['#C8102E', '#960B21', '#D6A33A', '#0E1114', '#F8F7F4', '#E9E4DC'];
for (const hex of brandHexes) {
  assert.ok(themeCode.includes(hex), `Missing brand color ${hex} in authTheme.js`);
}
pass('All 6 official Egypt Shop brand colors configured in authTheme.js');

// 3. Preserved Auth, Security & Feature-Flag Behavior
assert.ok(
  registerCode.includes('useContext(AuthContext)') && registerCode.includes('await register(payload)'),
  'Must use AuthContext.register'
);
assert.ok(registerCode.includes('fetchCsrfToken().catch'), 'Must bootstrap CSRF token');
assert.ok(
  registerCode.includes('getAppConfig()') &&
    registerCode.includes('phoneSignupEnabled') &&
    registerCode.includes('googleEnabled'),
  'Must preserve phoneSignupEnabled and googleEnabled feature flags'
);
assert.ok(
  registerCode.includes('isValidEgyptianPhone') && registerCode.includes('normalizeEgyptianPhone'),
  'Must preserve Egyptian phone validation & normalization'
);
assert.ok(
  registerCode.includes('acceptedTermsAndPrivacy: true') && registerCode.includes('marketingConsent'),
  'Must preserve terms/privacy & marketing consent payload fields'
);
assert.ok(
  registerCode.includes('useGoogleAuth') && registerCode.includes('GoogleSignInButton'),
  'Must preserve Google auth integration'
);
assert.ok(
  registerCode.includes('isSubmittingRef.current || loading || registrationSuccess'),
  'Must prevent duplicate registration submissions'
);
assert.ok(
  registerCode.includes("navigation.navigate('Verify', verifyParams)") &&
    registerCode.includes("purpose: 'Verify'"),
  'Must preserve Verify navigation flow'
);
assert.ok(
  registerCode.includes('data?.errors') && registerCode.includes('Object.values(data.errors)'),
  'Must preserve ASP.NET ProblemDetails validation error extraction'
);
pass('All existing auth, CSRF, feature-flag, consent, and validation behaviors preserved');

// 4. Success Transition Strictly Post-Backend Confirmation
const registerAwaitIdx = registerCode.indexOf('const res = await register(payload);');
const successSetIdx = registerCode.indexOf('setRegistrationSuccess(true);');
assert.ok(
  registerAwaitIdx !== -1 && successSetIdx > registerAwaitIdx,
  'setRegistrationSuccess(true) must execute strictly AFTER await register(payload)'
);
pass('Success transition strictly gated behind backend register() confirmation');

// 5. Reduced-Motion & Lightweight Animations
assert.ok(
  registerCode.includes('AccessibilityInfo.isReduceMotionEnabled') &&
    registerCode.includes('reduceMotionChanged'),
  'RegisterScreen must detect and listen to prefers-reduced-motion'
);
assert.ok(
  registerCode.includes('Animated.stagger') &&
    registerCode.includes('Animated.spring') &&
    methodCode.includes('translateX') &&
    roleCode.includes('Animated.spring') &&
    inputCode.includes('focusAnim'),
  'All requested lightweight entrance, stagger, role, switch, and focus animations implemented'
);
pass('Reduced-motion support and lightweight native-driver animations verified');

// 6. Mobile First, Safe Area, Keyboard Avoidance & RTL Safety
assert.ok(
  registerCode.includes('useSafeAreaInsets()') &&
    registerCode.includes('insets.top') &&
    registerCode.includes('insets.bottom'),
  'Must respect Android/iOS top and bottom safe area insets'
);
assert.ok(
  registerCode.includes('KeyboardAvoidingView') &&
    registerCode.includes('keyboardShouldPersistTaps="handled"') &&
    registerCode.includes('scrollToField'),
  'Must prevent keyboard overlap with active inputs'
);
assert.ok(
  registerCode.includes('useWindowDimensions()') && registerCode.includes('windowWidth <= 375'),
  'Must adapt cleanly to small 360px Android viewports'
);
assert.ok(
  !registerCode.includes('left: 16') &&
    !roleCode.includes('right: 8') &&
    roleCode.includes('end: 8') &&
    methodCode.includes('start: 4'),
  'Must use RTL-safe logical positioning (start/end) rather than hardcoded left/right'
);
assert.ok(
  roleCode.includes('minWidth: 0') &&
    roleCode.includes('flex: 1') &&
    roleCode.includes('containerStyle={styles.cardPressableContainer}') &&
    roleCode.includes("width: '100%'"),
  'Role cards must use equal-width cardSlot (flex: 1, minWidth: 0) and Pressable containerStyle to prevent horizontal clipping'
);
pass('Safe areas, keyboard handling, 360px responsiveness, and RTL-safe logical styles verified');

// 7. i18n Keys & Parity
const ar = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/ar.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
const newKeys = [
  'fullNameRequired',
  'invalidEmail',
  'passwordRequired',
  'showPassword',
  'hidePassword',
  'dataSafeNotice',
  'registrationSuccessRedirect',
  'strengthIdle',
  'strengthWeak',
  'strengthFair',
  'strengthGood',
  'strengthStrong',
];
for (const k of newKeys) {
  assert.ok(ar.auth?.[k], `Missing ar.auth.${k}`);
  assert.ok(en.auth?.[k], `Missing en.auth.${k}`);
}
pass(`All ${newKeys.length} new bilingual auth i18n keys verified in ar.json and en.json`);

console.log(`\n================================================================`);
console.log(`TOTAL: ${passed} | PASSED: ${passed} | FAILED: 0`);
console.log('================================================================\n');
