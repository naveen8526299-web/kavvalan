# Play Store Listing Draft — KAAVAL (காவல்)

**App Name:** KAAVAL — UPI Payment Safety  
**Short Description (80 chars max):** Before you pay, ask Kaaval. Check UPI messages, links & QR in Tamil & English.

**Full Description:**  
One wrong tap can cost you. One smart check can protect you.

KAAVAL (காவல்) is an independent, privacy-first payment safety companion built especially for elderly users, first-time UPI users, Tamil-speaking households, and everyday digital citizens.

- **Share to KAAVAL:** Share suspicious WhatsApp messages, SMS text, Gmail content, URLs, or QR images directly from Android's Sharesheet.
- **3 Explainable Engines:** Action Detection, Claim Consistency (English / Tamil / Tanglish), and transparent Risk Assessment (Low / Suspicious / High).
- **Offline First:** Analyse instructions right on your device — online checks happen only with your consent.
- **QR & UPI URI Scanner:** Inspect payee VPA, display name, amount, currency, and note before opening your payment app. Never initiates payments.
- **Voice Guardian:** Hear plain-language Tamil and English warnings aloud.
- **Quick Settings Tile:** One tap from your Android shade launches the checker.
- **Family Guardian:** Consent-based trusted contacts with clearly labeled simulated STOP/VERIFY advisory alerts.

**Important:** KAAVAL is not an official bank, NPCI, Google Pay, PhonePe, or Paytm application and cannot block third-party UPI transactions. Never enter your UPI PIN, OTP, or bank password in KAAVAL.

## Permission Explanations
- `CAMERA`: Used only when you open the QR Scanner to decode QR codes locally on device.
- `INTERNET`: Used only if you explicitly enable optional online checks or update the SHA-256 scam fingerprint cache.
- **Not requested:** `READ_SMS`, `RECEIVE_SMS`, `BIND_NOTIFICATION_LISTENER_SERVICE`, `AccessibilityService`.

## Release Notes (v1.0.0 Prototype)
- Initial multi-module Kotlin + Jetpack Compose architecture with Share receiver, CameraX/ML Kit QR scanner, Voice Guardian, Room history, Family Guardian simulation, and Quick Settings tile.
