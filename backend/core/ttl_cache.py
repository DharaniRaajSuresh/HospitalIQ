"""Thread-safe in-memory TTL cache for API aggregations and shared query results."""
import time
from threading import Lock
from typing import Generic, TypeVar

T = TypeVar("T")


class TTLCache(Generic[T]):
    """Simple bounded thread-safe dictionary cache with per-key TTL expiration."""

    def __init__(self, default_ttl: float = 300.0):
        self._default_ttl = default_ttl
        self._entries: dict[str, tuple[T, float]] = {}
        self._lock = Lock()

    def get(self, key: str) -> T | None:
        with self._lock:
            entry = self._entries.get(key)
            if not entry:
                return None
            value, expires_at = entry
            if time.monotonic() >= expires_at:
                self._entries.pop(key, None)
                return None
            return value

    def set(self, key: str, value: T, ttl: float | None = None) -> None:
        expires_at = time.monotonic() + (ttl if ttl is not None else self._default_ttl)
        with self._lock:
            self._entries[key] = (value, expires_at)

    def clear(self) -> None:
        with self._lock:
            self._entries.clear()
