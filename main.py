import json
import sys
from pathlib import Path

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
    get_win32_window_flags,
    validate_window_geometry,
)

WINDOW_TITLE = "GameTracker PC"
BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
WEB_DIR = BASE_DIR / "web"
APP_HTML = WEB_DIR / "app.html"
ICON_PNG = WEB_DIR / "icon.png"


def main() -> None:
    window_ref = {"win": None}
    tray_ref = {"tray": None}
    pending_maximize = {"flag": False}

    def refresh_tray() -> None:
        t = tray_ref["tray"]
        if t:
            t.refresh()

    def show_window() -> None:
        win = window_ref["win"]
        if win:
            try:
                win.show()
                win.restore()
                if pending_maximize["flag"]:
                    pending_maximize["flag"] = False
                    try:
                        win.maximize()
                    except Exception:
                        pass
                bring_window_to_front(WINDOW_TITLE)
            except Exception:
                pass

    single_instance = SingleInstanceManager(on_wake=show_window)
    if not single_instance.acquire_or_wake():
        sys.exit(0)

    storage = Storage()
    quitting = {"flag": False}

    def save_window_geometry() -> None:
        win = window_ref["win"]
        if not win:
            return
        try:
            flags = get_win32_window_flags(WINDOW_TITLE)
            if flags["found"] and (not flags["visible"] or flags["minimized"]):
                return
            x = getattr(win, "x", None)
            y = getattr(win, "y", None)
            w = getattr(win, "width", 1440)
            h = getattr(win, "height", 900)
            if x is not None and x <= -10000:
                return
            if y is not None and y <= -10000:
                return
            if w and h and w >= 500 and h >= 350:
                storage.update_window_state(x, y, w, h, maximized=flags["maximized"])
        except Exception:
            pass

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
        if storage.state.get("desktopSettings", {}).get("notificationsEnabled", True):
            is_de = storage.state.get("lang", "en") == "de"
            send_windows_notification(
                "Session gespeichert" if is_de else "Session Saved",
                f"+{duration_min} Min. in {game_title} (Gesamt: {total_hours:.1f} h)" if is_de
                else f"+{duration_min} min in {game_title} (Total: {total_hours:.1f} h)",
            )

    def on_screenshot_saved(game_title: str, filename: str) -> None:
        ds = storage.state.get("desktopSettings", {})
        if ds.get("notificationsEnabled", True) and ds.get("notifyOnScreenshot", True):
            is_de = storage.state.get("lang", "en") == "de"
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
        if storage.state.get("desktopSettings", {}).get("notificationsEnabled", True):
            is_de = storage.state.get("lang", "en") == "de"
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
        hltb_batch.stop()
        lan_sync.stop()
        screenshots.stop()
        tracker.stop(shutting_down=True)
        if storage.state.get("desktopSettings", {}).get("autoBackupEnabled", True):
            storage.create_auto_backup(reason="exit", only_if_dirty=True)
        tray.stop()
        single_instance.release()

    def quit_app() -> None:
        if quitting["flag"]:
            return
        quitting["flag"] = True
        save_window_geometry()
        _shutdown_services()
        win = window_ref["win"]
        if win:
            try:
                win.destroy()
            except Exception:
                pass

    api = DesktopAPI(
        storage=storage,
        tracker=tracker,
        screenshots=screenshots,
        lan_sync=lan_sync,
        hltb_batch=hltb_batch,
        on_quit=quit_app,
        on_state_changed=notify_ui_state_changed,
        on_tray_refresh=refresh_tray,
    )

    def _tray_toggle_pause() -> bool:
        p = tracker.toggle_pause()
        notify_ui_state_changed("tracker_paused")
        return p

    def _build_tray_tooltip() -> str:
        is_de = storage.state.get("lang", "en") == "de"
        if tracker.paused:
            return "GameTracker PC — Pausiert" if is_de else "GameTracker PC — Paused"
        snap = tracker.get_active_session_snapshot()
        if snap and snap.get("gameTitle"):
            return f"GameTracker PC — LIVE: {snap['gameTitle']}"
        return "GameTracker PC"

    tray = TrayManager(
        icon_path=ICON_PNG if ICON_PNG.exists() else None,
        on_show=show_window,
        on_toggle_pause=_tray_toggle_pause,
        on_open_data=api.open_data_folder,
        on_quit=quit_app,
        is_paused_fn=lambda: tracker.paused,
        get_lang_fn=lambda: storage.state.get("lang", "en"),
        get_tooltip_fn=_build_tray_tooltip,
    )
    tray_ref["tray"] = tray

    ds = storage.state.get("desktopSettings", {})
    ws = ds.get("windowState") if isinstance(ds.get("windowState"), dict) else {}
    wx, wy, ww, wh = validate_window_geometry(
        ws.get("x"),
        ws.get("y"),
        ws.get("width", 1440),
        ws.get("height", 900),
    )
    was_maximized = bool(ws.get("maximized", False))

    win_kwargs = {
        "title": WINDOW_TITLE,
        "url": APP_HTML.as_uri(),
        "js_api": api,
        "width": ww,
        "height": wh,
        "min_size": (1020, 680),
        "background_color": "#0f1218",
        "hidden": bool(ds.get("startMinimized", False)),
    }
    if wx is not None and wy is not None:
        win_kwargs["x"] = wx
        win_kwargs["y"] = wy

    window = webview.create_window(**win_kwargs)
    window_ref["win"] = window
    api.attach_window(window)

    def on_closing() -> bool:
        if quitting["flag"]:
            return True
        save_window_geometry()
        if storage.state.get("desktopSettings", {}).get("minimizeToTrayOnClose", True):
            window.hide()
            return False
        quitting["flag"] = True
        _shutdown_services()
        return True

    if was_maximized and ds.get("startMinimized", False):
        pending_maximize["flag"] = True

    def on_loaded() -> None:
        if was_maximized and not ds.get("startMinimized", False):
            try:
                window.maximize()
            except Exception:
                pass

    window.events.closing += on_closing
    window.events.loaded += on_loaded

    tracker.start()
    screenshots.start()
    tray.start()
    try:
        webview.start(debug=False)
    finally:
        if not quitting["flag"]:
            quitting["flag"] = True
            _shutdown_services()
        else:
            lan_sync.stop()
            single_instance.release()


if __name__ == "__main__":
    main()
