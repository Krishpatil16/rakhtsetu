# Rakhtsetu — Bug Audit & Code Review Report

**Generated:** 2026-12-27  
**Live URL:** https://rakhtsetu.pages.dev  
**Firebase Project:** `gen-lang-client-0568313005`  
**Named Firestore DB:** `ai-studio-android-khoonset-c1dbf02f-8efb-44f3-b9b2-089dd1406828`

---

## 1. Automated Checks Performed
| Check | Result |
|---|---|
| `web/` TypeScript (`npx tsc -b`) | **PASS (0 errors)** |
| `web/` Vite Production Build (`npm run build`) | **PASS (0 errors)** |
| `TODO` / `FIXME` / `@ts-ignore` / `console.log` scan | **0 found** |
| String method null-safety scan (`replace`, `trim`, `slice`, `toLowerCase`, `localeCompare`) | **Fixed all flagged issues** |
| `firestore.rules` brace/quote/syntax balance check | **PASS (851 lines)** |
| Live Browser QA (`https://rakhtsetu.pages.dev` & `/admin`) | **PASS (HTTP 200, 0 console errors)** |

---

## 2. Bugs Fixed in This Session
1. **`Cannot read properties of undefined (reading 'replace')`** when clicking *"Main de sakta hoon"* if a user's Firestore doc had no `phone` field (`web/src/lib/repository.ts`, `web/src/App.tsx`, `web/src/components/CreateRequestModal.tsx`, `web/src/components/DonateBloodModal.tsx`).
2. **Unsafe `displayName` / `hospitalName` `.localeCompare()`** on legacy Firestore docs (`web/src/lib/repository.ts`).
3. **Unsafe `currentCity.toLowerCase()`** in `web/src/components/CityPickerModal.tsx`.
4. **Unsafe `search` / `city` / `entry.name` / `entry.city`** string methods in `web/src/data/hospitals.ts`.
5. **`hospitalCompleteDonationAndStore`** in `web/src/lib/repository.ts` previously wrote `verified: Boolean(hospital.verified)` on new `hospital_inventory` docs, which would conflict with `firestore.rules` (`incoming().verified == false` on create). Fixed to `verified: false`.

---

## 3. Known Limitations & Items Recommended for External Review
These are **not crashes**, but real architectural/security review points worth having a second engineer check:

1. **Cross-user Notification Creation (`firestore.rules`)**:
   - Currently signed-in users can create unread notifications for another user when `requestId` matches an existing `blood_requests` or `donation_requests` doc. Consider adding rate limits or moving cross-user notifications to Cloud Functions (requires Firebase Blaze plan).
2. **Phone Privacy on `blood_requests/{id}/contact/details`**:
   - Double-check whether `acceptances/{uid}` read check should also require `status == 'ACCEPTED'` (not `'WITHDRAWN'`).
3. **Public Hospital Directory (`hospitals_public`)**:
   - Contains only non-PII hospital info (name, city, address, license, coordinates, `verified`). Verify whether `allow read: if isSignedIn()` or public read is desired.
4. **Admin-Created Users (`adminCreateUser`)**:
   - Creates Firestore profile documents with generated IDs, not Firebase Auth accounts. When that real user later signs in with Google, they will receive a different UID.
5. **Email / SMTP & Background Web Push**:
   - Static Cloudflare Pages + Firebase Spark cannot send SMTP emails or background FCM push notifications directly. Webhook POST alerts work immediately; SMTP/FCM require Cloud Functions (Blaze plan).
6. **Dedicated Firebase Web App Config (`web/src/lib/firebase.ts`)**:
   - Currently reuses the Android `appId` from `app/google-services.json`. Registering a dedicated Firebase Web App is recommended for Web Analytics & FCM Web Push.
7. **Hospital `targetScope: "HOSPITAL_ONLY"`**:
   - Hidden from the client-side donor feed and urgent popups; verify `firestore.rules` if strict server-side hiding from donors is required.
8. **`firestore.test.js` Needs Update**:
   - Older test file has not yet been updated for `contact/details`, `hospitals_public`, `donation_requests`, and CMS collections (`site_faqs`, `site_reviews`, `site_media`, `app_config/integrations`).
9. **Android Project (`app/`)**:
   - `assembleDebug` builds cleanly (`app/build/outputs/apk/debug/app-debug.apk`).
   - `.env` uses placeholder `MAPS_API_KEY` (excluded from this zip for safety).
   - Pre-existing `ExampleRobolectricTest` fails due to Robolectric SDK 36 / JDK 17 incompatibility.
   - Local `debug.keystore` SHA-1/SHA-256 must be registered in Firebase Console for Google Sign-In on local APK builds.
10. **Hospital Verification Gate (`HospitalPendingPage.tsx`)**:
    - Gate is enforced in UI + `firestore.rules` (`users` and `hospitals_public` prevent self-approving `verified` / `hospitalStatus: 'APPROVED'`). Verify that unapproved hospitals are also blocked from creating `hospital_inventory` / responding to `donation_requests` at the Firestore rules level if strict backend enforcement is desired.

---

## 4. Files Intentionally Excluded from Review ZIP
For security and file size, the following were **not** packaged:
- `node_modules/`, `dist/`, `build/`, `.gradle/`, `.kotlin/`, `.vscode/`
- `.env`, `local.properties`, `debug.keystore`
- `*.apk`, `*.zip`
