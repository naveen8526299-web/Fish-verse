# FissoFish 2027 — Phase 20: Mobile App Strategy, Existing Capacitor Audit & Store Readiness

## 1. Framework Evaluation (Based on Existing Repo)
We inspected `mobile/` and local CLI tools (`xcodebuild` present; `gradle`, `adb`, `cap`, `eas` not installed globally).

| Option | Reuse of Existing Backend/UI | Native Depth | Cost & Maintenance | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| **Capacitor (`mobile/fisso-customer` & `mobile/fisso-partner`)** | Very High — already scaffolded in repo (`in.vabnex.fisso` & `in.vabnex.fisso.partner`) pointing to `https://fissofish.in` | Medium (Camera, Push, Splash, StatusBar, Deep Links, Share) | Low — 1 codebase, Mac + Xcode + Android Studio | **Recommended for Stage 1–2** (already started!) |
| **React Native + Expo** | Backend APIs reused; UI must be rebuilt completely | High (100% native views & gestures) | High — maintain web + mobile UI separately | Re-evaluate at Stage 4+ once active order volume funds a dedicated mobile team |
| **Installable PWA (`public/manifest-*.json`, `sw-*.js v2`)** | 100% shared | Limited iOS Web Push & no Play/App Store listing | Lowest (`₹0/mo`) | **Live today** as zero-friction web install |

## 2. Existing Mobile Assets Found in Repository
- **`mobile/fisso-customer/`**: Bundle ID `in.vabnex.fisso`, Capacitor config (`https://fissofish.in/`), `ios/App`, `assets/icon.png`, `assets/splash.png`, `www/index.html`.
- **`mobile/fisso-partner/`**: Bundle ID `in.vabnex.fisso.partner`, `ios/App`, assets & config.
- **`mobile/README-IOS.md`** & **`mobile/setup-ios.sh`**: Setup & Apple submission checklist.
- **Note:** **Do NOT ship a bare WebView** — before submitting to Apple App Store (**Guideline 4.2 Minimum Functionality**) or Google Play, ensure native plugins are integrated (Camera/Gallery upload, Push Notifications via FCM/APNs, Haptics/Splash/StatusBar, Share Sheet, Universal/App Links, and offline fallback screen).

## 3. Delivery App (`FissoFish Delivery`)
- Keep **disabled / not built** until the central FissoFish rider network (`fissofish_delivery_network`) has real verified drivers, KYC, insurance, and dispatch SOPs.

## 4. App Links / Universal Links & Store Readiness Blockers
| Requirement | Status | Action Needed |
| :--- | :--- | :--- |
| iOS Xcode project (`in.vabnex.fisso`, `in.vabnex.fisso.partner`) | PARTIAL | Scaffold exists; native build/archive not run in CI |
| Android project (`gradle`/`adb`/Android Studio) | BLOCKED | Not installed in this environment; add Capacitor Android platform + signed keystore |
| Apple Developer Account (\$99/yr) + APNs Push cert | BLOCKED | External account required |
| Google Play Console Account (\$25 once) + FCM | BLOCKED | External account required |
| `/.well-known/apple-app-site-association` & `assetlinks.json` | PARTIAL | Needs real Apple Team ID & Android SHA-256 signing fingerprint before publishing |
| Account Deletion flow (Apple 5.1.1(v) / Google Play Data Safety) | PASS | Existing `/permissions` & Partner settings delete flow |
| Payments compliance (physical fresh food) | PASS | Standard gateway (Razorpay once live) — digital IAP not required for physical food orders |
| Store screenshots, privacy labels & physical-device QA | NOT TESTED | Capture from signed builds on real Android/iOS hardware |
