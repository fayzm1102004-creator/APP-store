# دليل تجهيز ورفع تطبيق Egy-Shop على Google Play

> **معرّف الحزمة (Package Name):** `com.egyptianmarketplace.app`  
> **اسم التطبيق:** `Egy-Shop`  
> **الإصدار الحالي:** `1.0.0` (`versionCode: 1`)  
> **صيغة ملف المتجر:** Android App Bundle (`.aab`)

---

## 1. قائمة المتطلبات قبل البناء والرفع (Pre-Submission Checklist)

- [ ] **حساب مطوّر Google Play Developer:** التسجيل بـ \$25 لمرة واحدة وإتمام توثيق الهوية.
- [ ] **تشغيل السيرفر الحي (Backend HTTPS):** التأكد من أن `GET /api/health` يرد `200 OK` على رابط HTTPS العام.
- [ ] **تجهيز حساب تجريبي لمراجع جوجل (Demo Account):**
  - حساب مشتري جاهز ومُفعّل (لا يتوقف عند SMS OTP)، مع بيانات الدخول لإدخالها في **Play Console &rarr; App Content &rarr; App Access**.
- [ ] **صفحتا الخصوصية وحذف الحساب على Railway (مضافتان في `backend/Marketplace.API/wwwroot`):**
  - بعد رفع آخر تحديث للباك إند على Railway، افتح وتأكد من استجابة `200 OK`:
    - رابط سياسة الخصوصية: `https://app-store-production-9fa6c1b1.up.railway.app/privacy`
    - رابط طلب حذف الحساب: `https://app-store-production-9fa6c1b1.up.railway.app/delete-account`
- [ ] **تجهيز Google Maps Android API Key:**
  - تفعيل **Maps SDK for Android** في Google Cloud Console وتقييد المفتاح بـ Package Name (`com.egyptianmarketplace.app`) وبصمة SHA-1.
- [ ] **ضبط مفتاح Google Maps في EAS لبيئة الإنتاج (باقي الروابط مضبوطة بالفعل في `eas.json`):**
  ```powershell
  cd D:\Backend\marketplace\mobile
  eas env:create --environment production --name GOOGLE_MAPS_API_KEY_ANDROID --value "<YOUR_ANDROID_MAPS_KEY>" --visibility sensitive
  ```
- [ ] **بناء ملف الإنتاج `.aab` عبر EAS Build (عند جاهزية السيرفر والمفاتيح):**
  ```powershell
  cd D:\Backend\marketplace\mobile
  eas build --profile production --platform android
  ```
- [ ] **الحصول على SHA-1 من Google Play App Signing بعد أول رفع:**
  - من **Play Console &rarr; Release &rarr; Setup &rarr; App Integrity &rarr; App Signing** انسخ بصمة **App signing key certificate SHA-1** وأضفها إلى قيود مفتاح Google Maps (وإلى Google OAuth Android Client ID عند تفعيل تسجيل الدخول بجوجل).

---

## 2. نصوص صفحة المتجر (Store Listing Copy)

### العربية (اللغة الأساسية — `ar`)
- **اسم التطبيق (≤ 30 حرفاً):**
  `Egy-Shop — سوق مصر`
- **الوصف القصير (≤ 80 حرفاً):**
  `تسوق من تجار مصر الموثوقين مع الدفع عند الاستلام وتتبع الشحنات لحظياً.`
- **الوصف الكامل:**
  ```text
  تطبيق Egy-Shop (سوق مصر) هو منصتك الموثوقة للتسوق الإلكتروني متعدد التجار في مصر، مصمم لتجربة شراء سهلة وآمنة مع دعم كامل للدفع عند الاستلام (COD) ومعاينة الطرد.

  أهم المميزات:
  • تصفح آلاف المنتجات من تجار محليين في مختلف الفئات بأسعار تنافسية.
  • الدفع عند الاستلام (COD) في جميع محافظات مصر مع حساب تكلفة الشحن بدقة حسب موقعك.
  • تحديد عنوان التوصيل بسهولة عبر الخريطة وإدارة دفتر العناوين.
  • تتبع حالة الطلب والشحنة خطوة بخطوة حتى باب المنزل.
  • طلب استرجاع سهل خلال 14 يوماً وفقاً لقانون حماية المستهلك.
  • لوحة تحكم متكاملة للتجار لإدارة المنتجات والطلبات والشحنات من الهاتف.
  • حماية عالية للحساب مع القفل البيومتري (البصمة) وتشفير كامل للبيانات وفق قانون حماية البيانات المصري 151/2020.
  ```

### English (`en-US`)
- **App Name (≤ 30 chars):**
  `Egy-Shop — Egypt Marketplace`
- **Short Description (≤ 80 chars):**
  `Shop trusted Egyptian sellers with Cash on Delivery & live shipment tracking.`
- **Full Description:**
  ```text
  Egy-Shop is a trusted multi-vendor e-commerce marketplace built for Egypt, offering a seamless shopping experience with Cash on Delivery (COD) and transparent shipment tracking.

  Key Features:
  • Browse products from verified local Egyptian sellers across multiple categories.
  • Pay Cash on Delivery (COD) across Egyptian governorates with transparent shipping fee calculation.
  • Pinpoint your delivery address accurately on the map and manage saved addresses.
  • Track orders and courier shipments step by step from confirmation to delivery.
  • Hassle-free 14-day return requests in line with consumer protection standards.
  • Dedicated seller tools to manage products, inventory, and order dispatch directly from mobile.
  • Strong account protection with optional biometric app lock, HTTPS encryption, and full data privacy controls (data export & permanent account deletion).
  ```

