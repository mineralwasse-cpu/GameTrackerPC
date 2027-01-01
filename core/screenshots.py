import shutil
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Callable, Optional

from watchdog.events import FileSystemEventHandler
from watchdog.observers import Observer

from core.logger import logger
from core.storage import Storage, _validate_image_bytes
from core.tracker import ProcessTracker
from core.win_utils import get_windows_screenshots_dir

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


class _ScreenshotEventHandler(FileSystemEventHandler):
    def __init__(self, on_file: Callable[[Path], None]) -> None:
        super().__init__()
        self.on_file = on_file

    def on_created(self, event) -> None:
        if not event.is_directory:
            self.on_file(Path(event.src_path))

    def on_moved(self, event) -> None:
        if not event.is_directory:
            self.on_file(Path(event.dest_path))


class ScreenshotWatcher:
    """
    Passive, Anti-Cheat-safe folder watcher for Windows 11 Snipping Tool (Win+Shift+S).
    Copies or moves new screenshots into <data_dir>/media/<game-id>/
    ONLY while a tracked game session (or manual timer) is active.
    """

    def __init__(
        self,
        storage: Storage,
        tracker: ProcessTracker,
        on_screenshot_saved: Optional[Callable[[str, str], None]] = None,
    ) -> None:
        self.storage = storage
        self.tracker = tracker
        self.on_screenshot_saved = on_screenshot_saved

        self._observer: Optional[Observer] = None
        self._watched_dir: Optional[Path] = None
        self._lock = threading.Lock()
        self._recent_files: dict = {}

    def is_enabled(self) -> bool:
        with self.storage._lock:
            return bool(self.storage.state.get("desktopSettings", {}).get("screenshotWatchEnabled", True))

    def get_watch_dir(self) -> Optional[Path]:
        with self.storage._lock:
            custom = str(
                self.storage.state.get("desktopSettings", {}).get("customScreenshotDir") or ""
            ).strip()
        if custom:
            p = Path(custom)
            if p.exists():
                return p
        return get_windows_screenshots_dir()

    def start(self) -> None:
        if not self.is_enabled():
            self._watched_dir = self.get_watch_dir()
            logger.log("Screenshots", "Watcher disabled via settings")
            return
        if self._observer is not None:
            return
        watch_dir = self.get_watch_dir()
        if not watch_dir or not watch_dir.exists():
            self._watched_dir = None
            logger.log("Screenshots", "Windows Screenshots folder not found", "WARN")
            return
        try:
            watch_dir.resolve().relative_to(self.storage.data_dir.resolve())
            self._watched_dir = None
            logger.log("Screenshots", f"Blocked watch folder inside app data dir: {watch_dir}", "WARN")
            return
        except ValueError:
            pass

        self._watched_dir = watch_dir
        handler = _ScreenshotEventHandler(self._handle_candidate)
        obs = Observer()
        obs.schedule(handler, str(watch_dir), recursive=False)
        obs.daemon = True
        obs.start()
        self._observer = obs
        logger.log("Screenshots", f"Watching: {watch_dir}")

    def stop(self) -> None:
        if self._observer:
            try:
                self._observer.stop()
                self._observer.join(timeout=2)
            except Exception:
                pass
            self._observer = None

    def restart(self) -> None:
        self.stop()
        self.start()

    def get_status(self) -> dict:
        enabled = self.is_enabled()
        obs_alive = self._observer is not None and self._observer.is_alive()
        return {
            "enabled": enabled,
            "active": bool(enabled and obs_alive),
            "watchedDir": str(self._watched_dir) if self._watched_dir else "",
        }

    def _handle_candidate(self, src_path: Path) -> None:
        if src_path.suffix.lower() not in IMAGE_EXTENSIONS:
            return
        if not self.is_enabled():
            return

        session = self.tracker.get_active_session_snapshot()
        if not session:
            return

        key = str(src_path).lower()
        now = time.time()
        with self._lock:
            self._recent_files = {k: v for k, v in self._recent_files.items() if now - v < 10}
            if key in self._recent_files:
                return
            self._recent_files[key] = now

        threading.Thread(
            target=self._copy_when_ready,
            args=(src_path, session),
            daemon=True,
        ).start()

    def _copy_when_ready(self, src_path: Path, session: dict) -> None:
        ready = False
        last_size = -1
        for _ in range(20):
            try:
                if src_path.exists():
                    sz = src_path.stat().st_size
                    if sz > 0 and sz == last_size:
                        with open(src_path, "rb") as f:
                            f.read(16)
                        ready = True
                        break
                    last_size = sz
            except OSError:
                pass
            time.sleep(0.2)

        if not ready:
            return

        try:
            src_sz = src_path.stat().st_size
            if src_sz < 64 or src_sz > 25 * 1024 * 1024:
                logger.log("Screenshots", f"Skipped screenshot with invalid size ({src_sz} bytes)", "WARN")
                return
            if not _validate_image_bytes(src_path.read_bytes()):
                logger.log("Screenshots", f"Skipped non-image file: {src_path.name}", "WARN")
                return
        except OSError as exc:
            logger.log("Screenshots", f"Could not validate screenshot {src_path.name}: {exc}", "WARN")
            return

        game_id = session["gameId"]
        game_title = session["gameTitle"]
        dest_dir = self.storage.get_game_media_dir(game_id, create=True)
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        ext = src_path.suffix.lower()
        dest_name = f"{ts}_{uuid.uuid4().hex[:6]}{ext}"
        dest_path = dest_dir / dest_name

        with self.storage._lock:
            mode = self.storage.state.get("desktopSettings", {}).get("screenshotCopyMode", "copy")
        transferred = False
        last_exc: Optional[Exception] = None
        for attempt in range(5):
            try:
                shutil.copy2(str(src_path), str(dest_path))
                transferred = True
                break
            except (PermissionError, OSError) as exc:
                last_exc = exc
                time.sleep(0.3 * (attempt + 1))

        if not transferred:
            logger.log("Screenshots", f"Copy failed: {last_exc}", "WARN")
            return

        entry = {
            "id": f"m_{int(time.time() * 1000)}_{uuid.uuid4().hex[:6]}",
            "file": dest_name,
            "createdAt": datetime.now().isoformat(timespec="seconds"),
            "note": "",
            "sessionId": session.get("sessionId"),
        }
        if not self.storage.add_game_media(game_id, entry):
            try:
                if dest_path.is_file():
                    dest_path.unlink()
            except OSError:
                pass
            logger.log("Screenshots", f"Skipped screenshot for deleted/missing game {game_id}", "WARN")
            return

        if mode == "move":
            for attempt in range(3):
                try:
                    if src_path.is_file():
                        src_path.unlink()
                    break
                except OSError as exc:
                    if attempt == 2:
                        logger.log("Screenshots", f"Copied OK, could not remove source in move mode: {exc}", "WARN")
                    else:
                        time.sleep(0.25)

        logger.log("Screenshots", f"Captured ({mode}): {game_title} -> {dest_name}")

        if self.on_screenshot_saved:
            self.on_screenshot_saved(game_title, dest_name)
