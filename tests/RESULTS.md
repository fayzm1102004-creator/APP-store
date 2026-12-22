# Automated Test Suite Execution Results

> Generated exclusively from live process execution by `scripts/run-all-tests.ps1`. No hardcoded or persisted result tables exist.

## Execution Metadata
- **Timestamp**: 2026-12-22 01:35:45 +02:00
- **Git Commit**: `c0ec170cf5030bd3a716a13bf3ad80ab9085188d`
- **Database Name**: `MarketplaceMVP_test` (PostgreSQL; connection string redacted)
- **Runtime**: Node.js v24.14.0 | .NET 10.0.201
- **Suites Summary**: **16** PASS, **4** FAIL, **0** NOT RUN (Total: 20 Suites -- 8/12 POSTGRES, 8 MOCK/STATIC)

## Test Suites Summary Table

| # | Suite Name | Provider | Status | Duration |
|:-:|:-----------|:---------|:------:|:--------:|
| 1 | Mobile Authentication Flows & Validators | MOCK | PASS | 0.19s |
| 2 | Mobile Biometric Cold Start & Password Fallback | MOCK | PASS | 0.07s |
| 3 | Mobile Biometric Lock State Machine | MOCK | PASS | 0.07s |
| 4 | Mobile Single-Flight Refresh | MOCK | PASS | 0.15s |
| 5 | Mobile Feature Gating & Safe Defaults | MOCK | PASS | 0.13s |
| 6 | Mobile i18n Locales Exact Parity & Reference Audit | STATIC | PASS | 0.38s |
| 7 | Backend Stage 5 Refresh Token Grace Window Simulation | MOCK | PASS | 0.08s |
| 8 | Backend Shipping Distance & Fee Calculation | POSTGRES (TEST_DB) | PASS | 15.3s |
| 9 | Backend Stage 3 Multiple Images, EXIF Stripping & Magic Bytes | POSTGRES (TEST_DB) | FAIL | 17.99s |
| 10 | Backend Stage 4 Product Reviews E2E | POSTGRES (TEST_DB) | PASS | 34.18s |
| 11 | Backend Admin Portal & User Management E2E | POSTGRES (TEST_DB) | FAIL | 11.73s |
| 12 | Backend Account Deletion, Auth Privacy & 37-Route IDOR/Role Suite | POSTGRES (TEST_DB) | FAIL | 19.28s |
| 13 | Backend Batch 5 PII & OTP Log Masking (D-002 / M0-02) | POSTGRES (TEST_DB) | FAIL | 71.23s |
| 14 | Backend Batch 6 Unique Order Idempotency Race (D-003) | POSTGRES (TEST_DB) | PASS | 43.55s |
| 15 | Backend Batch 7 Cancel vs Handover Row-Lock Race (D-004) | POSTGRES (TEST_DB) | PASS | 34.07s |
| 16 | Backend Batch 8 PUT /api/orders/{id}/status Admin-Only Lock (D-005) | POSTGRES (TEST_DB) | PASS | 10.31s |
| 17 | Backend Batch 9 /api/health Redaction & 180/min Rate Limit (D-009, D-016) | POSTGRES (TEST_DB) | PASS | 13.35s |
| 18 | Backend Admin Refusal & COD Blocking (D-007) | POSTGRES (TEST_DB) | PASS | 14.91s |
| 19 | Backend Unit Tests & DTO Validator Coverage | STATIC / UNIT | PASS | 25.74s |
| 20 | Backend PostgreSQL Verification Pack (11 Checks) | POSTGRES (TEST_DB) | PASS | 57.71s |

---

## Account Deletion, Auth Privacy & 37-Route Ownership/Role Checks (Current Run Output)

- **Source Suite**: `backend_account_deletion_and_idor_postgres` (POSTGRES (TEST_DB))
- **Check Totals**: **4** PASS, **3** FAIL, **35** NOT RUN (Total: 42)

