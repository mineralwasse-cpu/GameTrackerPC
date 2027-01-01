import threading
from collections import deque
from datetime import datetime
from typing import List


class AppLogger:
    """Thread-safe in-memory ring-buffer logger for diagnostics in the Help/Info dialog."""

    def __init__(self, max_entries: int = 160) -> None:
        self._lock = threading.Lock()
        self._entries: deque = deque(maxlen=max_entries)

    def log(self, component: str, message: str, level: str = "INFO") -> None:
        ts = datetime.now().strftime("%H:%M:%S")
        line = f"[{ts}] [{level}] [{component}] {message}"
        with self._lock:
            self._entries.append(line)
        try:
            print(line)
        except Exception:
            pass

    def get_recent(self, limit: int = 80) -> List[str]:
        with self._lock:
            items = list(self._entries)
        return items[-limit:]


logger = AppLogger()