---

## 3. الأصول الجرافيكية المطلوبة في Play Console

| الأصل | المقاس المطلوب | الحالة |
|---|---|---|
| أيقونة التطبيق عالية الدقة (App Icon) | `512 × 512` PNG (32-bit) | جاهزة: [play-store-icon-512x512.png](./assets/play-store-icon-512x512.png) |
| صورة الغلاف (Feature Graphic) | `1024 × 500` PNG | جاهزة: [feature-graphic-1024x500.png](./assets/feature-graphic-1024x500.png) |
| لقطات شاشة الهاتف (Phone Screenshots) | على الأقل 2–8 صور (نسبة 16:9 أو 9:16، ضلع بين 320 و 3840 بكسل) | تُلتقط من الهاتف أو المحاكي على شاشات: الكتالوج، تفاصيل المنتج، السلة، تحديد العنوان، تتبع الطلب، حسابي |

---

## 4. إجابات استبيان Data Safety في Google Play Console

> مبنية على الفحص الفعلي لكود الموبايل ومصفوفة البيانات في `docs/privacy/personal-data-inventory-and-retention.md`.

### الأسئلة العامة
- **Does your app collect or share any of the required user data types?** &rarr; **Yes**
- **Is all of the user data collected by your app encrypted in transit?** &rarr; **Yes** (HTTPS/TLS فقط، و`usesCleartextTraffic="false"` في الإنتاج).
- **Do you provide a way for users to request that their data is deleted?** &rarr; **Yes**
  - **Privacy Policy URL:** `https://app-store-production-9fa6c1b1.up.railway.app/privacy`
  - **Delete account URL:** `https://app-store-production-9fa6c1b1.up.railway.app/delete-account`

### أنواع البيانات المجمّعة (Data Types Collected)
| الفئة في Play Console | النوع | Collected | Shared | Required / Optional | الغرض (Purpose) |
|---|---|:---:|:---:|---|---|
| **Personal info** | Name | Yes | Yes (مع شركة الشحن والتاجر فقط لتنفيذ الطلب) | Required for account/orders | App functionality, Account management |
| **Personal info** | Email address | Yes | No | Required (or Phone) | App functionality, Account management, Security/Fraud prevention |
| **Personal info** | Phone number | Yes | Yes (مع شركة الشحن لتوصيل الطلب) | Optional / Required for orders | App functionality, Account management |
| **Personal info** | Address | Yes | Yes (مع شركة الشحن والتاجر لتوصيل الطلب) | Required for orders | App functionality |
| **Location** | Approximate & Precise location | Yes | No | Optional (فقط عند استخدام الخريطة لتحديد العنوان) | App functionality (Delivery address & shipping calculation) |
| **Photos and videos** | Photos | Yes | No | Optional (لرفع صور المنتجات للتاجر أو صور المرتجع) | App functionality |
| **App activity** | In-app search history / Other user-generated content (Reviews) | Yes (Reviews / Orders) | No | Optional | App functionality |
| **Device or other IDs** | Device or other IDs (Push token / Session device ID) | Yes | No | Required for push alerts/security | App functionality, Fraud prevention & security |

- **Ads Declaration:** لا يحتوي التطبيق على إعلانات (`No, my app does not contain ads`).
- **Financial / Payments:** الدفع نقداً عند الاستلام (COD) لسلع مادية (خارج نطاق Google Play Billing). ميزات المحفظة وصرف أرباح التجار معطّلة افتراضياً (`false`).

---

## 5. تبرير الصلاحيات في AndroidManifest (Production)

| الصلاحية | السبب |
|---|---|
| `INTERNET` | الاتصال المشفّر (HTTPS) بواجهة البرمجة API وتحميل صور المنتجات. |
| `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` | تحديد موقع عنوان التوصيل على الخريطة وحساب تكلفة الشحن أثناء الاستخدام فقط (الموقع بالخلفية محظور صراحةً عبر `tools:node="remove"`). |
| `CAMERA` | التقاط صور المنتجات (للتجار) أو صور حالة المنتج في طلبات الاسترجاع. |
| `USE_BIOMETRIC` / `USE_FINGERPRINT` | قفل التطبيق المحلي الاختياري بالبصمة (`UnlockScreen`). |

> **صلاحيات محظورة تلقائياً في بناء الإنتاج عبر `withMobileSecurity.js`:**  
> `SYSTEM_ALERT_WINDOW`, `ACCESS_BACKGROUND_LOCATION`, `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `RECORD_AUDIO`.

---

## 6. متطلب الاختبار المغلق (للحسابات الشخصية الجديدة)

إذا كان حساب Google Play Developer **شخصياً (Personal)** تم إنشاؤه بعد نوفمبر 2023:
1. ارفع ملف `.aab` أولاً على مسار **Internal Testing** وتأكد من تثبيته وتجربته بنفسك.
2. أنشئ إصداراً على مسار **Closed Testing** وأضف قائمة من **12 مختبِراً (Testers) على الأقل** (عبر إيميلات Gmail أو Google Group).
3. يجب أن يظل 12 مختبِراً على الأقل مشتركين (Opted-in) لمدة **14 يوماً متواصلة**.
4. بعد انتهاء الـ 14 يوماً، يفتح زر **Apply for Production Access** لتقديم التطبيق للنشر العام.
*(حسابات الشركات Organization معفاة من شرط الـ 14 يوماً و12 مختبِراً).*
