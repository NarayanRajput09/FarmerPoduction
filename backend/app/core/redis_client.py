import json
import threading
import time
from typing import Any, Dict, Optional, Tuple

from app.core.config import settings


class CacheBackend:
    """Cache and token-revocation store with Redis support and thread-safe in-memory fallback."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._memory: Dict[str, Tuple[str, Optional[float]]] = {}
        self._redis = None
        if settings.REDIS_URL:
            try:
                import redis

                client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
                client.ping()
                self._redis = client
            except Exception:
                self._redis = None

    @property
    def using_redis(self) -> bool:
        return self._redis is not None

    def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        serialized = json.dumps(value) if not isinstance(value, str) else value
        if self._redis is not None:
            try:
                self._redis.set(key, serialized, ex=ttl_seconds)
                return
            except Exception:
                pass
        expires_at = time.time() + ttl_seconds if ttl_seconds else None
        with self._lock:
            self._memory[key] = (serialized, expires_at)

    def get(self, key: str) -> Optional[str]:
        if self._redis is not None:
            try:
                return self._redis.get(key)
            except Exception:
                pass
        with self._lock:
            entry = self._memory.get(key)
            if not entry:
                return None
            val, expires_at = entry
            if expires_at is not None and time.time() > expires_at:
                del self._memory[key]
                return None
            return val

    def delete(self, key: str) -> None:
        if self._redis is not None:
            try:
                self._redis.delete(key)
            except Exception:
                pass
        with self._lock:
            self._memory.pop(key, None)

    def revoke_jti(self, jti: str, ttl_seconds: int = 86400 * 7) -> None:
        self.set(f"revoked_jti:{jti}", "1", ttl_seconds=ttl_seconds)

    def is_jti_revoked(self, jti: str) -> bool:
        return self.get(f"revoked_jti:{jti}") is not None


cache = CacheBackend()
