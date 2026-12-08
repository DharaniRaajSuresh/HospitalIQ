"""Model cache with TTL and LRU eviction.

Production model serving requires caching models in RAM to avoid
redundant disk loads and enforcing TTL/LRU eviction bounds.
"""

import logging
import time
from collections.abc import Callable
from threading import Lock
from typing import Any

logger = logging.getLogger(__name__)


class ModelCache:
    """Thread-safe LRU cache with TTL for loaded ML models.

    Usage:
        cache = ModelCache(max_size=10, default_ttl=300)
        model = cache.get_or_load("bed_model", lambda: joblib.load("bed_model.pkl"))
    """

    def __init__(self, max_size: int = 10, default_ttl: float = 300.0):
        self._max_size = max_size
        self._default_ttl = default_ttl
        self._cache: dict[str, tuple[Any, float, float]] = {}  # key -> (value, expiry, size)
        self._lock = Lock()

    def get(self, key: str) -> Any | None:
        with self._lock:
            if key not in self._cache:
                return None
            value, expiry, _ = self._cache[key]
            if time.monotonic() > expiry:
                del self._cache[key]
                logger.info(f"Cache expired: {key}")
                return None
            return value

    def set(self, key: str, value: Any, ttl: float | None = None):
        ttl = ttl or self._default_ttl
        expiry = time.monotonic() + ttl
        with self._lock:
            if len(self._cache) >= self._max_size:
                oldest = min(self._cache.keys(), key=lambda k: self._cache[k][1])
                del self._cache[oldest]
                logger.info(f"Cache evicted: {oldest} (max_size={self._max_size})")
            self._cache[key] = (value, expiry, 1)

    def get_or_load(self, key: str, loader: Callable[[], Any], ttl: float | None = None) -> Any:
        cached = self.get(key)
        if cached is not None:
            return cached
        value = loader()
        self.set(key, value, ttl)
        return value

    def invalidate(self, key: str):
        with self._lock:
            self._cache.pop(key, None)

    def clear(self):
        with self._lock:
            self._cache.clear()

    @property
    def size(self) -> int:
        with self._lock:
            return len(self._cache)

    @property
    def keys(self) -> list:
        with self._lock:
            return list(self._cache.keys())


# Global singleton
_cache: ModelCache | None = None


def get_model_cache() -> ModelCache:
    global _cache
    if _cache is None:
        _cache = ModelCache(max_size=20, default_ttl=600)
    return _cache