| Check | Scenario / Route Verification | Provider | Status | Live Run Output |
|:-----:|:------------------------------|:---------|:------:|:----------------|
| A1 | Login with correct password returns 200; wrong password returns generic 401 | PostgreSQL (TEST_DB) | PASS | goodLogin=200, wrongPass=401 (Invalid email or password.) |
| A2 | Inactive user login returns generic 401 (identical to wrong password, never 403) | PostgreSQL (TEST_DB) | FAIL | rightPass=200 ("undefined"), wrongPass=401 |
| A3 | GET /api/users/me/export-data includes user records and ZERO password/token/code hashes | PostgreSQL (TEST_DB) | PASS | status=200, orders=1, reviews=1, sessions=2, hashViolations=0 |
| A4 | Seller deletion blocked (409); Buyer deletion (204) scrubs order PII, revokes JWT (401), blocks login (401), and anonymizes review | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| A5 | Real-money routes (Wallet, VendorPayouts, Coupons) default to OFF and return 404 | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R01 | POST /api/admin/reviews/{id:int}/hide enforces Admin role | PostgreSQL (TEST_DB) | PASS | Buyer=403, Admin=200 |
| R02 | POST /api/admin/reviews/{id:int}/unhide enforces Admin role | PostgreSQL (TEST_DB) | PASS | Seller=403, Admin=200 |
| R03 | POST /api/admin/shipments/{id:int}/settle-cod enforces Admin role + step-up Password & TOTP | PostgreSQL (TEST_DB) | FAIL | Seller=403, WrongStepUpPass=403, AdminWithTotp=403 |
| R04 | PUT /api/admin/users/{id:int}/status enforces Admin role & blocks self-deactivation | PostgreSQL (TEST_DB) | FAIL | Buyer=403, AdminSelf=403, AdminTarget=403 |
| R05 | POST /api/admin/wallet/payouts/{id:int}/process enforces Admin role | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R06 | DELETE /api/categories/{id:int} enforces Admin role | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R07 | GET /api/categories/{id:int} allows public read of active category & 404 after delete | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R08 | PUT /api/categories/{id:int} enforces Admin role | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R09 | POST /api/dev/carrier/shipments/{id:int}/settle-cod rejects invalid secret (401) & accepts valid secret in Dev | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R10 | PUT /api/dev/carrier/shipments/{id:int}/status rejects invalid secret (401) & accepts valid secret in Dev | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R11 | GET /api/files/private/{fileName} enforces PDPL party ownership (Uploader BuyerA, Counterparty SellerA, Admin only) | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R12 | PUT /api/notifications/{id:int}/read scopes lookup to n.UserId == userId (404 for other user) | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R13 | GET /api/orders/{id:int} enforces Buyer/Admin role & order.BuyerId == userId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R14 | POST /api/orders/{id:int}/cancel enforces Buyer role & order.BuyerId == buyerId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R15 | PUT /api/orders/{id:int}/status enforces Admin-only role (D-005 closed) | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R16 | DELETE /api/products/{id:int} enforces Seller role & product.SellerId == sellerId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R17 | GET /api/products/{id:int} allows public read of active product & 404 when soft-deleted | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R18 | PUT /api/products/{id:int} enforces Seller role & product.SellerId == sellerId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R19 | PATCH /api/products/{id:int}/quick-stock enforces Seller role & product.SellerId == sellerId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R20 | GET /api/products/{id:int}/review-eligibility enforces Authenticated user & scopes to caller | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R21 | GET /api/products/{productId:int}/reviews allows public read of non-hidden reviews | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R22 | POST /api/products/{productId:int}/reviews enforces Buyer role & Delivered shipment ownership | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R23 | GET /api/products/store/{sellerId:int} allows public read of active Seller & 404 for non-Seller | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R24 | PUT /api/returns/{id:int}/resolve enforces Seller role & return.SellerId == currentUserId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R25 | DELETE /api/reviews/{id:int} enforces review.BuyerId == userId \|\| isAdmin | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R26 | PUT /api/reviews/{id:int} enforces Buyer role & review.BuyerId == buyerId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R27 | POST /api/reviews/{id:int}/reply enforces Seller role & product.SellerId == sellerId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R28 | POST /api/reviews/{id:int}/report enforces Authenticated caller & one report per reporter | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R29 | GET /api/reviews/can-review/{productId:int} enforces Authenticated user & scopes to caller | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R30 | PUT /api/shipments/{id:int}/status enforces Seller role, shipment.SellerId == sellerId, and HandedToCarrier-only transition | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R31 | DELETE /api/users/me/addresses/{id:int} enforces address.UserId == userId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R32 | GET /api/users/me/addresses/{id:int} enforces address.UserId == userId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R33 | PUT /api/users/me/addresses/{id:int} enforces address.UserId == userId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R34 | POST /api/wishlist/{productId:int}/toggle enforces Buyer-only role & scopes to caller userId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R35 | PUT /api/admin/shipments/{id:int}/status enforces Admin role | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R36 | POST /api/orders/{id:int}/confirm enforces Buyer/Admin role & order.BuyerId == userId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |
| R37 | PUT /api/returns/{id:int}/confirm-received enforces Seller/Admin role & return.SellerId == actorId | POSTGRES (TEST_DB) | NOT RUN | Suite exited before check executed |

---

## Admin Refusal & Buyer COD Blocking Checks (D-007)

- **Source Suite**: `backend_admin_refusal_cod_blocking_postgres` (POSTGRES (TEST_DB))
- **Check Totals**: **4** PASS, **0** FAIL, **0** NOT RUN (Total: 4)

| Check | Scenario / Route Verification | Provider | Status | Live Run Output |
|:-----:|:------------------------------|:---------|:------:|:----------------|
| D007-1 | Seller cannot set shipment status to Returned (403 Forbidden) | PostgreSQL (TEST_DB) | PASS | SellerReturnStatus=403 (expected 403 Forbidden) |
| D007-2 | Non-refusal reasons (Unreachable, WrongAddress) do not increment refusal counter; subsequent COD order succeeds | PostgreSQL (TEST_DB) | PASS | Order3Status=201 (COD accepted after Unreachable & WrongAddress) |
| D007-3 | Three RefusedByBuyer returns block COD at POST /api/orders with neutral message | PostgreSQL (TEST_DB) | PASS | Status=400, Message="تم إيقاف خيار الدفع عند الاستلام لحسابك نظراً لتجاوز الحد الأقصى المسموح به لمرات رفض استلام الشحنات السابقة." |
| D007-4 | Refusal counter is not exposed to sellers in order/shipment API responses | PostgreSQL (TEST_DB) | PASS | LeaksCounter=false (verified completely absent from seller DTOs) |

---

## PostgreSQL Verification Pack Per-Check Results (Current Run Output)

- **Source Suite**: `backend_verification_pack_postgres` (POSTGRES (TEST_DB))
- **Check Totals**: **11** PASS, **0** FAIL, **0** NOT RUN (Total: 11)

