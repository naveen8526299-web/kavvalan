"""Family Guardian trusted-contact invitation, status, and alert endpoints."""

import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.app.database.session import get_db
from backend.app.models.entities import Guardian, GuardianInvitation, Notification, Scan, User
from backend.app.schemas.schemas import (
    GuardianAlertTriggerRequest,
    GuardianDecisionRequest,
    GuardianInviteRequest,
    GuardianPreferencesUpdate,
    GuardianRespondInviteRequest,
)
from backend.app.security import get_current_user, log_audit
from backend.app.services import dispatch_guardian_alerts

router = APIRouter(prefix="/api/guardian", tags=["Family Guardian"])


@router.post("/invite", status_code=status.HTTP_201_CREATED)
def invite_guardian(
    payload: GuardianInviteRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    guardian_email = payload.guardian_email.lower().strip()
    if guardian_email == current_user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot invite yourself as your own Family Guardian.",
        )

    existing_active = (
        db.query(Guardian)
        .filter(
            Guardian.owner_user_id == current_user.id,
            Guardian.guardian_email == guardian_email,
            Guardian.is_active.is_(True),
        )
        .first()
    )
    if existing_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This family member is already an active guardian.",
        )

    token = secrets.token_urlsafe(24)
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    invite = GuardianInvitation(
        owner_user_id=current_user.id,
        guardian_email=guardian_email,
        guardian_name=payload.guardian_name.strip(),
        relationship_label=payload.relationship_label.strip(),
        invite_token=token,
        status="pending",
        notify_on_high=payload.notify_on_high,
        notify_on_critical=payload.notify_on_critical,
        consent_share_preview=payload.consent_share_preview,
        expires_at=expires_at,
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)

    # Create in-app notification if the invitee already has a KAAVAL account
    invitee = db.query(User).filter(User.email == guardian_email).first()
    db.add(
        Notification(
            recipient_user_id=invitee.id if invitee else None,
            recipient_email=guardian_email,
            sender_user_id=current_user.id,
            channel="in_app",
            delivery_status="fallback_in_app",
            title=f"Family Guardian Invitation from {current_user.full_name}",
            message=(
                f"{current_user.full_name} invited you to serve as their trusted Family Guardian "
                f"({payload.relationship_label}). Open Family Guardian Mode to accept or decline."
            ),
            decision="pending",
        )
    )
    db.commit()

    log_audit(
        db,
        action="guardian_invited",
        user_id=current_user.id,
        resource_type="guardian_invitation",
        resource_id=str(invite.id),
        ip_address=request.client.host if request.client else "",
    )

    return {
        "invitation_id": invite.id,
        "guardian_email": invite.guardian_email,
        "guardian_name": invite.guardian_name,
        "relationship_label": invite.relationship_label,
        "status": invite.status,
        "notification_delivery": "in_app_fallback",
        "expires_at": invite.expires_at.isoformat(),
    }


