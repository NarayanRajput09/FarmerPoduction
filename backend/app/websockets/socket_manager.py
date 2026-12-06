import logging
from typing import Any, Dict, Optional

import socketio

from app.core.config import settings

logger = logging.getLogger("kisanslot.sockets")

sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",
    logger=False,
    engineio_logger=False,
)


@sio.event
async def connect(sid, environ, auth):
    logger.info("Socket connected: %s", sid)
    await sio.emit("connected", {"sid": sid, "status": "ok"}, to=sid)


@sio.event
async def disconnect(sid):
    logger.info("Socket disconnected: %s", sid)


@sio.event
async def join_centre(sid, data):
    centre_id = (data or {}).get("centre_id")
    if centre_id is not None:
        room = f"centre:{centre_id}"
        await sio.enter_room(sid, room)
        await sio.emit("joined_room", {"room": room}, to=sid)


@sio.event
async def join_user(sid, data):
    user_id = (data or {}).get("user_id")
    if user_id is not None:
        room = f"user:{user_id}"
        await sio.enter_room(sid, room)
        await sio.emit("joined_room", {"room": room}, to=sid)


async def emit_queue_update(centre_id: int, payload: Dict[str, Any]) -> None:
    try:
        await sio.emit("queue_updated", payload, room=f"centre:{centre_id}")
        await sio.emit("queue_updated", payload)
    except Exception as exc:
        logger.warning("Failed to emit queue_updated: %s", exc)


async def emit_centre_status(centre_id: int, payload: Dict[str, Any]) -> None:
    try:
        await sio.emit("centre_status_updated", payload, room=f"centre:{centre_id}")
        await sio.emit("centre_status_updated", payload)
    except Exception as exc:
        logger.warning("Failed to emit centre_status_updated: %s", exc)


async def emit_user_notification(user_id: int, payload: Dict[str, Any]) -> None:
    try:
        await sio.emit("notification", payload, room=f"user:{user_id}")
    except Exception as exc:
        logger.warning("Failed to emit notification: %s", exc)
