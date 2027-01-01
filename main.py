import json
import sys
import threading
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import webview

from core.api import DesktopAPI
from core.hltb import HltbBatchRunner
from core.lan_sync import LanSyncServer
from core.logger import logger
from core.screenshots import ScreenshotWatcher
from core.storage import Storage
from core.tracker import ProcessTracker
from core.tray import TrayManager, send_windows_notification
from core.win_utils import (
    SingleInstanceManager,
    bring_window_to_front,
    find_own_hwnd,
    get_cursor_pos,
    get_monitor_work_area,
    get_monitor_work_area_for_point,
    get_win32_window_flags,
    get_window_rect,
    set_window_rect,
    set_window_rounded_corners,
    validate_window_geometry,
)

WINDOW_TITLE = "GameTracker PC"
MIN_WIN_W = 1020
MIN_WIN_H = 680
BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
WEB_DIR = BASE_DIR / "web"
APP_HTML = WEB_DIR / "app.html"
ICON_PNG = WEB_DIR / "icon.png"


class FramelessWindowController:
    """
    DPI-exact, taskbar-safe Windows frameless window controller for pywebview:
    - Custom work-area maximize (never covers Windows taskbar, multi-monitor aware)
    - Preserves maximized state across System Tray hide/show cycles
    - Native Win32 GetCursorPos + SetWindowPos drag & 8-direction edge resizing
    - Seamless drag-to-unmaximize & drag-to-top-edge snap-maximize
    - Windows 11 native DWM rounded corners & dark frame
    - Debounced geometry persistence on move/resize
    """

    def __init__(
        self,
        storage: Storage,
        initial_normal_rect: Tuple[Optional[int], Optional[int], int, int],
        initial_maximized: bool,
        on_quit: Any,
    ) -> None:
        self.storage = storage
        self.on_quit = on_quit
        self._lock = threading.RLock()
        self._window: Any = None
        self._hwnd: Optional[int] = None
        self._maximized: bool = bool(initial_maximized)
        self._normal_rect: Tuple[Optional[int], Optional[int], int, int] = initial_normal_rect
        self._drag: Optional[Dict[str, Any]] = None
        self._resize: Optional[Dict[str, Any]] = None
        self._save_timer: Optional[threading.Timer] = None
        self._demo_mode: bool = False

    def set_demo_mode(self, enabled: bool) -> None:
        with self._lock:
            self._demo_mode = bool(enabled)

    def attach(self, window: Any) -> None:
        with self._lock:
            self._window = window

    def _ensure_hwnd(self) -> Optional[int]:
        if self._hwnd:
            return self._hwnd
        hwnd = find_own_hwnd(WINDOW_TITLE)
        if hwnd:
            self._hwnd = hwnd
        return self._hwnd

    def _notify_ui_max_state(self) -> None:
        win = self._window
        if not win:
            return
        val = "true" if self._maximized else "false"
        try:
            win.evaluate_js(f"window.__gtOnWinStateChanged && window.__gtOnWinStateChanged({val});")
        except Exception:
            pass

    def _schedule_geometry_save(self) -> None:
        with self._lock:
            if self._save_timer:
                try:
                    self._save_timer.cancel()
                except Exception:
                    pass
            t = threading.Timer(0.6, self.save_geometry_now)
            t.daemon = True
            self._save_timer = t
            t.start()

    def cancel_timers(self) -> None:
        with self._lock:
            if self._save_timer:
                try:
                    self._save_timer.cancel()
                except Exception:
                    pass
                self._save_timer = None

    def save_geometry_now(self) -> None:
        with self._lock:
            if not self._window or self._drag or self._resize or self._demo_mode:
                return
            try:
                flags = get_win32_window_flags(WINDOW_TITLE)
                if flags["found"] and (not flags["visible"] or flags["minimized"]):
                    return
                if self._maximized:
                    nx, ny, nw, nh = self._normal_rect
                    self.storage.update_window_state(nx, ny, nw, nh, maximized=True)
                    return
                hwnd = self._ensure_hwnd()
                rect = get_window_rect(hwnd) if hwnd else None
                if rect:
                    x, y, w, h = rect
                else:
                    x = getattr(self._window, "x", None)
                    y = getattr(self._window, "y", None)
                    w = getattr(self._window, "width", 1440)
                    h = getattr(self._window, "height", 900)
                if x is not None and x <= -10000:
                    return
                if y is not None and y <= -10000:
                    return
                if w and h and w >= 500 and h >= 350:
                    self._normal_rect = (x, y, int(w), int(h))
                    self.storage.update_window_state(x, y, int(w), int(h), maximized=False)
            except Exception:
                pass

    def _apply_maximized_locked(self, point: Optional[Tuple[int, int]] = None) -> None:
        hwnd = self._ensure_hwnd()
        if hwnd:
            wa = get_monitor_work_area_for_point(point[0], point[1]) if point else get_monitor_work_area(hwnd)
            set_window_rounded_corners(hwnd, False)
            set_window_rect(hwnd, wa[0], wa[1], wa[2], wa[3])
        elif self._window:
            try:
                self._window.maximize()
            except Exception:
                pass
        self._maximized = True

    def _apply_normal_locked(self) -> None:
        nx, ny, nw, nh = self._normal_rect
        vx, vy, vw, vh = validate_window_geometry(nx, ny, nw, nh)
        hwnd = self._ensure_hwnd()
        if hwnd:
            if vx is None or vy is None:
                wa = get_monitor_work_area(hwnd)
                vx = wa[0] + max(0, (wa[2] - vw) // 2)
                vy = wa[1] + max(0, (wa[3] - vh) // 2)
            set_window_rounded_corners(hwnd, True)
            set_window_rect(hwnd, vx, vy, vw, vh)
            self._normal_rect = (vx, vy, vw, vh)
        elif self._window:
            try:
                self._window.restore()
            except Exception:
                pass
        self._maximized = False

    def on_loaded(self, start_minimized: bool) -> None:
        with self._lock:
            hwnd = self._ensure_hwnd()
            if start_minimized:
                return
            if self._maximized:
                self._apply_maximized_locked()
            elif hwnd:
                set_window_rounded_corners(hwnd, True)
                rect = get_window_rect(hwnd)
                if rect and rect[2] >= 500 and rect[3] >= 350:
                    self._normal_rect = rect
            self._notify_ui_max_state()

    def show_window(self) -> None:
        with self._lock:
            win = self._window
            if not win:
                return
            try:
                win.show()
                flags = get_win32_window_flags(WINDOW_TITLE)
                if flags.get("minimized"):
                    win.restore()
                hwnd = self._ensure_hwnd()
                if self._maximized:
                    self._apply_maximized_locked()
                elif hwnd:
                    set_window_rounded_corners(hwnd, True)
                bring_window_to_front(WINDOW_TITLE)
                self._notify_ui_max_state()
            except Exception:
                pass

    def get_state(self) -> Dict[str, Any]:
        with self._lock:
            return {"ok": True, "maximized": self._maximized, "frameless": True}

    def minimize(self) -> Dict[str, Any]:
        with self._lock:
            if self._window:
                try:
                    self._window.minimize()
                except Exception:
                    pass
            return {"ok": True}

    def toggle_maximize(self) -> Dict[str, Any]:
        with self._lock:
            if not self._window:
                return {"ok": False, "maximized": self._maximized}
            if self._maximized:
                self._apply_normal_locked()
            else:
                hwnd = self._ensure_hwnd()
                rect = get_window_rect(hwnd) if hwnd else None
                if rect and rect[2] >= 500 and rect[3] >= 350:
                    self._normal_rect = rect
                self._apply_maximized_locked()
            self._notify_ui_max_state()
            self._schedule_geometry_save()
            return {"ok": True, "maximized": self._maximized}

    def close(self) -> Dict[str, Any]:
        self.save_geometry_now()
        with self.storage._lock:
            min_to_tray = bool(self.storage.state.get("desktopSettings", {}).get("minimizeToTrayOnClose", False))
        if min_to_tray and self._window:
            try:
                self._window.hide()
                return {"ok": True, "hidden": True}
            except Exception:
                pass
        if self.on_quit:
            self.on_quit()
        return {"ok": True, "hidden": False}

    def begin_drag(self) -> Dict[str, Any]:
        with self._lock:
            hwnd = self._ensure_hwnd()
            cur = get_cursor_pos()
            rect = get_window_rect(hwnd) if hwnd else None
            if not hwnd or not cur or not rect:
                return {"ok": False}
            self._resize = None
            self._drag = {
                "hwnd": hwnd,
                "cx0": cur[0],
                "cy0": cur[1],
                "x0": rect[0],
                "y0": rect[1],
                "w0": rect[2],
                "h0": rect[3],
                "wasMax": self._maximized,
            }
            return {"ok": True}

    def update_drag(self) -> Dict[str, Any]:
        with self._lock:
            d = self._drag
            if not d:
                return {"ok": False}
            cur = get_cursor_pos()
            if not cur:
                return {"ok": False}
            dx = cur[0] - d["cx0"]
            dy = cur[1] - d["cy0"]
            if d["wasMax"]:
                if abs(dx) < 8 and abs(dy) < 8:
                    return {"ok": True, "maximized": True}
                _, _, nw, nh = validate_window_geometry(None, None, self._normal_rect[2], self._normal_rect[3])
                ratio = max(0.15, min(0.85, (cur[0] - d["x0"]) / max(1, d["w0"])))
                nx = int(cur[0] - ratio * nw)
                ny = int(cur[1] - 24)
                set_window_rounded_corners(d["hwnd"], True)
                set_window_rect(d["hwnd"], nx, ny, nw, nh)
                self._maximized = False
                self._normal_rect = (nx, ny, nw, nh)
                d["wasMax"] = False
                d["cx0"] = cur[0]
                d["cy0"] = cur[1]
                d["x0"] = nx
                d["y0"] = ny
                d["w0"] = nw
                d["h0"] = nh
                self._notify_ui_max_state()
                return {"ok": True, "maximized": False}

            nx = d["x0"] + dx
            ny = d["y0"] + dy
            set_window_rect(d["hwnd"], nx, ny, d["w0"], d["h0"])
            self._normal_rect = (nx, ny, d["w0"], d["h0"])
            return {"ok": True, "maximized": False}

    def end_drag(self) -> Dict[str, Any]:
        with self._lock:
            d = self._drag
            self._drag = None
            if not d:
                return {"ok": True, "maximized": self._maximized}
            cur = get_cursor_pos()
            if cur and not self._maximized:
                wa = get_monitor_work_area_for_point(cur[0], cur[1])
                if cur[1] <= wa[1] + 4 and (abs(cur[0] - d["cx0"]) > 6 or abs(cur[1] - d["cy0"]) > 6):
                    self._apply_maximized_locked(point=cur)
                    self._notify_ui_max_state()
            self._schedule_geometry_save()
            return {"ok": True, "maximized": self._maximized}

    def begin_resize(self, edge: str) -> Dict[str, Any]:
        with self._lock:
            if self._maximized:
                return {"ok": False}
            clean_edge = str(edge or "").strip().lower()
            if clean_edge not in ("n", "s", "e", "w", "ne", "nw", "se", "sw"):
                return {"ok": False}
            hwnd = self._ensure_hwnd()
            cur = get_cursor_pos()
            rect = get_window_rect(hwnd) if hwnd else None
            if not hwnd or not cur or not rect:
                return {"ok": False}
            self._drag = None
            self._resize = {
                "hwnd": hwnd,
                "edge": clean_edge,
                "cx0": cur[0],
                "cy0": cur[1],
                "x0": rect[0],
                "y0": rect[1],
                "w0": rect[2],
                "h0": rect[3],
            }
            return {"ok": True}

    def update_resize(self) -> Dict[str, Any]:
        with self._lock:
            r = self._resize
            if not r:
                return {"ok": False}
            cur = get_cursor_pos()
            if not cur:
                return {"ok": False}
            dx = cur[0] - r["cx0"]
            dy = cur[1] - r["cy0"]
            edge = r["edge"]
            nx, ny, nw, nh = r["x0"], r["y0"], r["w0"], r["h0"]
            if "e" in edge:
                nw = max(MIN_WIN_W, r["w0"] + dx)
            if "s" in edge:
                nh = max(MIN_WIN_H, r["h0"] + dy)
            if "w" in edge:
                max_dx = r["w0"] - MIN_WIN_W
                cdx = min(dx, max_dx)
                nx = r["x0"] + cdx
                nw = r["w0"] - cdx
            if "n" in edge:
                max_dy = r["h0"] - MIN_WIN_H
                cdy = min(dy, max_dy)
                ny = r["y0"] + cdy
                nh = r["h0"] - cdy
            set_window_rect(r["hwnd"], nx, ny, nw, nh)
            self._normal_rect = (nx, ny, nw, nh)
            return {"ok": True}

    def end_resize(self) -> Dict[str, Any]:
        with self._lock:
            self._resize = None
            self._schedule_geometry_save()
            return {"ok": True}


def main() -> None:
    window_ref: Dict[str, Any] = {"win": None}
    tray_ref: Dict[str, Any] = {"tray": None}
    ctrl_ref: Dict[str, Optional[FramelessWindowController]] = {"ctrl": None}

    def refresh_tray() -> None:
        t = tray_ref["tray"]
        if t:
            t.refresh()

    def show_window() -> None:
        ctrl = ctrl_ref["ctrl"]
        if ctrl:
            ctrl.show_window()

    single_instance = SingleInstanceManager(on_wake=show_window)
    if not single_instance.acquire_or_wake():
        sys.exit(0)

    storage = Storage()
    quitting = {"flag": False}
    quit_lock = threading.Lock()

    def _get_lang() -> str:
        with storage._lock:
            return str(storage.state.get("lang", "en"))

    def _get_ds_snap() -> Dict[str, Any]:
        with storage._lock:
            raw = storage.state.get("desktopSettings", {})
            return dict(raw) if isinstance(raw, dict) else {}

    def notify_ui_state_changed(reason: str = "update") -> None:
        refresh_tray()
        win = window_ref["win"]
        if win:
            try:
                js_reason = json.dumps(str(reason))
                win.evaluate_js(f"window.__gtOnBackendStateChanged && window.__gtOnBackendStateChanged({js_reason});")
            except Exception:
                pass

    def on_session_saved(game_title: str, duration_min: int, total_hours: float) -> None:
        if _get_ds_snap().get("notificationsEnabled", True):
            is_de = _get_lang() == "de"
            send_windows_notification(
                "Session gespeichert" if is_de else "Session Saved",
                f"+{duration_min} Min. in {game_title} (Gesamt: {total_hours:.1f} h)" if is_de
                else f"+{duration_min} min in {game_title} (Total: {total_hours:.1f} h)",
            )

    def on_screenshot_saved(game_title: str, filename: str) -> None:
        ds = _get_ds_snap()
        if ds.get("notificationsEnabled", True) and ds.get("notifyOnScreenshot", True):
            is_de = _get_lang() == "de"
            send_windows_notification(
                "Screenshot gespeichert" if is_de else "Screenshot Saved",
                f"📸 {game_title} ({filename})",
            )
        win = window_ref["win"]
        if win:
            try:
                win.evaluate_js("window.__gtOnMediaUpdated && window.__gtOnMediaUpdated();")
            except Exception:
                pass

    def on_lan_import_done(res: dict) -> None:
        if _get_ds_snap().get("notificationsEnabled", True):
            is_de = _get_lang() == "de"
            send_windows_notification(
                "WLAN-Sync abgeschlossen" if is_de else "Wi-Fi Sync Complete",
                f"+{res.get('added', 0)} neu, {res.get('updated', 0)} aktualisiert" if is_de
                else f"+{res.get('added', 0)} added, {res.get('updated', 0)} updated",
            )
        notify_ui_state_changed("lan_imported")

    tracker = ProcessTracker(
        storage=storage,
        on_session_saved=on_session_saved,
        on_state_changed=notify_ui_state_changed,
    )
    screenshots = ScreenshotWatcher(
        storage=storage,
        tracker=tracker,
        on_screenshot_saved=on_screenshot_saved,
    )
    lan_sync = LanSyncServer(
        storage=storage,
        on_import_done=on_lan_import_done,
    )
    hltb_batch = HltbBatchRunner(
        storage=storage,
        on_done=lambda: notify_ui_state_changed("hltb_batch"),
    )

    def _shutdown_services() -> None:
        logger.log("Main", "Shutting down GameTracker PC")
        ctrl = ctrl_ref["ctrl"]
        if ctrl:
            ctrl.cancel_timers()
        hltb_batch.stop()
        lan_sync.stop()
        screenshots.stop()
        tracker.stop(shutting_down=True)
        if _get_ds_snap().get("autoBackupEnabled", True):
            storage.create_auto_backup(reason="exit", only_if_dirty=True)
        tray.stop()
        single_instance.release()

    def quit_app() -> None:
        with quit_lock:
            if quitting["flag"]:
                return
            quitting["flag"] = True
        ctrl = ctrl_ref["ctrl"]
        if ctrl:
            ctrl.save_geometry_now()
        _shutdown_services()
        win = window_ref["win"]
        if win:
            try:
                win.destroy()
            except Exception:
                pass

    ds = _get_ds_snap()
    ws = ds.get("windowState") if isinstance(ds.get("windowState"), dict) else {}
    wx, wy, ww, wh = validate_window_geometry(
        ws.get("x"),
        ws.get("y"),
        ws.get("width", 1440),
        ws.get("height", 900),
    )
    was_maximized = bool(ws.get("maximized", False))
    start_minimized = bool(ds.get("startMinimized", False))

    def quit_app_async() -> None:
        threading.Thread(target=quit_app, name="QuitApp", daemon=True).start()

    win_ctrl = FramelessWindowController(
        storage=storage,
        initial_normal_rect=(wx, wy, ww, wh),
        initial_maximized=was_maximized,
        on_quit=quit_app_async,
    )
    ctrl_ref["ctrl"] = win_ctrl

    api = DesktopAPI(
        storage=storage,
        tracker=tracker,
        screenshots=screenshots,
        lan_sync=lan_sync,
        hltb_batch=hltb_batch,
        on_quit=quit_app,
        on_state_changed=notify_ui_state_changed,
        on_tray_refresh=refresh_tray,
        window_controller=win_ctrl,
    )

    def _tray_toggle_pause() -> bool:
        p = tracker.toggle_pause()
        notify_ui_state_changed("tracker_paused")
        return p

    def _build_tray_tooltip() -> str:
        is_de = _get_lang() == "de"
        if tracker.paused:
            return "GameTracker PC — Pausiert" if is_de else "GameTracker PC — Paused"
        snap = tracker.get_active_session_snapshot(include_grace=True)
        if snap and snap.get("gameTitle"):
            if snap.get("inGrace"):
                lbl = "Crash-Puffer" if is_de else "Crash Grace"
                return f"GameTracker PC — {lbl}: {snap['gameTitle']}"
            return f"GameTracker PC — LIVE: {snap['gameTitle']}"
        return "GameTracker PC"

    tray = TrayManager(
        icon_path=ICON_PNG if ICON_PNG.exists() else None,
        on_show=show_window,
        on_toggle_pause=_tray_toggle_pause,
        on_open_data=api.open_data_folder,
        on_quit=quit_app,
        is_paused_fn=lambda: tracker.paused,
        get_lang_fn=_get_lang,
        get_tooltip_fn=_build_tray_tooltip,
    )
    tray_ref["tray"] = tray

    win_kwargs: Dict[str, Any] = {
        "title": WINDOW_TITLE,
        "url": APP_HTML.as_uri(),
        "js_api": api,
        "width": ww,
        "height": wh,
        "min_size": (MIN_WIN_W, MIN_WIN_H),
        "background_color": "#0f1218",
        "frameless": True,
        "easy_drag": False,
        "resizable": True,
        "hidden": start_minimized,
    }
    if wx is not None and wy is not None:
        win_kwargs["x"] = wx
        win_kwargs["y"] = wy

    window = webview.create_window(**win_kwargs)
    window_ref["win"] = window
    win_ctrl.attach(window)
    api.attach_window(window)

    def on_closing() -> bool:
        with quit_lock:
            if quitting["flag"]:
                return True
        win_ctrl.save_geometry_now()
        if _get_ds_snap().get("minimizeToTrayOnClose", False):
            window.hide()
            return False
        with quit_lock:
            if quitting["flag"]:
                return True
            quitting["flag"] = True
        _shutdown_services()
        return True

    def on_loaded() -> None:
        win_ctrl.on_loaded(start_minimized=start_minimized)

    def on_geom_event(*_args: Any) -> None:
        win_ctrl._schedule_geometry_save()

    window.events.closing += on_closing
    window.events.loaded += on_loaded
    try:
        window.events.resized += on_geom_event
        window.events.moved += on_geom_event
    except Exception:
        pass

    tracker.start()
    screenshots.start()
    tray.start()
    try:
        webview.start(debug=False)
    finally:
        need_shutdown = False
        with quit_lock:
            if not quitting["flag"]:
                quitting["flag"] = True
                need_shutdown = True
        if need_shutdown:
            _shutdown_services()
        else:
            lan_sync.stop()
            single_instance.release()


if __name__ == "__main__":
    main()
