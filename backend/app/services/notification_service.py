import json
import logging
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.operations import Notification

logger = logging.getLogger("kisanslot.notifications")


class NotificationDispatcher:
    """Abstraction layer for In-App, SMS (simulated/gateway), and Email notifications."""

    def dispatch_external(self, channel: str, recipient_mask: str, subject: str) -> None:
        if settings.NOTIFICATION_PROVIDER == "smtp" and channel == "EMAIL_MOCK" and settings.SMTP_HOST:
            logger.info("SMTP dispatch queued for %s: %s", recipient_mask, subject)
        else:
            logger.info("[%s] Dispatched to %s | %s", channel, recipient_mask, subject)


dispatcher = NotificationDispatcher()


def create_notification(
    db: Session,
    *,
    user_id: int,
    title: str,
    title_hi: str,
    message: str,
    message_hi: str,
    category: str = "SYSTEM",
    channel: str = "IN_APP",
    metadata: Optional[Dict[str, Any]] = None,
) -> Notification:
    """Store an in-app notification and invoke the external delivery abstraction."""
    notif = Notification(
        user_id=user_id,
        title=title,
        title_hi=title_hi,
        message=message,
        message_hi=message_hi,
        category=category,
        channel=channel,
        is_read=False,
        metadata_json=json.dumps(metadata, default=str) if metadata else None,
    )
    db.add(notif)
    dispatcher.dispatch_external(channel, f"user:{user_id}", title)
    return notif
