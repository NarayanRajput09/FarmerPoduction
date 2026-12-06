import json
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.models.operations import AuditLog

SENSITIVE_KEYS = {"password", "password_hash", "token", "access_token", "refresh_token", "secret"}


def _sanitize_details(details: Optional[Dict[str, Any]]) -> Optional[str]:
    if not details:
        return None
    cleaned = {}
    for k, v in details.items():
        if k.lower() in SENSITIVE_KEYS:
            cleaned[k] = "[REDACTED]"
        else:
            cleaned[k] = v
    return json.dumps(cleaned, default=str)


def log_audit(
    db: Session,
    *,
    actor_id: Optional[int],
    actor_role: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    centre_id: Optional[int] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    """Persist a sanitized audit log entry."""
    entry = AuditLog(
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        centre_id=centre_id,
        details_json=_sanitize_details(details),
        ip_address=ip_address,
    )
    db.add(entry)
    return entry
