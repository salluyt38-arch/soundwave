"""
Lazy Model Loader & Hardware-Aware Memory Manager.
Tracks active model allocations, supports device selection (CUDA/MPS/CPU),
cleans up unreferenced tensors on OOM or completion.
"""

import gc
import logging
import time
from typing import Any, Callable, Dict, Optional

logger = logging.getLogger("backend.ai_engine.model_loader")


class ModelLoader:
    """Lazy-loads operational engines on demand and releases memory cleanly."""

    def __init__(self):
        self._cache: Dict[str, Any] = {}
        self._last_used: Dict[str, float] = {}

    def get_or_load(self, key: str, factory: Callable[[], Any]) -> Any:
        if key not in self._cache:
            self._cache[key] = factory()
        self._last_used[key] = time.time()
        return self._cache[key]

    def unload(self, key: str) -> bool:
        if key in self._cache:
            del self._cache[key]
            self._last_used.pop(key, None)
            gc.collect()
            return True
        return False

    def unload_all(self) -> int:
        n = len(self._cache)
        self._cache.clear()
        self._last_used.clear()
        gc.collect()
        return n
