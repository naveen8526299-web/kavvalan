# KAAVAL Android — Native Kotlin + Jetpack Compose Project

> **Honest Build Status:** This directory contains the complete multi-module Kotlin + Jetpack Compose + MVVM + Clean Architecture source code (`:app`, `:core`, `:domain`, `:security`, `:data`, `:feature-home`, `:feature-scan`, `:feature-share`, `:feature-analysis`, `:feature-history`, `:feature-family`, `:feature-settings`), JUnit tests, release config, and store/privacy docs.  
> **Not compiled into an APK or executed on a device in this workspace**, because Android Studio, Android SDK, `gradle`, `kotlinc`, and `adb` are not installed on this machine.

## How to Open, Build & Test in Android Studio
1. Install **Android Studio Ladybug+** (with JDK 17 and Android SDK API 35).
2. Open `/Users/naveensv/codathon/mobile/android` as an existing project.
3. Let Gradle sync (`gradle/libs.versions.toml` pins all versions).
4. Run unit tests:
   ```bash
   ./gradlew :domain:testDebugUnitTest
   ```
5. Build a debug APK:
   ```bash
   ./gradlew :app:assembleDebug
   ```
   Output: `app/build/outputs/apk/debug/app-debug.apk`.
6. For the Android emulator talking to your local FastAPI server, debug `API_BASE_URL` defaults to `http://10.0.2.2:8000` (allowed strictly for loopback hosts in `network_security_config.xml`). Release builds enforce HTTPS.

## Key Documents
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [PRIVACY_POLICY.md](PRIVACY_POLICY.md)
- [TERMS.md](TERMS.md)
- [PLAY_STORE_LISTING.md](PLAY_STORE_LISTING.md)

## Known Remaining Steps Before Play Store Release
- Add launcher icon vector/mipmap assets (`res/mipmap-*`) and a signed release keystore.
- Replace `api.kaaval.example` in `app/build.gradle.kts` with your deployed HTTPS backend origin.
- Wire ML Kit barcode image decoding for `ACTION_SEND` / `ACTION_SEND_MULTIPLE` image URIs inside `SharePreviewScreen` (camera live QR scanning is already wired).
- Add real push notifications (FCM) only if moving Family Guardian beyond local simulation.
- Run Compose UI tests and physical-device QA across WhatsApp, SMS, Gmail, Chrome, and Android 10–15.
