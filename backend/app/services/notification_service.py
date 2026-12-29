"""Family Guardian notification delivery service (SMTP email with in-app fallback)."""

import smtplib
from email.message import EmailMessage
from typing import Optional
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.models.entities import Guardian, Notification, Scan, User


def _try_send_email(to_email: str, subject: str, body: str) -> bool:
    settings = get_settings()
    if not settings.SMTP_HOST or not settings.SMTP_USER:
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=6) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception:
        return False


def dispatch_guardian_alerts(
    db: Session,
    owner: User,
    scan: Scan,
    custom_note: str = "",
) -> tuple[int, str]:
    """Send alerts to active guardians matching risk thresholds.

    Returns (count_sent, delivery_summary_status).
    Never claims transactions inside GPay/PhonePe/Paytm are blocked.
    """
    guardians = (
        db.query(Guardian)
        .filter(Guardian.owner_user_id == owner.id, Guardian.is_active.is_(True))
        .all()
    )
    if not guardians:
        return 0, "no_active_guardians"

    sent_count = 0
    channels_used = set()

    for g in guardians:
        should_notify = (
            (scan.risk_level == "CRITICAL" and g.notify_on_critical)
            or (scan.risk_level == "HIGH" and g.notify_on_high)
            or bool(custom_note)
        )
        if not should_notify:
            continue

        title = f"[{scan.risk_level}] KAAVAL Warning for {owner.full_name}"
        preview_part = (
            f"\nRedacted preview: {scan.sanitized_preview}"
            if g.consent_share_preview and scan.sanitized_preview
            else "\nPreview hidden by user consent setting."
        )
        note_part = f"\nUser note: {custom_note}" if custom_note else ""
        body = (
            f"Hello {g.guardian_name},\n\n"
            f"{owner.full_name} received a {scan.risk_level} risk alert "
            f"(heuristic score {scan.risk_score}/100) on a {scan.scan_type} scan.\n"
            f"Summary: {scan.summary_en}{preview_part}{note_part}\n\n"
            "Note: KAAVAL cannot block bank or UPI app transactions directly. "
            "Please review and recommend whether to STOP or PROCEED."
        )

        emailed = _try_send_email(g.guardian_email, title, body)
        channel = "email" if emailed else "in_app"
        delivery_status = "delivered" if emailed else "fallback_in_app"
        channels_used.add(delivery_status)

        notif = Notification(
            recipient_user_id=g.guardian_user_id,
            recipient_email=g.guardian_email,
            sender_user_id=owner.id,
            scan_id=scan.id,
            guardian_id=g.id,
            channel=channel,
            delivery_status=delivery_status,
            title=title,
            message=body,
            decision="pending",
        )
        db.add(notif)
        sent_count += 1

    if sent_count > 0:
        db.commit()

    if sent_count == 0:
        return 0, "below_threshold"
    if channels_used == {"delivered"}:
        return sent_count, "email_delivered"
    if "delivered" in channels_used:
        return sent_count, "mixed_email_and_in_app"
    return sent_count, "in_app_fallback"
