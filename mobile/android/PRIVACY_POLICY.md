# Privacy Policy — KAAVAL (காவல்) Android

*Effective Date: December 28, 2026*

KAAVAL is an independent payment safety companion. We collect the minimum data necessary to help you inspect suspicious payment instructions.

## What We Never Do
- We **never** read your SMS inbox, WhatsApp chats, notifications, or other apps in the background.
- We **never** request Android Accessibility permissions to monitor your screen.
- We **never** collect or store UPI PINs, OTPs, CVVs, card numbers, or banking passwords.
- We **never** continuously poll or monitor your clipboard.

## Local vs Online Processing
- **Offline (Default):** Messages, URLs, UPI IDs, QR payloads, and clipboard previews are analysed locally on your device.
- **Online (Opt-in):** Only when you explicitly enable online checking is the item sent over HTTPS (loopback HTTP allowed only in local debug builds) to your configured KAAVAL API.

## Local Storage
- Scan history stores **redacted previews** only in a local Room database. You can clear it at any time inside **History**.
- Family Guardian trusted contacts and alert logs remain local simulated records unless connected to an external notification backend.

## Data Controls
You may delete scan history, remove trusted contacts, purge cached SHA-256 scam fingerprint hashes, and revoke camera permission at any time from Android Settings or inside the app.
