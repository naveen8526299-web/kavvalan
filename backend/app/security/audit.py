"""Audit logging helper for security-relevant events."""

import json
from typing import Any, Optional
from sqlalchemy.orm import Session

from backend.app.models.entities import AuditLog


def log_audit(
    db: Session,
    action: str,
    user_id: Optional[int] = None,
    resource_type: str = "",
    resource_id: str = "",
    ip_address: str = "",
    details: Optional[dict[str, Any]] = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id else "",
        ip_address=ip_address,
        details_json=json.dumps(details or {}, ensure_ascii=False),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
