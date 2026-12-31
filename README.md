<div align="center">

<img src="web/public/assets/logo.png" width="96" alt="RakhtSetu Logo" />

# 🩸 RakhtSetu

**Ek Connection, Kisi Ki Nayi Zindagi.**  
*A real-time, privacy-first digital blood donation & hospital blood bank management portal built for India.*

[![Live Web App](https://img.shields.io/badge/Live%20Web%20App-rakhtsetu.pages.dev-e63956?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://rakhtsetu.pages.dev)
[![Android APK](https://img.shields.io/badge/Download%20APK-v2.0.0-38d9a9?style=for-the-badge&logo=android&logoColor=0b1f1a)](https://github.com/Krishpatil16/rakhtsetu/releases/download/v2.0.0/Rakhtsetu-v2.0.0.apk)
[![Release](https://img.shields.io/badge/Release-v2.0.0-5ce1e6?style=for-the-badge&logo=github&logoColor=0f172a)](https://github.com/Krishpatil16/rakhtsetu/releases/tag/v2.0.0)

![React 19](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Kotlin](https://img.shields.io/badge/Android-Kotlin%20%2B%20Compose-7F52FF?style=flat-square&logo=kotlin&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black)
![Cloudflare Pages](https://img.shields.io/badge/Hosting-Cloudflare%20Pages-F38020?style=flat-square&logo=cloudflare&logoColor=white)

</div>

---

## 🚨 The Problem

Finding compatible blood donors during medical emergencies is often chaotic and slow:
- Families rely on **scattered WhatsApp forwards** that leak personal phone numbers publicly.
- There is **no live component-level stock visibility** (Whole Blood, PRBC, Platelets, FFP) before rushing to a blood bank.
- Hospitals struggle with **manual registers**, short-shelf Platelet expiries (5 days), and unverified donation requests.

## 💡 The Solution

**RakhtSetu** connects **Patients**, **Voluntary Donors**, **Verified Hospital Blood Banks**, and **Admins** on one unified, role-separated, privacy-first platform — available as an **installable Web PWA** and an **Android Jetpack Compose app**.

---

## 📸 Live App Screenshots

| Patient & Donor Home (`<25 km` Filter & Live Stock) | Hospital Blood Bank Portal (Expiry Tracker & Slots) |
| :---: | :---: |
| ![Patient & Donor Home](docs/screenshots/donor-home.jpg) | ![Hospital Blood Bank Portal](docs/screenshots/hospital-portal.jpg) |

| Privacy-Safe Digital Donor QR Card | Hidden 7-Tab Admin Console (Verification Gate) |
| :---: | :---: |
| ![Digital Donor QR Card](docs/screenshots/donor-qr-card.jpg) | ![Admin Console](docs/screenshots/admin-console.jpg) |

<p align="center">
  <img src="docs/screenshots/share-card.jpg" width="70%" alt="One-Tap WhatsApp Emergency Share Card (Zero Personal Phone Leak)" />
  <br />
  <sub><b>One-Tap WhatsApp Emergency Share Card:</b> Generates a 1080×1080 PNG poster with zero personal phone numbers leaked.</sub>
</p>

---

## ✨ Key Features by Role

| Role | Core Capabilities |
| :--- | :--- |
| **🧑‍🤝‍🧑 Patients & Families** | 3-step emergency request flow (Blood Group, Component, Priority, Units) · Built-in India hospital directory + live OpenStreetMap lookup · One-tap **WhatsApp Emergency Share Card** (privacy-safe) · Live hospital blood bank stock strip · Emergency helplines (`112` / `108`) & Bombay `hh` rare blood guide |
| **🩸 Voluntary Donors** | Distance-filtered feed (`<25 km` / Same City / All India) with ABO/Rh smart matching · **NBTC RapidPass** 60-second eligibility self-check · Recovery cooldown safety guards · Direct blood bank slot booking · **Digital Donor QR Card**, badges & downloadable PNG e-certificates · Blood Camps & 1-tap RSVP |
| **🏥 Verified Hospitals** | Mandatory license & address verification gate (**locked until Admin approves**) · 4-KPI dashboard (`Units Stored`, `Expiring ≤7d`, `Pending Donor Slots`, `Patient Requests`) · Batch expiry tracking & surplus sharing · **Auto stock deduction** on accepted patient requests · Completed donor bookings **auto-store collected units** · Partner-only inter-hospital transfer map |
| **🛡️ Hidden Admin Console** | Strictly locked to verified admin Google email in UI & `firestore.rules` · 7-tab control center: **Live Analytics**, **Security & Users**, **Site & Content CMS**, **Records & Bulk Ops (CSV)**, **Requests Workflow & Fraud Reports**, **Media / Reviews / FAQs / Camps**, and **Notifications & Alert Sounds** |

**Platform Highlights:** `English / Hinglish / हिन्दी` language switcher · Dark & Light mode · Framer Motion & Compose micro-animations · Alert chimes & browser notifications · Offline-capable PWA (`sw.js`) + CSP/HSTS headers · **DPDP Act 2023** JSON data export & self-delete controls.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Clients["Client Layer"]
        W["Web PWA<br/>React 19 + Vite + TS<br/>(Cloudflare Pages)"]
        A["Android App<br/>Kotlin + Jetpack Compose<br/>(Material 3)"]
    end

    subgraph Backend["Firebase Backend & Security"]
        AU["Firebase Auth<br/>(Verified Google OAuth)"]
        FS["Cloud Firestore<br/>(Real-Time DB)"]
        SR["1,000+ Line<br/>firestore.rules"]
    end

    subgraph Engines["Smart Engines & Services"]
        BE["ABO/Rh Compatibility<br/>& Cooldown Engine"]
        MP["Hospital Directory<br/>+ Leaflet / OSM Overpass"]
        MD["Client QR, PNG Poster<br/>& Audio Chime Engine"]
    end

    W --> AU
    A --> AU
    W --> FS
    A --> FS
    FS --- SR
    W --> BE
    A --> BE
    W --> MP
    W --> MD
```

---

## 📁 Repository Structure

```text
Rakhtsetu/
├── web/                  # React 19 + TypeScript + Vite PWA (deployed on Cloudflare Pages)
│   ├── public/           # _headers (CSP/HSTS), sw.js, manifest.webmanifest, assets/
│   └── src/
│       ├── components/   # CreateRequestModal, DonateBloodModal, EmergencyShareModal, DonorCardModal, RapidPassModal
│       ├── data/         # Synced cities.json, built-in India hospital directory, education content
│       ├── lib/          # firebase.ts, repository.ts, bloodEngine.ts (+ tests), i18n.tsx, alertSound.ts, logger.ts
│       └── pages/        # Landing, Onboarding, HospitalPending, Home, Map, Help, Profile, AdminDashboard
├── app/                  # Android app (Kotlin, Jetpack Compose, Credential Manager, FCM)
├── functions/            # Reference Firebase Cloud Functions (Node.js) for Blaze upgrades
├── docs/screenshots/     # Clean UI screenshots used in this README
├── firestore.rules       # Hardened role-based & privacy security rules
└── firestore.test.js     # Firestore security rules test suite
```

---

## 🛠️ Local Development

### Web App (`web/`)
```bash
cd web
npm install
npm run dev          # Starts Vite dev server
npm test             # Runs bloodEngine unit tests (compatibility, distance, safety guards)
npm run build        # Type-checks and builds production bundle into web/dist
```

### Android App (`app/`)
- Open the project root in **Android Studio** (or build via Gradle).
- Note: For Google Sign-In on a sideloaded debug APK, register your `debug.keystore` **SHA-1 / SHA-256** fingerprints in **Firebase Console → Project Settings → Your Android App**.

### Firestore Rules
```bash
npx -y firebase-tools@latest deploy --only firestore:rules --project <YOUR_PROJECT_ID> --non-interactive
```

---

## 🔒 Security & Privacy

- **Zero Personal Phone Leaks:** Emergency Share Cards and Donor QR Codes never embed phone numbers or emails.
- **Contact Lock:** `blood_requests/{id}/contact/details` is restricted by `firestore.rules` so withdrawn donors cannot read requester contacts.
- **Admin Isolation:** Hidden `/admin` requires verified admin identity (`email_verified == true`).
- **Hospital Gate:** Unverified hospitals cannot write live blood stock or fulfill patient requests until manually approved.
- **DPDP Act 2023 Controls:** Users can download all their profile data as JSON and permanently delete their account inside Profile settings.
- **Clinical Disclaimer:** Always confirm ABO/Rh cross-matching and donor eligibility with qualified medical/blood bank staff before transfusion.

---

## 👥 Team ECOSORT (VishwaNova 2.0 — MIT-WPU)

- **Chanda Kumari Kushwaha** *(Team Leader)*
- **Krish Patil**
- **Anjali Agrawal**
- **Anchal Tamrakar**

**Colleges:** RSR Rungta College of Engineering & Technology · Shri Shankaracharya Institute of Professional Management and Technology · BIT Durg

**Domain:** HealthTech

---

<div align="center">

Made with ❤️ to save lives across India · **[Live Demo](https://rakhtsetu.pages.dev)** · **[Android APK v2.0.0](https://github.com/Krishpatil16/rakhtsetu/releases/download/v2.0.0/Rakhtsetu-v2.0.0.apk)**

</div>