@router.get("/status")
def get_guardian_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    my_guardians = (
        db.query(Guardian)
        .filter(Guardian.owner_user_id == current_user.id, Guardian.is_active.is_(True))
        .order_by(Guardian.created_at.desc())
        .all()
    )
    sent_invites = (
        db.query(GuardianInvitation)
        .filter(GuardianInvitation.owner_user_id == current_user.id)
        .order_by(GuardianInvitation.created_at.desc())
        .all()
    )
    received_invites = (
        db.query(GuardianInvitation)
        .filter(
            GuardianInvitation.guardian_email == current_user.email.lower(),
            GuardianInvitation.status == "pending",
        )
        .order_by(GuardianInvitation.created_at.desc())
        .all()
    )
    protecting_users = (
        db.query(Guardian)
        .filter(
            or_(
                Guardian.guardian_user_id == current_user.id,
                Guardian.guardian_email == current_user.email.lower(),
            ),
            Guardian.is_active.is_(True),
        )
        .all()
    )
    alerts = (
        db.query(Notification)
        .filter(
            or_(
                Notification.recipient_user_id == current_user.id,
                Notification.recipient_email == current_user.email.lower(),
                Notification.sender_user_id == current_user.id,
            )
        )
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )

    owner_ids = {inv.owner_user_id for inv in received_invites} | {g.owner_user_id for g in protecting_users}
    owners_map = {}
    if owner_ids:
        for u in db.query(User).filter(User.id.in_(owner_ids)).all():
            owners_map[u.id] = u.full_name

    return {
        "disclaimer": "KAAVAL alerts trusted contacts and never directly blocks transactions inside Google Pay, PhonePe, or Paytm.",
        "my_guardians": [
            {
                "id": g.id,
                "guardian_name": g.guardian_name,
                "guardian_email": g.guardian_email,
                "relationship_label": g.relationship_label,
                "notify_on_high": g.notify_on_high,
                "notify_on_critical": g.notify_on_critical,
                "consent_share_preview": g.consent_share_preview,
                "created_at": g.created_at.isoformat(),
            }
            for g in my_guardians
        ],
        "sent_invitations": [
            {
                "id": i.id,
                "guardian_name": i.guardian_name,
                "guardian_email": i.guardian_email,
                "relationship_label": i.relationship_label,
                "status": i.status,
                "expires_at": i.expires_at.isoformat(),
                "created_at": i.created_at.isoformat(),
            }
            for i in sent_invites
        ],
        "received_invitations": [
            {
                "id": i.id,
                "owner_name": owners_map.get(i.owner_user_id, "KAAVAL User"),
                "relationship_label": i.relationship_label,
                "status": i.status,
                "expires_at": i.expires_at.isoformat(),
                "created_at": i.created_at.isoformat(),
            }
            for i in received_invites
        ],
        "protecting": [
            {
                "id": g.id,
                "owner_name": owners_map.get(g.owner_user_id, "KAAVAL User"),
                "relationship_label": g.relationship_label,
                "notify_on_high": g.notify_on_high,
                "notify_on_critical": g.notify_on_critical,
            }
            for g in protecting_users
        ],
        "alerts": [
            {
                "id": n.id,
                "direction": "incoming" if (n.recipient_user_id == current_user.id or n.recipient_email == current_user.email.lower()) else "outgoing",
                "scan_id": n.scan_id,
                "recipient_email": n.recipient_email,
                "channel": n.channel,
                "delivery_status": n.delivery_status,
                "title": n.title,
                "message": n.message,
                "decision": n.decision,
                "decision_note": n.decision_note,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in alerts
        ],
    }


@router.post("/invitations/{invitation_id}/respond")
def respond_to_invitation(
    invitation_id: int,
    payload: GuardianRespondInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invite = db.query(GuardianInvitation).filter(GuardianInvitation.id == invitation_id).first()
    if not invite:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if invite.guardian_email != current_user.email.lower():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This invitation is not addressed to your account.")
    if invite.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invitation is already {invite.status}.")

    if payload.action == "accept":
        invite.status = "accepted"
        invite.accepted_at = datetime.now(timezone.utc)
        guardian = Guardian(
            owner_user_id=invite.owner_user_id,
            guardian_user_id=current_user.id,
            guardian_email=current_user.email.lower(),
            guardian_name=invite.guardian_name,
            relationship_label=invite.relationship_label,
            notify_on_high=invite.notify_on_high,
            notify_on_critical=invite.notify_on_critical,
            consent_share_preview=invite.consent_share_preview,
            is_active=True,
        )
        db.add(guardian)
    else:
        invite.status = "declined"

    db.commit()
    return {"invitation_id": invite.id, "status": invite.status}


@router.patch("/{guardian_id}/preferences")
def update_guardian_preferences(
    guardian_id: int,
    payload: GuardianPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    g = (
        db.query(Guardian)
        .filter(Guardian.id == guardian_id, Guardian.owner_user_id == current_user.id)
        .first()
    )
    if not g:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guardian link not found.")
    if payload.notify_on_high is not None:
        g.notify_on_high = payload.notify_on_high
    if payload.notify_on_critical is not None:
        g.notify_on_critical = payload.notify_on_critical
    if payload.consent_share_preview is not None:
        g.consent_share_preview = payload.consent_share_preview
    db.commit()
    return {
        "id": g.id,
        "notify_on_high": g.notify_on_high,
        "notify_on_critical": g.notify_on_critical,
        "consent_share_preview": g.consent_share_preview,
    }


@router.delete("/{guardian_id}")
def remove_guardian(
    guardian_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    g = (
        db.query(Guardian)
        .filter(Guardian.id == guardian_id, Guardian.owner_user_id == current_user.id)
        .first()
    )
    if not g:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guardian link not found.")
    g.is_active = False
    db.commit()
    return {"removed": True, "guardian_id": guardian_id}


@router.post("/alerts", status_code=status.HTTP_201_CREATED)
def trigger_guardian_alert(
    payload: GuardianAlertTriggerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(Scan).filter(Scan.id == payload.scan_id, Scan.user_id == current_user.id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found.")

    count, status_str = dispatch_guardian_alerts(
        db=db,
        owner=current_user,
        scan=scan,
        custom_note=payload.note or "",
    )
    if count == 0 and status_str == "no_active_guardians":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active Family Guardians configured yet. Invite a trusted contact and have them accept first.",
        )
    return {
        "alerts_sent": count,
        "delivery_status": status_str,
        "note": "Alert delivered to trusted contacts. KAAVAL cannot directly block external UPI apps.",
    }


@router.post("/alerts/{notification_id}/decision")
def guardian_record_decision(
    notification_id: int,
    payload: GuardianDecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    is_recipient = (
        notif.recipient_user_id == current_user.id
        or notif.recipient_email == current_user.email.lower()
    )
    if not is_recipient:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the receiving guardian can respond to this alert.")

    notif.decision = payload.decision
    notif.decision_note = (payload.decision_note or "").strip()
    notif.is_read = True
    db.commit()
    return {
        "notification_id": notif.id,
        "decision": notif.decision,
        "decision_note": notif.decision_note,
    }
