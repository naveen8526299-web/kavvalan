# KAAVAL 2.0 — Trust Scan API & Security Documentation

**Core Message:** *Verify the shop. Verify the payment. Then decide.*

## Six Independent Verification Checks (Never One Misleading Score)
| Check | Statuses Possible Today | Authoritative Requirement |
| --- | --- | --- |
| `beneficiary_identity` | `UNVERIFIED` (adapter ready) | Authorised PSP / sponsor bank / acquiring bank API |
| `merchant_verification` | `UNVERIFIED` (adapter ready) | Authorised acquiring bank verified-merchant status |
| `business_registration` | `UNVERIFIED` (adapter ready) | Official or licensed GST / business registry API |
| `location_match` | `MATCHED`, `MISMATCH`, `PARTIALLY_VERIFIED`, `UNVERIFIED` | One-time consent-based GPS + reference shop coordinates |
| `qr_integrity` | `MATCHED`, `PARTIALLY_VERIFIED`, `MISMATCH`, `SUSPICIOUS`, `UNKNOWN` | Local UPI URI syntax & deceptive-instruction validator |
| `scam_reputation` | `SUSPICIOUS`, `PARTIALLY_VERIFIED`, `UNKNOWN` | KAAVAL SQLite/PostgreSQL reports & hashed fingerprints |

## REST API Endpoints
- `GET /api/trust-scan/providers` — Returns live configuration status of each verification provider honestly.
- `POST /api/trust-scan/verify` — Runs all 6 checks + payment mismatch detector (`name_mismatch`, `beneficiary_mismatch`, `amount_mismatch`, `unexpected_personal_account`, `unverified_recipient`, `suspicious_qr_payload`, `reported_scam_identifier`).
- `POST /api/trust-scan/appeal` — Queues a false-report appeal for moderation review (masks personal info).

## Hard Security Guarantees
- Never scrapes payment apps, reverse-engineers private bank APIs, or invents NPCI endpoints.
- Never fabricates verified merchant badges or business records.
- Never treats `"no known scam report"` as `"safe"`.
- Never concludes a merchant is fraudulent solely from a GPS/address mismatch or unverified community report.
- Never overlays Google Pay, PhonePe, or Paytm payment screens or captures UPI PINs/OTPs.
- Keeps all future PSP / GST / mapping provider credentials strictly server-side.

## Remaining Real-World Integration Requirements
1. **Authorised PSP / Acquiring Bank Beneficiary API** — Implement `AuthorisedBeneficiaryProvider` on the backend with partner credentials.
2. **Official / Licensed GST & Business Registry API** — Implement `BusinessRegistryProvider` on the backend.
3. **Mapping & Geocoding Provider** — Connect a licensed geocoding API (e.g., Google Maps Platform / Mappls / OpenStreetMap Nominatim commercial tier) to resolve registered street addresses into coordinates.
4. **Native Android Compilation & Physical Device QA** — Build `/mobile/android` in Android Studio (API 35) and test across physical Android devices with CameraX, GPS, and UPI intent handoffs.
