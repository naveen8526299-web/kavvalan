# KAAVAL Quick Shield — iOS Share Extension (Architecture Only)

> **Status:** Swift source architecture only. **Not compiled or tested** in this environment (requires a full Xcode `.xcodeproj` target, App Group entitlement, and Apple Developer signing certificate).

## Important iOS Limitations
- A web app / PWA alone **cannot** register a native iOS Share Extension.
- iOS Share Extensions run in a tight sandboxed memory budget and cannot read other apps' messages, SMS inboxes, or intercept third-party UPI apps (Google Pay, PhonePe, Paytm).
- To support QR images inside the extension, integrate Apple's on-device `Vision` (`VNDetectBarcodesRequest`) locally rather than uploading images automatically.

## Included Files
- `KaavalShareExtension/Info.plist` — `NSExtensionActivationRule` for plain text, 1 URL, or 1 image.
- `KaavalShareExtension/ShareViewController.swift` — Safe extraction with length caps and `kaaval://check?shared=1&...` handoff.
