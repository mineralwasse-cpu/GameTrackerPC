import base64
import json
import os
import sys
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

import webview

from core.hltb import HltbBatchRunner, fetch_estimated_hours
from core.lan_sync import LanSyncServer
from core.logger import logger
from core.scanner import scan_pc_games
from core.screenshots import ScreenshotWatcher
from core.storage import Storage
from core.tracker import ProcessTracker
from core.win_utils import (
    copy_image_to_clipboard,
    get_autostart_enabled,
    get_windows_screenshots_dir,
    open_external_url,
    open_in_explorer,
    set_autostart_enabled,
)

APP_VERSION = "8.5.1 (Rado Glass Edition)"


def _wv_dialog(kind: str) -> Any:
    """Compatible with both pywebview 5.x (*_DIALOG) and 6.x (FileDialog.*)."""
    fd = getattr(webview, "FileDialog", None)
    if fd is not None and hasattr(fd, kind):
        return getattr(fd, kind)
    return getattr(webview, f"{kind}_DIALOG", None)


class DesktopAPI:
    """Complete pywebview JS bridge exposed as window.pywebview.api."""

    def __init__(
        self,
        storage: Storage,
        tracker: ProcessTracker,
        screenshots: ScreenshotWatcher,
        lan_sync: LanSyncServer,
        hltb_batch: Optional[HltbBatchRunner] = None,
        on_quit: Optional[Callable[[], None]] = None,
        on_state_changed: Optional[Callable[[str], None]] = None,
        on_tray_refresh: Optional[Callable[[], None]] = None,
        window_controller: Optional[Any] = None,
    ) -> None:
        self.storage = storage
        self.tracker = tracker
        self.screenshots = screenshots
        self.lan_sync = lan_sync
        self.hltb_batch = hltb_batch or HltbBatchRunner(storage, on_done=lambda: on_state_changed("hltb_batch") if on_state_changed else None)
        self._on_quit = on_quit
        self._on_state_changed = on_state_changed
        self._on_tray_refresh = on_tray_refresh
        self._win_ctrl = window_controller
        self._demo_mode = False
        self._window = None

    def attach_window(self, window) -> None:
        self._window = window

    # -------- State & Game CRUD --------
    def get_state(self) -> Dict[str, Any]:
        return self.storage.get_state_for_ui()

    def _demo_blocked(self) -> Dict[str, Any]:
        return {
            "ok": False,
            "demoBlocked": True,
            "error": "Disabled in Demo Mode — your real database is protected.",
        }

    def set_demo_mode(self, enabled: bool) -> Dict[str, Any]:
        """Toggles RAM-only Demo Mode write-protection lock. Never persisted to disk."""
        self._demo_mode = bool(enabled)
        if self._demo_mode:
            try:
                self.hltb_batch.stop()
            except Exception:
                pass
            try:
                self.lan_sync.stop()
            except Exception:
                pass
        if self._win_ctrl and hasattr(self._win_ctrl, "set_demo_mode"):
            self._win_ctrl.set_demo_mode(self._demo_mode)
        return {"ok": True, "demoMode": self._demo_mode}

    def upsert_game(self, game_data: Dict[str, Any]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        is_new = not bool(game_data.get("id")) if isinstance(game_data, dict) else False
        res = self.storage.upsert_game(game_data)
        if res.get("ok"):
            g = res.get("game") or {}
            gid = g.get("id")
            with self.storage._lock:
                cover_cache_on = bool(self.storage.state.get("desktopSettings", {}).get("coverCacheEnabled", True))
                rawg_key_snap = str(self.storage.state.get("rawgKey") or "")
            if gid and cover_cache_on:
                if str(g.get("cover") or "").startswith(("http://", "https://")):
                    def _cache_cov():
                        cres = self.storage.cache_game_cover(gid, False)
                        if cres.get("ok") and not cres.get("cached") and self._on_state_changed:
                            self._on_state_changed("cover_cached")

                    threading.Thread(target=_cache_cov, daemon=True).start()
            # Auto-fetch HLTB (Main+Extras) with RAWG fallback when adding a new game without estimatedHours
            if is_new and gid and not g.get("estimatedHours") and g.get("title"):
                title = g["title"]
                rawg_key = rawg_key_snap

                def _auto_hltb():
                    with self.storage._lock:
                        metric = str(self.storage.state.get("desktopSettings", {}).get("hltbMetric") or "main_extra")
                    hres = fetch_estimated_hours(title, rawg_key=rawg_key, metric=metric)
                    if hres.get("ok") and hres.get("hours"):
                        if self.storage.set_hltb_result_if_missing(gid, float(hres["hours"]), hres.get("hltbData")):
                            logger.log("HLTB", f"Auto-filled {title}: {hres['hours']}h ({hres['source']})")
                            if self._on_state_changed:
                                self._on_state_changed("hltb_auto")

                threading.Thread(target=_auto_hltb, name="AutoHLTB", daemon=True).start()
        return res

    # -------- HLTB Hybrid Lookup (Main + Extras -> RAWG Fallback) --------
    def fetch_hltb_single(self, title: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        with self.storage._lock:
            rawg_key = str(self.storage.state.get("rawgKey") or "")
            metric = str(self.storage.state.get("desktopSettings", {}).get("hltbMetric") or "main_extra")
        return fetch_estimated_hours(title, rawg_key=rawg_key, metric=metric)

    def start_hltb_batch(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.hltb_batch.start()

    def get_hltb_batch_status(self) -> Dict[str, Any]:
        return self.hltb_batch.get_status()

    def stop_hltb_batch(self) -> Dict[str, Any]:
        return self.hltb_batch.stop()

    def patch_game(self, game_id: str, patch: Dict[str, Any]) -> Dict[str, Any]:
        """Atomically applies a partial patch to an existing game and caches any newly added online cover."""
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.patch_game(game_id, patch)
        if res.get("ok"):
            g = res.get("game") or {}
            gid = g.get("id")
            with self.storage._lock:
                cc_on = bool(self.storage.state.get("desktopSettings", {}).get("coverCacheEnabled", True))
            if gid and "cover" in (patch or {}) and cc_on:
                if str(g.get("cover") or "").startswith(("http://", "https://")):
                    def _cache_cov():
                        cres = self.storage.cache_game_cover(gid, False)
                        if cres.get("ok") and not cres.get("cached") and self._on_state_changed:
                            self._on_state_changed("cover_cached")

                    threading.Thread(target=_cache_cov, daemon=True).start()
        return res

    def delete_games(self, game_ids: List[str]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        self.tracker.discard_sessions_for_games(game_ids)
        return self.storage.delete_games(game_ids)

    def batch_update_games(self, game_ids: List[str], updates: Dict[str, Any]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.batch_update_games(game_ids, updates)

    def restore_undo(self, token: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.restore_undo(token)
        if res.get("ok") and self._on_state_changed:
            self._on_state_changed("undo_restored")
        return res

    def update_app_prefs(self, partial: Dict[str, Any]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.update_app_prefs(partial)
        if isinstance(partial, dict) and "lang" in partial and self._on_tray_refresh:
            self._on_tray_refresh()
        return res

    def reset_database(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        self.tracker.reset_active_session(discard=True)
        return self.storage.reset_database()

    # -------- Cover Cache --------
    def cache_game_cover(self, game_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.cache_game_cover(game_id, force=False)

    def cache_all_covers(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.cache_all_covers()

    def get_cover_cache_info(self) -> Dict[str, Any]:
        return self.storage.get_cover_cache_info()

    def clear_cover_cache(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.clear_cover_cache()

    def reset_settings_only(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.reset_settings_only()
        set_autostart_enabled(False)
        self.screenshots.restart()
        if self._on_tray_refresh:
            self._on_tray_refresh()
        return res

    # -------- Tracking & Console Stopwatch --------
    def get_tracker_status(self) -> Dict[str, Any]:
        st = self.tracker.get_status()
        st["screenshots"] = self.screenshots.get_status()
        with self.storage._lock:
            ds = self.storage.state.get("desktopSettings", {})
            st["totalMediaCount"] = sum(
                len(g.get("media", [])) for g in self.storage.state.get("games", [])
            )
            auto_bk_en = bool(ds.get("autoBackupEnabled", True))
            last_web_exp = str(ds.get("lastWebExportAt") or "")
        st["storage"] = self.storage.get_storage_info()
        binfo = self.storage.get_backup_info()
        st["backups"] = {
            "enabled": auto_bk_en,
            "count": binfo["count"],
            "totalMB": binfo["totalMB"],
            "lastBackupAt": binfo["lastBackupAt"],
        }
        st["lanSync"] = self.lan_sync.get_status()
        st["lastWebExportAt"] = last_web_exp
        return st

    def toggle_tracking(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        paused = self.tracker.toggle_pause()
        if self._on_tray_refresh:
            self._on_tray_refresh()
        return {"paused": paused}

    def finalize_grace_session(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.tracker.finalize_grace_now()
        if self._on_tray_refresh:
            self._on_tray_refresh()
        return res

    def start_manual_timer(self, game_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.tracker.start_manual_timer(game_id)

    def stop_manual_timer(self, save: bool = True, note: str = "") -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.tracker.stop_manual_timer(save=bool(save), note=str(note or ""))

    def get_running_processes_detailed(self) -> Dict[str, Any]:
        return self.tracker.list_running_processes_detailed()

    def set_game_exes(self, game_id: str, exe_names: List[str]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        ok = self.storage.set_game_exes(game_id, exe_names)
        return {"ok": ok}

    # -------- Multi-Launcher Scanner (On-Demand) --------
    def scan_pc_games(self, custom_folder: str = "") -> Dict[str, Any]:
        with self.storage._lock:
            games_snap = [dict(g) for g in self.storage.state.get("games", [])]
        return scan_pc_games(games_snap, custom_folder=custom_folder)

    def apply_scanner_links(self, links: List[Dict[str, Any]]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        linked = 0
        added_games = 0
        newly_added: List[Dict[str, str]] = []
        for item in (links or []):
            action = item.get("action")
            exe = str(item.get("exe") or "").strip()
            if not exe:
                continue
            if action == "link" and item.get("gameId"):
                gid = item["gameId"]
                with self.storage._lock:
                    game = next((g for g in self.storage.state.get("games", []) if g.get("id") == gid), None)
                    cur = list(game.get("exeNames") or []) if game else None
                if cur is not None:
                    if exe.lower() not in {x.lower() for x in cur}:
                        cur.append(exe)
                        self.storage.set_game_exes(gid, cur, defer_save=True)
                        linked += 1
            elif action == "add":
                res = self.storage.upsert_game({
                    "title": item.get("title") or "Untitled",
                    "status": "Backlog",
                    "copies": [{"platform": item.get("launcher") or "Unknown", "price": 0}],
                    "exeNames": [exe],
                }, defer_save=True)
                if res.get("ok"):
                    added_games += 1
                    ag = res.get("game") or {}
                    if ag.get("id") and ag.get("title"):
                        newly_added.append({"id": ag["id"], "title": ag["title"]})
        if linked > 0 or added_games > 0:
            self.storage.save()
        if newly_added:
            def _auto_hltb_added():
                import time as _t
                with self.storage._lock:
                    rawg_key = str(self.storage.state.get("rawgKey") or "")
                any_upd = False
                consec_net_err = 0
                for entry in newly_added[:25]:
                    with self.storage._lock:
                        metric = str(self.storage.state.get("desktopSettings", {}).get("hltbMetric") or "main_extra")
                    hres = fetch_estimated_hours(entry["title"], rawg_key=rawg_key, metric=metric)
                    if hres.get("ok") and hres.get("hours"):
                        consec_net_err = 0
                        if self.storage.set_hltb_result_if_missing(
                            entry["id"], float(hres["hours"]), hres.get("hltbData"), defer_save=True
                        ):
                            any_upd = True
                    elif hres.get("networkError"):
                        consec_net_err += 1
                        if consec_net_err >= 3:
                            break
                    else:
                        consec_net_err = 0
                    _t.sleep(0.35)
                if any_upd:
                    self.storage.save()
                    if self._on_state_changed:
                        self._on_state_changed("hltb_auto")

            threading.Thread(target=_auto_hltb_added, name="ScannerAutoHLTB", daemon=True).start()
        return {"ok": True, "linked": linked, "addedGames": added_games}

    # -------- Sessions --------
    def add_manual_session(self, game_id: str, start_iso: str, duration_min: int, note: str = "") -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.add_manual_session(game_id, start_iso, duration_min, note=note)
        if res.get("ok") and self._on_state_changed:
            self._on_state_changed("session_edited")
        return res

    def update_session(
        self,
        session_id: str,
        start_iso: str,
        duration_min: int,
        game_id: Optional[str] = None,
        note: Optional[str] = None,
    ) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.update_session(session_id, start_iso, duration_min, game_id=game_id, note=note)
        if res.get("ok") and self._on_state_changed:
            self._on_state_changed("session_edited")
        return res

    def update_session_note(self, session_id: str, note: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.update_session_note(session_id, note)

    def delete_session(self, session_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        res = self.storage.delete_session(session_id)
        if res.get("ok") and self._on_state_changed:
            self._on_state_changed("session_edited")
        return res

    # -------- Desktop Settings & Storage --------
    def get_desktop_settings(self) -> Dict[str, Any]:
        with self.storage._lock:
            raw_ds = self.storage.state.get("desktopSettings")
            ds = dict(raw_ds) if isinstance(raw_ds, dict) else {}
            default_bdir = str(self.storage.data_dir / "backups")
        ds["autostartEnabled"] = get_autostart_enabled()
        auto_dir = get_windows_screenshots_dir()
        ds["detectedScreenshotDir"] = str(auto_dir) if auto_dir else ""
        ds["defaultBackupDir"] = default_bdir
        ds["storageInfo"] = self.storage.get_storage_info()
        ds["backupInfo"] = self.storage.get_backup_info()
        ds["coverCacheInfo"] = self.storage.get_cover_cache_info()
        return ds

    def save_desktop_settings(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not isinstance(payload, dict):
            return {"ok": False}
        if "autostartEnabled" in payload:
            desired_as = bool(payload["autostartEnabled"])
            if desired_as != get_autostart_enabled():
                set_autostart_enabled(desired_as)

        with self.storage._lock:
            prev_ds = self.storage.state.get("desktopSettings", {})
            prev_dir = prev_ds.get("customScreenshotDir", "")
            prev_watch = bool(prev_ds.get("screenshotWatchEnabled", True))

        updated = self.storage.update_desktop_settings(payload)
        if (
            updated.get("customScreenshotDir", "") != prev_dir
            or bool(updated.get("screenshotWatchEnabled", True)) != prev_watch
        ):
            self.screenshots.restart()
        return {"ok": True, "settings": updated}

    def switch_storage_location(self, mode: str, custom_dir: str = "", copy_data: bool = True) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        self.tracker.reset_active_session(discard=True)
        res = self.storage.switch_storage_location(mode, custom_dir=custom_dir, copy_data=bool(copy_data))
        if res.get("ok"):
            self.screenshots.restart()
            if self._on_state_changed:
                self._on_state_changed("storage_switched")
        return res

    # -------- Backups & Health Check --------
    def get_backup_info(self) -> Dict[str, Any]:
        return self.storage.get_backup_info(force=True)

    def trigger_manual_backup(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.create_auto_backup(reason="manual")

    def cleanup_backups(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        deleted = self.storage.enforce_backup_limits()
        return {"ok": True, "deleted": deleted, "stats": self.storage.get_backup_info()}

    def restore_backup(self, filename: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        self.tracker.reset_active_session(discard=True)
        res = self.storage.restore_backup(filename)
        if res.get("ok"):
            self.screenshots.restart()
            if self._on_state_changed:
                self._on_state_changed("backup_restored")
        return res

    def run_health_check(self) -> Dict[str, Any]:
        return self.storage.run_health_check()

    def cleanup_health_issues(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.cleanup_health_issues()

    # -------- Media & Gallery --------
    def get_media_list(self, game_id: Optional[str] = None) -> List[Dict[str, Any]]:
        if self._demo_mode:
            return []
        gid = game_id if game_id and game_id != "all" else None
        return self.storage.list_all_media(gid)

    def update_media_note(self, game_id: str, media_id: str, note: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return {"ok": self.storage.update_media_note(game_id, media_id, note)}

    def set_game_banner_media(self, game_id: str, media_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return {"ok": self.storage.set_game_banner_media(game_id, media_id)}

    def delete_media_item(self, game_id: str, media_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return {"ok": self.storage.delete_media_item(game_id, media_id)}

    def copy_media_to_clipboard(self, game_id: str, media_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        fpath = self.storage.get_media_file_path(game_id, media_id)
        if not fpath:
            return {"ok": False, "error": "Screenshot file not found."}
        ok, msg = copy_image_to_clipboard(fpath)
        return {"ok": ok, "error": "" if ok else msg}

    # -------- Export, Import & WLAN QR Sync --------
    def export_web_json_dialog(self, exclude_key: bool = True) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "No window"}
        payload = self.storage.build_web_export_payload(exclude_key=bool(exclude_key))
        today = datetime.now().strftime("%Y-%m-%d")
        result = self._window.create_file_dialog(
            _wv_dialog("SAVE"),
            directory=str(self.storage.get_backup_dir()),
            save_filename=f"gametracker_web_{today}.json",
            file_types=("JSON Files (*.json)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}
        target_p = Path(result if isinstance(result, str) else result[0])
        tmp_p = target_p.with_name(f"{target_p.name}.tmp")
        try:
            raw_json = json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False)
            tmp_p.write_text(raw_json, encoding="utf-8")
            os.replace(tmp_p, target_p)
            ts = self.storage.mark_web_export_now()
            return {"ok": True, "path": str(target_p), "exportedAt": ts}
        except Exception as exc:
            try:
                if tmp_p.exists():
                    tmp_p.unlink()
            except OSError:
                pass
            logger.log("API", f"Web-JSON export failed: {exc}", "ERROR")
            return {"ok": False, "error": f"Could not write file: {exc}"}

    def import_web_json_dialog(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "No window"}
        result = self._window.create_file_dialog(
            _wv_dialog("OPEN"),
            directory=str(self.storage.get_backup_dir()),
            allow_multiple=False,
            file_types=("JSON Files (*.json)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}
        target = Path(result if isinstance(result, str) else result[0])
        try:
            if target.stat().st_size > 25 * 1024 * 1024:
                return {"ok": False, "error": "JSON file exceeds 25 MB limit."}
            parsed = json.loads(target.read_text(encoding="utf-8-sig"))
        except Exception as exc:
            return {"ok": False, "error": f"Failed to parse JSON: {exc}"}
        res = self.storage.merge_web_json_payload(parsed)
        if res.get("ok") and self._on_state_changed:
            self._on_state_changed("json_imported")
        return res

    def export_csv_dialog(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "No window"}
        today = datetime.now().strftime("%Y-%m-%d")
        result = self._window.create_file_dialog(
            _wv_dialog("SAVE"),
            directory=str(self.storage.get_backup_dir()),
            save_filename=f"gametracker_library_{today}.csv",
            file_types=("CSV Files (*.csv)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}
        target = Path(result if isinstance(result, str) else result[0])
        return self.storage.export_csv(target)

    def export_html_showcase_dialog(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "No window"}
        today = datetime.now().strftime("%Y-%m-%d")
        result = self._window.create_file_dialog(
            _wv_dialog("SAVE"),
            directory=str(self.storage.get_backup_dir()),
            save_filename=f"gametracker_showcase_{today}.html",
            file_types=("HTML Files (*.html)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}
        target = Path(result if isinstance(result, str) else result[0])
        return self.storage.export_html_showcase(target)

    def export_media_zip_dialog(self, exclude_key: bool = True) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "No window"}
        today = datetime.now().strftime("%Y-%m-%d")
        result = self._window.create_file_dialog(
            _wv_dialog("SAVE"),
            directory=str(self.storage.get_backup_dir()),
            save_filename=f"gametracker_media_bundle_{today}.zip",
            file_types=("ZIP Archives (*.zip)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}
        target = Path(result if isinstance(result, str) else result[0])
        return self.storage.export_media_zip(target, exclude_key=bool(exclude_key))

    def save_wrapped_png_dialog(self, data_url: str, year: int) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "No window"}
        if not isinstance(data_url, str) or "," not in data_url:
            return {"ok": False, "error": "Invalid image data"}
        try:
            safe_year = max(1970, min(2100, int(year)))
        except (TypeError, ValueError):
            safe_year = datetime.now().year
        try:
            raw = base64.b64decode(data_url.split(",", 1)[1])
        except Exception as exc:
            return {"ok": False, "error": f"Invalid image encoding: {exc}"}
        if len(raw) < 64 or len(raw) > 15 * 1024 * 1024:
            return {"ok": False, "error": "Invalid image size"}
        from core.storage import _validate_image_bytes
        if not _validate_image_bytes(raw):
            return {"ok": False, "error": "Data is not a valid PNG image"}
        result = self._window.create_file_dialog(
            _wv_dialog("SAVE"),
            directory=str(self.storage.get_backup_dir()),
            save_filename=f"GameTracker_Wrapped_{safe_year}.png",
            file_types=("PNG Image (*.png)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}
        target = Path(result if isinstance(result, str) else result[0])
        try:
            target.write_bytes(raw)
            return {"ok": True, "path": str(target)}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def start_lan_sync(self, exclude_key: bool = True) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.lan_sync.start(exclude_key=bool(exclude_key))

    def stop_lan_sync(self) -> Dict[str, Any]:
        return self.lan_sync.stop()

    # -------- Folders, URLs, Info & Quit --------
    def pick_folder_dialog(self, initial_dir: str = "") -> Dict[str, Any]:
        if not self._window:
            return {"ok": False}
        start_dir = initial_dir if initial_dir and Path(initial_dir).exists() else str(self.storage.data_dir)
        res = self._window.create_file_dialog(_wv_dialog("FOLDER"), directory=start_dir)
        if not res:
            return {"ok": False, "cancelled": True}
        chosen = res if isinstance(res, str) else res[0]
        return {"ok": True, "path": chosen}

    def open_data_folder(self) -> Dict[str, Any]:
        open_in_explorer(self.storage.data_dir)
        return {"ok": True, "path": str(self.storage.data_dir)}

    def open_backup_folder(self) -> Dict[str, Any]:
        bdir = self.storage.get_backup_dir()
        open_in_explorer(bdir)
        return {"ok": True, "path": str(bdir)}

    def open_game_media_folder(self, game_id: Optional[str] = None) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        target = (
            self.storage.get_game_media_dir(game_id, create=True)
            if game_id and game_id != "all"
            else self.storage.media_dir
        )
        open_in_explorer(target)
        return {"ok": True, "path": str(target)}

    def open_external_url(self, url: str) -> Dict[str, Any]:
        return {"ok": open_external_url(url)}

    def get_app_info(self) -> Dict[str, Any]:
        shot_status = self.screenshots.get_status()
        with self.storage._lock:
            g_cnt = len(self.storage.state.get("games", []))
            s_cnt = len(self.storage.state.get("sessions", []))
        return {
            "version": APP_VERSION,
            "storage": self.storage.get_storage_info(),
            "backupDir": str(self.storage.get_backup_dir()),
            "screenshotDir": shot_status.get("watchedDir", ""),
            "screenshotActive": shot_status.get("active", False),
            "gamesCount": g_cnt,
            "sessionsCount": s_cnt,
            "logs": logger.get_recent(70),
        }


    # -------- v7.0 Local Cover, Dropped Media, Dominant Color & Storage Breakdown --------
    def pick_local_cover_dialog(self, game_id: str = "") -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "Window not attached"}
        try:
            res = self._window.create_file_dialog(
                _wv_dialog("OPEN"),
                allow_multiple=False,
                file_types=("Images (*.png;*.jpg;*.jpeg;*.webp)", "All files (*.*)"),
            )
            if not res:
                return {"ok": False, "cancelled": True}
            fp = Path(res[0] if isinstance(res, (list, tuple)) else res)
            if not fp.exists() or not fp.is_file():
                return {"ok": False, "error": "Selected image not found."}
            if fp.stat().st_size > 15 * 1024 * 1024:
                return {"ok": False, "error": "Selected image exceeds 15 MB limit."}
            raw = fp.read_bytes()
            return self.storage.save_custom_cover_bytes(raw, ext=fp.suffix or ".png", game_id=game_id or None)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def save_pasted_cover_dataurl(self, data_url: str, game_id: str = "") -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.save_pasted_cover_dataurl(data_url, game_id=game_id or None)

    def import_media_dataurls(self, game_id: str, items: List[Dict[str, Any]]) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.import_media_dataurls(game_id, items)

    def pick_media_files_dialog(self, game_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        if not self._window:
            return {"ok": False, "error": "Window not attached"}
        try:
            res = self._window.create_file_dialog(
                _wv_dialog("OPEN"),
                allow_multiple=True,
                file_types=("Images (*.png;*.jpg;*.jpeg;*.webp)", "All files (*.*)"),
            )
            if not res:
                return {"ok": False, "cancelled": True}
            paths = list(res) if isinstance(res, (list, tuple)) else [str(res)]
            return self.storage.import_media_file_paths(game_id, paths)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def get_cover_dominant_color(self, game_id: str) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.get_cover_dominant_color(game_id)


    def get_logo_data_uri(self) -> Dict[str, Any]:
        """Returns web/logo.png as a base64 data URI so canvas exports stay untainted under file://."""
        try:
            base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
            p = base / "web" / "logo.png"
            if not p.exists():
                return {"ok": False}
            b64 = base64.b64encode(p.read_bytes()).decode("ascii")
            return {"ok": True, "dataUri": f"data:image/png;base64,{b64}"}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}


    def preview_backfill_purchase_dates(self) -> Dict[str, Any]:
        return self.storage.preview_backfill_purchase_dates()

    def backfill_purchase_dates_from_release(self) -> Dict[str, Any]:
        if self._demo_mode:
            return self._demo_blocked()
        return self.storage.backfill_purchase_dates_from_release()

    def get_storage_breakdown(self) -> Dict[str, Any]:
        return self.storage.get_storage_breakdown()

    # -------- Frameless Custom Titlebar & Window Controls (v8.0) --------
    def get_window_state(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.get_state()
        return {"ok": True, "maximized": False, "frameless": False}

    def window_minimize(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.minimize()
        if self._window:
            try:
                self._window.minimize()
            except Exception:
                pass
        return {"ok": True}

    def window_toggle_maximize(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.toggle_maximize()
        return {"ok": False, "maximized": False}

    def window_close(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.close()
        return self.quit_app()

    def window_begin_drag(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.begin_drag()
        return {"ok": False}

    def window_update_drag(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.update_drag()
        return {"ok": False}

    def window_end_drag(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.end_drag()
        return {"ok": False}

    def window_begin_resize(self, edge: str) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.begin_resize(edge)
        return {"ok": False}

    def window_update_resize(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.update_resize()
        return {"ok": False}

    def window_end_resize(self) -> Dict[str, Any]:
        if self._win_ctrl:
            return self._win_ctrl.end_resize()
        return {"ok": False}

    def quit_app(self) -> Dict[str, Any]:
        if self._on_quit:
            threading.Thread(target=self._on_quit, daemon=True).start()
        return {"ok": True}