| Check | Scenario / Route Verification | Provider | Status | Live Run Output |
|:-----:|:------------------------------|:---------|:------:|:----------------|
| 1 | 2 Parallel Orders on LAST Unit (Stock=1) | PostgreSQL (TEST_DB) | PASS | Statuses=[201,400], stock=0 |
| 2 | 10 Parallel Orders on LAST Unit (Stock=1) | PostgreSQL (TEST_DB) | PASS | 201=1, 400=9, stock=0 |
| 3 | Idempotency Key on POST /api/orders | PostgreSQL (TEST_DB) | PASS | Both returned Order #1428, stock 10->9 |
| 4 | Buyer Cancel before HandedToCarrier | PostgreSQL (TEST_DB) | PASS | Order #1430 Cancelled, parallel cancel=[200,200], stock=5 |
| 5 | Email & Phone Uniqueness in Parallel & Case-Insensitive | PostgreSQL (TEST_DB) | PASS | Email=[202,409], Phone=[202,409], UpperLogin=200 |
| 6 | Account Deletion on Real Tables | PostgreSQL (TEST_DB) | PASS | DELETE=204, Relogin=401, OldToken=401 |
| 7 | Review Eligibility & 10 Parallel Reviews | PostgreSQL (TEST_DB) | PASS | Ineligible=403, 10-parallel avg=4 (count=10), dup=400 |
| 8 | Image Upload Rules Enforcement | PostgreSQL (TEST_DB) | PASS | Fake=400, Foreign=400, ExifRemoved=true, 9th=400 |
| 9 | Refresh Token Rotation under Parallel Calls | PostgreSQL (TEST_DB) | PASS | Parallel statuses=[401,200] |
| 10 | Login Rejects Inactive and Deleted Accounts | PostgreSQL (TEST_DB) | PASS | HTTP 401 |
| 11 | /api/dev/* and Swagger Absent in Staging & Production | PostgreSQL (TEST_DB) | PASS | Staging404=true, Production404=true |

---

## Raw Output Tails per Suite

### Mobile Authentication Flows & Validators
- **Provider**: MOCK
- **Status**: PASS (Duration: 0.19s, Exit Code: 0)

```text
🧪 Starting Mobile Authentication Unit & Flow Tests...
--- Test 1: i18n Locales Exact Parity ---
✅ [PASS] i18n locale files in 100% sync (1227 keys, all auth keys present)
--- Test 2: Egyptian Phone Validation & Normalization ---
✅ [PASS] Egyptian phone validator, normalizer, and formatter all accurate
--- Test 3: OTP 6-Box Logic Simulation ---
✅ [PASS] OTP 6-digit input and paste handling verified
--- Test 4: Cooldown 60s Resend State Machine ---
✅ [PASS] 60-second cooldown timer state machine verified
--- Test 5: AppNavigator Stack Screens Verification ---
✅ [PASS] All 5 auth screens verified in AppNavigator (Login, Register, Verify, ForgotPassword, ResetPassword)
🎉 ALL MOBILE AUTH COMPLETION TESTS PASSED SUCCESSFULLY!
```

### Mobile Biometric Cold Start & Password Fallback
- **Provider**: MOCK
- **Status**: PASS (Duration: 0.07s, Exit Code: 0)

```text
================================================================
🧪 RUNNING B.2 & B.4 BIOMETRIC COLD START & LOGOUT UNIT TESTS
================================================================
--- TEST 1: Cold start with biometrics enabled makes ZERO network calls ---
✅ TEST 1 PASSED: App locked immediately with 0 network calls.
--- TEST 2: Successful biometric unlock performs refresh and unlocks ---
✅ TEST 2 PASSED: Refresh executed only after unlock, tokens updated, app unlocked.
--- TEST 3: "Use Password" revokes refresh token on server and wipes local credentials ---
✅ TEST 3 PASSED: Server revocation called best-effort and local storage wiped.
================================================================
🎉 ALL B.2 AND B.4 UNIT TESTS PASSED SUCCESSFULLY! (3/3)
================================================================
```

### Mobile Biometric Lock State Machine
- **Provider**: MOCK
- **Status**: PASS (Duration: 0.07s, Exit Code: 0)

```text
================================================================
🧪 BIOMETRIC LOCK / UNLOCK STATE MACHINE UNIT TESTS
================================================================
✅ PASS: Cold start: biometrics enabled + refresh token -> transitions to LOCKED
✅ PASS: Cold start: biometrics disabled -> transitions to UNLOCKED
✅ PASS: Cold start: no refresh token -> transitions to LOGGED_OUT
✅ PASS: Resume < 2 minutes (e.g. 45s): remains UNLOCKED
✅ PASS: Resume < 2 minutes (boundary 119,999ms): remains UNLOCKED
✅ PASS: Resume exactly 2 minutes (120,000ms): transitions to LOCKED
✅ PASS: Resume > 2 minutes (e.g. 5m): transitions to LOCKED
✅ PASS: Resume > 2 minutes but biometrics disabled: remains UNLOCKED
✅ PASS: Resume > 2 minutes but no refresh token: transitions to LOGGED_OUT
✅ PASS: Custom configurable timeout (e.g. 30s): locks after 31s
✅ PASS: Unlock prompt: biometric success + refresh success -> transitions to UNLOCKED and resumes app
✅ PASS: Unlock prompt: biometric cancelled/failed -> remains LOCKED with retry
✅ PASS: Unlock prompt: biometric succeeded but backend refresh failed (401/expired) -> transitions to LOGGED_OUT
✅ PASS: Fresh install detection: first run wipes credentials and marks initialized
================================================================
TOTAL: 14 | PASSED: 14 | FAILED: 0
================================================================
```

### Mobile Single-Flight Refresh
- **Provider**: MOCK
- **Status**: PASS (Duration: 0.15s, Exit Code: 0)

```text
--- Running Mobile Single-Flight Refresh Unit Tests ---
[Test 1] 5 parallel requests with expired access token...
✅ Test 1 Passed: Exactly ONE /auth/refresh call made, rotated tokens saved before resolving, all 5 requests succeeded.
[Test 2] Sequential request with already refreshed token...
✅ Test 2 Passed: No redundant refresh call when access token is already fresh.
[Test 3] Refresh failure rejects all waiting callers and clears storage...
✅ Test 3 Passed: In-flight refresh failure propagates cleanly to all 5 parallel callers.
All Single-Flight Refresh Tests Passed Successfully!
```

### Mobile Feature Gating & Safe Defaults
- **Provider**: MOCK
- **Status**: PASS (Duration: 0.13s, Exit Code: 0)

```text
--- STARTING MOBILE FEATURE GATING UNIT TESTS ---
[PASS] DEFAULT_CONFIG defaults every optional feature to OFF (false)
[PASS] DEFAULT_CONFIG is immutable (frozen)
[PASS] Returns all features OFF when API rejects (network down / 500)
[PASS] Returns all features OFF when API response data is null or empty
[PASS] Correctly parses and types boolean flags when API responds with true
[PASS] Hides Google sign-in button when googleEnabled is false
[PASS] Hides Wallet card and Coupon input in Checkout when flags are false
[PASS] Hides Buyer Wallet section in Profile when walletEnabled is false
[PASS] Hides Admin Payouts tab when vendorPayoutsEnabled and walletEnabled are false
Results: 9 passed, 0 failed.
```

### Mobile i18n Locales Exact Parity & Reference Audit
- **Provider**: STATIC
- **Status**: PASS (Duration: 0.38s, Exit Code: 0)

```text
🌐 Validating i18n locale files and source code references...
📊 Translation Key Statistics:
   - Total locale keys (in sync): 1227
   - Static keys extracted from source: 760
   - Dynamic namespaces detected: shipmentStatus, orderStatus, categories, returnStatus, returnReason, payoutStatus, payoutMethod, walletTxType, roles, deliveryMethod, paymentMethod
   - Backend enum/API values verified across 11 namespaces: 57
   - Unreferenced keys (candidates for pruning): 403
✅ i18n check passed! Both ar.json and en.json are in 100% sync (1227 keys), all static keys exist, and all 57 backend enum/API values are covered.
```

### Backend Stage 5 Refresh Token Grace Window Simulation
- **Provider**: MOCK
- **Status**: PASS (Duration: 0.08s, Exit Code: 0)

```text
================================================================
🧪 RUNNING B.3 SERVER REFRESH TOKEN GRACE WINDOW UNIT TESTS
================================================================
--- TEST 1: Standard token rotation T1 -> T2 ---
✅ TEST 1 PASSED: T1 rotated to T2 successfully.
--- TEST 2: Crash recovery within 20s grace window (T1 -> T3) ---
✅ TEST 2 PASSED: T1 accepted under grace window; T2 revoked and fresh T3 issued.
--- TEST 3: Repeat use of T1 (2nd retry) triggers reuse detection & kills family ---
✅ TEST 3 PASSED: Second reuse of T1 detected and family revoked with HTTP 401.
--- TEST 4: Reuse attempt beyond 20-second grace window kills family ---
✅ TEST 4 PASSED: Attempt beyond 20s grace window killed token family with HTTP 401.
--- TEST 5: Explicitly revoked token without rotation never receives grace ---
✅ TEST 5 PASSED: Explicitly revoked token rejected immediately without grace.
================================================================
🎉 ALL B.3 SERVER GRACE WINDOW TESTS PASSED SUCCESSFULLY! (5/5)
================================================================
```

### Backend Shipping Distance & Fee Calculation
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 15.3s, Exit Code: 0)

```text
Database Name: MarketplaceMVP_test
--- Unit Verification: Haversine Formula ---
Cairo -> Alexandria straight-line distance: 179.98 km
Expected Haversine fallback shipping fee: 929.9 EGP
--- Live Endpoint Verification against MarketplaceMVP_test (http://localhost:57399/api/shipping/calculate-fee) ---
Response: {"distanceKm":179.98,"estimatedTime":"5 ساعة و 19 دقيقة تقريباً","totalShippingCost":929.9,"baseShippingFee":30,"distanceCost":899.9,"isRoadDistance":false,"source":"HaversineFallback"}
ALL SHIPPING CALCULATION CHECKS PASSED!
```

### Backend Stage 3 Multiple Images, EXIF Stripping & Magic Bytes
- **Provider**: POSTGRES (TEST_DB)
- **Status**: FAIL (Duration: 17.99s, Exit Code: 1)

```text
Database Name: MarketplaceMVP_test
Running Stage 3 PostgreSQL E2E tests against http://localhost:57464 (DB: MarketplaceMVP_test)...
Verify failed (400): {
  type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
  title: 'One or more validation errors occurred.',
  status: 400,
  errors: { Code: [ 'The Code field is required.' ] },
  traceId: '00-afd5ae34b0ef02e2af5aad6447111dd2-a1b0c3c7281a08e3-00'
}
Verify failed (400): {
  type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
  title: 'One or more validation errors occurred.',
  status: 400,
  errors: { Code: [ 'The Code field is required.' ] },
  traceId: '00-247b7b05a8f1b455dbb6a78044c2d83e-264f18a327c969f4-00'
}
Test 1 (Upload 2000x1500 JPEG with EXIF GPS): 401 {}
TEST FAILED: Error: Expected 200 on valid JPEG upload, got 401
    at run (D:\Backend\marketplace\backend\test_stage3_images_postgres.js:183:11)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
```

### Backend Stage 4 Product Reviews E2E
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 34.18s, Exit Code: 0)

```text
200, 200
  ]
}
TEST 5 (Duplicate review rejected with 400): { status: 400 }
TEST 6 (Rating average & count after 10 parallel reviews + reviewer privacy + sort): {
  productRatingAverage: 4,
  productRatingCount: 10,
  summaryRatingAverage: 4,
  summaryRatingCount: 10,
  firstReviewerName: 'أحمد م.',
  highestFirstRating: 5
}
TEST 7 (Seller reply rules): {
  wrongSellerStatus: 403,
  ownerSellerStatus: 200,
  duplicateReplyStatus: 400
}
TEST 8a (Report abuse endpoint): { status: 200 }
TEST 8b (Admin hide review -> hidden review not returned & count=9): {
  hideStatus: 200,
  hiddenStillPresent: false,
  ratingCountAfterHide: 9,
  ratingAverageAfterHide: 3.9
}
ALL STAGE 4 POSTGRESQL E2E CHECKS PASSED!
```

### Backend Admin Portal & User Management E2E
- **Provider**: POSTGRES (TEST_DB)
- **Status**: FAIL (Duration: 11.73s, Exit Code: 1)

```text
Database Name: MarketplaceMVP_test
Running Admin Portal E2E tests against PostgreSQL TEST_DB (MarketplaceMVP_test) on http://localhost:50265...
TEST 1 (Non-admin access rejected with 403): { status: 403 }
TEST 2 (Admin stats 200 OK): { status: 200 }
Stats Data: {
  totalUsers: 2385,
  totalBuyers: 1574,
  totalSellers: 611,
  totalOrders: 1163,
  totalVolume: 256592.95
}
TEST 3 (Admin list & filter users): {
  totalUsersReturned: 2385,
  sellersReturned: 611,
  firstUserRole: 'Buyer'
}
TEST 4 (Admin self-deactivation rejected with 400): { status: 403 }
ADMIN PORTAL TEST FAILED: Error: Expected 400 on self-deactivate, got 403
    at main (D:\Backend\marketplace\backend\test_admin_portal_postgres.js:194:13)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
```

### Backend Account Deletion, Auth Privacy & 37-Route IDOR/Role Suite
- **Provider**: POSTGRES (TEST_DB)
- **Status**: FAIL (Duration: 19.28s, Exit Code: 1)

```text
TOTP_SETUP_BODY: {
  secret: 'LIHJ3QFQXX2YDRLIQCKDWJEUF2AEVYW7',
  qrCodeUri: 'otpauth://totp/Marketplace:admin_idor_1797896249266%40marketplace.eg?secret=LIHJ3QFQXX2YDRLIQCKDWJEUF2AEVYW7&issuer=Marketplace&algorithm=SHA1&digits=6&period=30',
  manualEntryKey: 'LIHJ3QFQXX2YDRLIQCKDWJEUF2AEVYW7'
}
GENERATED_CODE: "687910"
=== PART A: Account Deletion, Auth Generic 401 & Export Privacy (PostgreSQL) ===
  [PASS] #A1 Login with correct password returns 200; wrong password returns generic 401 -> goodLogin=200, wrongPass=401 (Invalid email or password.)
  [FAIL] #A2 Inactive user login returns generic 401 (identical to wrong password, never 403) -> rightPass=200 ("undefined"), wrongPass=401
  [PASS] #A3 GET /api/users/me/export-data includes user records and ZERO password/token/code hashes -> status=200, orders=1, reviews=1, sessions=2, hashViolations=0
=== PART B: PostgreSQL Ownership & Role Checks Across All 34 {id} Routes ===
  [PASS] #R01 POST /api/admin/reviews/{id:int}/hide enforces Admin role -> Buyer=403, Admin=200
  [PASS] #R02 POST /api/admin/reviews/{id:int}/unhide enforces Admin role -> Seller=403, Admin=200
  [FAIL] #R03 POST /api/admin/shipments/{id:int}/settle-cod enforces Admin role + step-up Password & TOTP -> Seller=403, WrongStepUpPass=403, AdminWithTotp=403
  [FAIL] #R04 PUT /api/admin/users/{id:int}/status enforces Admin role & blocks self-deactivation -> Buyer=403, AdminSelf=403, AdminTarget=403
FATAL ERROR in test_account_deletion_and_idor_postgres: AssertionError [ERR_ASSERTION]: Create payout failed: {"status":400,"error":"\u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062A\u0627\u062D (0.00 \u062C.\u0645) \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u0625\u062A\u0645\u0627\u0645 \u0637\u0644\u0628 \u0627\u0644\u0633\u062D\u0628 \u0628\u0642\u064A\u0645\u0629 50 \u062C.\u0645."}
    at main (D:\Backend\marketplace\backend\tests\test_account_deletion_and_idor_postgres.js:573:5)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5) {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}
```

### Backend Batch 5 PII & OTP Log Masking (D-002 / M0-02)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: FAIL (Duration: 71.23s, Exit Code: 1)

```text
Suite provider: POSTGRES | DB name: MarketplaceMVP_test
  [PASS] email register accepted (HTTP 202)
  [PASS] phone register accepted (HTTP 202)
  (waiting 61s for the existing 60-second per-target resend cooldown before the password-reset path)
  [PASS] forgot-password accepted (HTTP 202)
  [FAIL] dev endpoint still returns OTP for email target
  [PASS] dev endpoint still returns OTP for phone target
  [PASS] server log contains masked OTP marker ("[REDACTED]" or "******") (log lines were emitted)
  [PASS] raw OTP ****** (value #1) NOT present in logs
  [PASS] full email NOT present in logs
  [PASS] full local phone (01x...) NOT present in logs
  [PASS] full normalized phone (+20...) NOT present in logs
  [PASS] no Console.WriteLine OTP banner in stdout
1 CHECK(S) FAILED
```

### Backend Batch 6 Unique Order Idempotency Race (D-003)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 43.55s, Exit Code: 0)

```text
statuses: 201, 201, 201, 201, 201 | order ids: 1383, 1383, 1383, 1383, 1383
  [PASS] all parallel requests returned 2xx (no 500)
  [PASS] all parallel requests returned the same Order Id
  [PASS] exactly 1 order row in PostgreSQL (found 1)
  [PASS] product stock decremented once (Stock=4, expected 4)
--- Round 3/5: 5 parallel POST /api/orders, same buyer, same Idempotency-Key, stock=5 ---
  statuses: 201, 201, 201, 201, 201 | order ids: 1388, 1388, 1388, 1388, 1388
  [PASS] all parallel requests returned 2xx (no 500)
  [PASS] all parallel requests returned the same Order Id
  [PASS] exactly 1 order row in PostgreSQL (found 1)
  [PASS] product stock decremented once (Stock=4, expected 4)
--- Round 4/5: 5 parallel POST /api/orders, same buyer, same Idempotency-Key, stock=5 ---
  statuses: 201, 201, 201, 201, 201 | order ids: 1393, 1393, 1393, 1393, 1393
  [PASS] all parallel requests returned 2xx (no 500)
  [PASS] all parallel requests returned the same Order Id
  [PASS] exactly 1 order row in PostgreSQL (found 1)
  [PASS] product stock decremented once (Stock=4, expected 4)
--- Round 5/5: 5 parallel POST /api/orders, same buyer, same Idempotency-Key, stock=5 ---
  statuses: 201, 201, 201, 201, 201 | order ids: 1398, 1398, 1398, 1398, 1398
  [PASS] all parallel requests returned 2xx (no 500)
  [PASS] all parallel requests returned the same Order Id
  [PASS] exactly 1 order row in PostgreSQL (found 1)
  [PASS] product stock decremented once (Stock=4, expected 4)
  INFO: unique-violation (23505) on IX_Orders_BuyerId_IdempotencyKey observed in server log: 72 time(s) (race caught by the DB index and handled)
ALL IDEMPOTENCY CONCURRENCY CHECKS PASSED
```

### Backend Batch 7 Cancel vs Handover Row-Lock Race (D-004)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 34.07s, Exit Code: 0)

```text
[PASS] round 7: exactly one operation won (cancel=200, handover=400)
  [PASS] round 7: no 5xx
  [PASS] round 7: cancel won -> order+shipment Cancelled, stock restored (5)
  round 8: cancel=200 handover=400 -> order=Cancelled shipment=Cancelled stock=5
  [PASS] round 8: exactly one operation won (cancel=200, handover=400)
  [PASS] round 8: no 5xx
  [PASS] round 8: cancel won -> order+shipment Cancelled, stock restored (5)
  round 9: cancel=200 handover=400 -> order=Cancelled shipment=Cancelled stock=5
  [PASS] round 9: exactly one operation won (cancel=200, handover=400)
  [PASS] round 9: no 5xx
  [PASS] round 9: cancel won -> order+shipment Cancelled, stock restored (5)
  round 10: cancel=200 handover=400 -> order=Cancelled shipment=Cancelled stock=5
  [PASS] round 10: exactly one operation won (cancel=200, handover=400)
  [PASS] round 10: no 5xx
  [PASS] round 10: cancel won -> order+shipment Cancelled, stock restored (5)
  round 11: cancel=400 handover=200 -> order=Shipped shipment=HandedToCarrier stock=4
  [PASS] round 11: exactly one operation won (cancel=400, handover=200)
  [PASS] round 11: no 5xx
  [PASS] round 11: handover won -> shipment HandedToCarrier, order not cancelled, stock not restored (4)
  round 12: cancel=200 handover=400 -> order=Cancelled shipment=Cancelled stock=5
  [PASS] round 12: exactly one operation won (cancel=200, handover=400)
  [PASS] round 12: no 5xx
  [PASS] round 12: cancel won -> order+shipment Cancelled, stock restored (5)
  INFO: cancel won 8 round(s), handover won 4 round(s)
ALL CANCEL-VS-HANDOVER RACE CHECKS PASSED
```

### Backend Batch 8 PUT /api/orders/{id}/status Admin-Only Lock (D-005)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 10.31s, Exit Code: 0)

```text
Suite provider: POSTGRES | DB name: MarketplaceMVP_test
--- 1. Seller attempts to update order status directly (D-005 loophole) ---
  [PASS] Seller calling PUT /api/orders/1415/status with Delivered is rejected with 403 Forbidden (Got 403)
  [PASS] Seller calling PUT /api/orders/1415/status with Shipped is rejected with 403 Forbidden (Got 403)
  [PASS] Seller calling PUT /api/orders/1415/status with Cancelled is rejected with 403 Forbidden (Got 403)
--- 2. Buyer and Unauthenticated attempts ---
  [PASS] Buyer calling PUT /api/orders/1415/status is rejected with 403 Forbidden (Got 403)
  [PASS] Unauthenticated caller on PUT /api/orders/1415/status is rejected with 401 Unauthorized (Got 401)
--- 3. Verify order status in DB was NOT tampered with ---
  [PASS] Order status remains unchanged as Pending (Got Pending)
--- 4. Verify Seller shipment transition rules via ShipmentsController ---
  [PASS] Seller setting Delivered on shipment is rejected with 403 Forbidden (Got 403)
  [PASS] Seller setting HandedToCarrier on shipment SUCCEEDS with 200 OK (Got 200)
--- 5. Verify Admin has legitimate authority on PUT /api/orders/{id}/status ---
  [PASS] Admin calling PUT /api/orders/1415/status SUCCEEDS with 204 NoContent (Got 204)
  [PASS] Order status successfully updated to Delivered by Admin (Got Delivered)
ALL D-005 ORDER STATUS AUTHORIZATION CHECKS PASSED
```

### Backend Batch 9 /api/health Redaction & 180/min Rate Limit (D-009, D-016)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 13.35s, Exit Code: 0)

```text
[PASS] GET /health returns HTTP 200 OK
  /health response payload: {"status":"Healthy","database":"Connected"}
  [PASS] /health reports status == "Healthy"
  [PASS] /health reports database == "Connected"
  [PASS] /health does NOT contain "version" property
  [PASS] /health does NOT contain "commit" property
  [PASS] /health does NOT contain "buildDate" property
  [PASS] /health strictly contains ONLY { database, status } and zero leakage fields
  [PASS] GET /api/health returns HTTP 200 OK
  /api/health response payload: {"status":"Healthy","database":"Connected"}
  [PASS] /api/health reports status == "Healthy"
  [PASS] /api/health reports database == "Connected"
  [PASS] /api/health does NOT contain "version" property
  [PASS] /api/health does NOT contain "commit" property
  [PASS] /api/health does NOT contain "buildDate" property
  [PASS] /api/health strictly contains ONLY { database, status } and zero leakage fields
--- 2. Public Catalog Browsing (80 rapid requests without 429 - D-016) ---
  Executed 80 rapid requests: 200 OK=80, 429 TooManyRequests=0
  [PASS] All 80 rapid public catalog requests succeeded with HTTP 200 OK (Got 80/80)
  [PASS] Zero 429 throttling occurred during 80 rapid browsing requests (Previous limit was 60)
--- 3. Verifying Upper Bound of 180 req/min is still actively enforced ---
  [PASS] Exceeding 180 req/min threshold actively triggers HTTP 429 (Triggered at request #180)
--- 4. Sensitive auth-policy Rate Limiting (15 req/min) Remains Strictly Enforced ---
  [PASS] Sensitive auth endpoint is strictly throttled with 429 when exceeding 15 req/min (Throttled at request #1)
ALL RATE-LIMIT AND HEALTH HARDENING CHECKS PASSED
```

### Backend Admin Refusal & COD Blocking (D-007)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 14.91s, Exit Code: 0)

```text
pickupPointCode: null,
  items: [
    {
      id: 1212,
      productId: 901,
      productName: '???? ?????? ????? 1797896441306',
      variantId: null,
      variantSummary: null,
      quantity: 3,
      unitPrice: 150,
      weightGrams: 500
    }
  ]
}
TRYING ORDER 6...
ORDER 6 RES: 400 {
  status: 400,
  error: 'تم إيقاف خيار الدفع عند الاستلام لحسابك نظراً لتجاوز الحد الأقصى المسموح به لمرات رفض استلام الشحنات السابقة.'
}
  [PASS] #D007-3 Three RefusedByBuyer returns block COD at POST /api/orders with neutral message -> Status=400, Message="تم إيقاف خيار الدفع عند الاستلام لحسابك نظراً لتجاوز الحد الأقصى المسموح به لمرات رفض استلام الشحنات السابقة."
--- CHECK 4: Counter is not visible to sellers ---
  [PASS] #D007-4 Refusal counter is not exposed to sellers in order/shipment API responses -> LeaksCounter=false (verified completely absent from seller DTOs)
================================================================
ADMIN REFUSAL & COD BLOCKING SUITE COMPLETE: 4 PASS, 0 FAIL
================================================================
```

### Backend Unit Tests & DTO Validator Coverage
- **Provider**: STATIC / UNIT
- **Status**: PASS (Duration: 25.74s, Exit Code: 0)

```text
D:\Backend\marketplace\backend\Marketplace.Tests\RefreshTokenCleanupPgTests.cs(70,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.RefreshTokenCleanupPgTests.Test13_14_ExpiredTokensDeleted_RevokedTokensKeptForSecurityRetention_LiveSessionsUntouched() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Wave6OrderShipmentRegressionPgTests.cs(228,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Wave6OrderShipmentRegressionPgTests.Test02_SellerShipmentRetrieval_LoadsWave6Columns_WithIsolation() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\S3CompatibleStorageProviderTests.cs(95,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.S3CompatibleStorageProviderTests.SaveFileAsync_WhenCredentialsMissing_FallsBackToLocalStorage() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\RefreshTokenCleanupPgTests.cs(116,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.RefreshTokenCleanupPgTests.Test13b_LargeBacklog_IsDeletedInBoundedBatches() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\RefreshTokenCleanupPgTests.cs(135,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.RefreshTokenCleanupPgTests.Test15_DatabaseFailure_IsHandledSafely_AndNextRunRecovers() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Phase4AuthAndRefreshTokenPgTests.cs(292,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Phase4AuthAndRefreshTokenPgTests.Test10_11_12_MultiDeviceIsolation_Logout_AndPasswordChangeRevocation() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\RequestDtoValidatorTests.cs(10,17): warning CA1707: Remove the underscores from member name Marketplace.Tests.RequestDtoValidatorTests.EveryRequestDto_MustHaveFluentValidationValidator() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\RefreshTokenCleanupPgTests.cs(160,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.RefreshTokenCleanupPgTests.Test15b_ConcurrentCleanup_IsPreventedByAdvisoryLock() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Wave6OrderShipmentRegressionPgTests.cs(276,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Wave6OrderShipmentRegressionPgTests.Test03_PartialDelivery_CalculatesCorrectQuantitiesAndRestoresStock() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\RequestDtoValidatorTests.cs(15,55): warning CA1310: The behavior of 'string.EndsWith(string)' could vary based on the current user's locale settings. Replace this call in 'Marketplace.Tests.RequestDtoValidatorTests.EveryRequestDto_MustHaveFluentValidationValidator()' with a call to 'string.EndsWith(string, System.StringComparison)'. (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1310) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\RequestDtoValidatorTests.cs(15,98): warning CA1310: The behavior of 'string.StartsWith(string)' could vary based on the current user's locale settings. Replace this call in 'Marketplace.Tests.RequestDtoValidatorTests.EveryRequestDto_MustHaveFluentValidationValidator()' with a call to 'string.StartsWith(string, System.StringComparison)'. (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1310) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\S3CompatibleStorageProviderTests.cs(136,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.S3CompatibleStorageProviderTests.PrivateFileOperations_WhenConfigured_SendSignedGetHeadAndDeleteRequests() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Wave6OrderShipmentRegressionPgTests.cs(365,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Wave6OrderShipmentRegressionPgTests.Test04_Idempotency_SameKeyReturnsSameOrder_DifferentKeyCreatesNew() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Wave6OrderShipmentRegressionPgTests.cs(435,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Wave6OrderShipmentRegressionPgTests.Test05_TransactionAtomicity_FailureRollsBackAllRecords() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Wave6OrderShipmentRegressionPgTests.cs(480,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Wave6OrderShipmentRegressionPgTests.Test06_MigrationRepairVerification_BothMissingAndExistingPaths() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\Wave6OrderShipmentRegressionPgTests.cs(648,23): warning CA1707: Remove the underscores from member name Marketplace.Tests.Wave6OrderShipmentRegressionPgTests.Test07_RequestResponseLoggingMiddleware_LogsFinalStatusAfterExceptionMiddleware() (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1707) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\CsrfProtectionAndSecurityEventTests.cs(38,19): warning CA1852: Type 'TestWebHostEnvironment' can be sealed because it has no subtypes in its containing assembly and is not externally visible (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1852) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\CsrfProtectionAndSecurityEventTests.cs(48,19): warning CA1852: Type 'TestSecurityEventLogger' can be sealed because it has no subtypes in its containing assembly and is not externally visible (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1852) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\FileSecurityAndValidationTests.cs(378,16): warning CA1852: Type 'FakeUnitOfWork' can be sealed because it has no subtypes in its containing assembly and is not externally visible (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1852) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\FileSecurityAndValidationTests.cs(340,16): warning CA1852: Type 'FakeWebHostEnvironment' can be sealed because it has no subtypes in its containing assembly and is not externally visible (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1852) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\FileSecurityAndValidationTests.cs(350,16): warning CA1852: Type 'FakeRepository' can be sealed because it has no subtypes in its containing assembly and is not externally visible (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1852) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
D:\Backend\marketplace\backend\Marketplace.Tests\TwoFactorSecretProtectorTests.cs(11,19): warning CA1852: Type 'TestHostEnvironment' can be sealed because it has no subtypes in its containing assembly and is not externally visible (https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1852) [D:\Backend\marketplace\backend\Marketplace.Tests\Marketplace.Tests.csproj]
Test run for D:\Backend\marketplace\backend\Marketplace.Tests\bin\Debug\net10.0\Marketplace.Tests.dll (.NETCoreApp,Version=v10.0)
A total of 1 test files matched the specified pattern.
Passed!  - Failed:     0, Passed:   154, Skipped:     0, Total:   154, Duration: 10 s - Marketplace.Tests.dll (net10.0)
```

### Backend PostgreSQL Verification Pack (11 Checks)
- **Provider**: POSTGRES (TEST_DB)
- **Status**: PASS (Duration: 57.71s, Exit Code: 0)

```text
--- CHECK 10: Login rejects inactive and legacy accounts ---
Check 10 (Login with inactive/deleted account rejected): { status: 401 }
✅ Check 10 PASSED: Inactive and deleted accounts rejected with 401 Unauthorized.
--- CHECK 11: /api/dev/* and Swagger absent in Staging & Production ---
Environment Staging check (port 59246): { swagger: 404, swaggerJson: 404, devCarrier: 404 }
Environment Production check (port 59278): { swagger: 404, swaggerJson: 404, devCarrier: 404 }
✅ Check 11 PASSED: Swagger and /api/dev/* return 404 in Staging and Production.
===============================================================
📊 VERIFICATION PACK SUMMARY
===============================================================
PASSED (11):
  ✅ Two parallel orders on LAST unit (Stock=1): exactly 1 succeeded, stock=0
  ✅ Ten parallel orders on LAST unit (Stock=1): exactly 1 succeeded, 9 rejected (400), stock=0
  ✅ Idempotency Key on POST /api/orders
  ✅ Buyer cancel before HandedToCarrier restores stock once
  ✅ Email/phone uniqueness case-insensitively and in parallel
  ✅ Account deletion on real tables (PII scrubbed, login blocked, tokens revoked)
  ✅ Review eligibility, 1 review per buyer/product, 10 parallel reviews rating avg=4.0
  ✅ Image upload rules (fake ext rejected, foreign URL rejected, EXIF removed, 9th rejected)
  ✅ Refresh rotation under parallel calls
  ✅ Login rejects inactive and legacy deleted accounts (401 Unauthorized)
  ✅ /api/dev/* and Swagger absent in Staging and Production (404)
NOT DONE (0):
FAILED (0):
===============================================================
```
