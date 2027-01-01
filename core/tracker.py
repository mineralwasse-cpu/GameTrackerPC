import copy
import threading
import time
from datetime import datetime
from typing import Any, Callable, Dict, Optional, Tuple

import psutil

from core.logger import logger
from core.storage import Storage
from core.win_utils import get_visible_window_titles_by_pid


def _today_local_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d")


SYSTEM_NOISE_PROCS = {
    "system",
    "system idle process",
    "registry",
    "smss.exe",
    "csrss.exe",
    "wininit.exe",
    "services.exe",
    "lsass.exe",
    "fontdrvhost.exe",
    "winlogon.exe",
    "dwm.exe",
    "conhost.exe",
    "sihost.exe",
    "taskhostw.exe",
    "ctfmon.exe",
    "runtimebroker.exe",
    "searchhost.exe",
    "startmenuexperiencehost.exe",
    "shellexperiencehost.exe",
    "textinputhost.exe",
    "applicationframehost.exe",
    "dllhost.exe",
    "wmiprvse.exe",
    "audiodg.exe",
    "spoolsv.exe",
    "msmpeng.exe",
    "securityhealthservice.exe",
    "webview2.exe",
    "msedgewebview2.exe",
    "lockapp.exe",
    "widgetservice.exe",
    "widgets.exe",
    "phoneexperiencehost.exe",
}


class ProcessTracker:
    """
    Anti-Cheat-safe background process tracker + Manual Console Stopwatch Timer.
    - Reads ONLY process names via psutil.process_iter(['name']) with standard user rights.
    - Standby-safe timing: accumulates active elapsed seconds per poll tick and clamps
      Windows sleep/hibernate clock jumps so standby time is NEVER counted as playtime.
    - Optional Auto-Status: transitions Backlog -> Active when a tracked game launches.
    - Zero AFK detection.
    """

    def __init__(
        self,
        storage: Storage,
        on_session_saved: Optional[Callable[[str, int, float], None]] = None,
        on_state_changed: Optional[Callable[[str], None]] = None,
    ) -> None:
        self.storage = storage
        self.on_session_saved = on_session_saved
        self.on_state_changed = on_state_changed

        self._lock = threading.RLock()
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None

        self.paused: bool = False
        self.active_session: Optional[Dict[str, Any]] = None
        self.manual_timer: Optional[Dict[str, Any]] = None


    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._loop, name="ProcessTracker", daemon=True)
        self._thread.start()
        logger.log("Tracker", "Background process tracker started")

    def stop(self, shutting_down: bool = False) -> None:
        self._stop_event.set()
        with self._lock:
            if self.active_session:
                self._tick_active_only_locked()
                self._finalize_active_session_locked(
                    create_backup=not shutting_down,
                    notify=not shutting_down,
                )
            if self.manual_timer:
                now_m = time.monotonic()
                step = max(0.0, now_m - self.manual_timer["lastTickMono"])
                elapsed_sec = self.manual_timer["elapsedSec"] + (min(step, 120.0) if step > 120.0 else step)
                if elapsed_sec >= 30.0:
                    self.stop_manual_timer(
                        save=True,
                        note="",
                        create_backup=not shutting_down,
                        notify=not shutting_down,
                    )
                else:
                    self.manual_timer = None

    def discard_sessions_for_games(self, game_ids: list) -> None:
        """Stops and discards any active auto-tracker session or manual timer for deleted games."""
        id_set = {str(x) for x in (game_ids or []) if x}
        if not id_set:
            return
        with self._lock:
            if self.active_session and self.active_session.get("gameId") in id_set:
                logger.log("Tracker", f"Discarded active session for deleted game: {self.active_session.get('gameTitle')}")
                self.active_session = None
            if self.manual_timer and self.manual_timer.get("gameId") in id_set:
                logger.log("Tracker", f"Discarded manual timer for deleted game: {self.manual_timer.get('gameTitle')}")
                self.manual_timer = None

    def reset_active_session(self, discard: bool = True) -> None:
        """Clears in-memory tracking sessions before backup restore or storage switch."""
        with self._lock:
            if self.active_session:
                if discard:
                    logger.log("Tracker", f"Discarded active session during DB switch: {self.active_session.get('gameTitle')}")
                    self.active_session = None
                else:
                    self._finalize_active_session_locked()
            if self.manual_timer and discard:
                self.manual_timer = None

    def toggle_pause(self) -> bool:
        with self._lock:
            self.paused = not self.paused
            if self.paused and self.active_session:
                self._tick_active_only_locked()
                self._finalize_active_session_locked()
            logger.log("Tracker", f"Tracking {'paused' if self.paused else 'resumed'}")
            return self.paused

    # -------- Manual Console Stopwatch Timer --------
    def start_manual_timer(self, game_id: str) -> Dict[str, Any]:
        with self._lock:
            if self.manual_timer:
                return {"ok": False, "error": "A manual timer is already running."}
            with self.storage._lock:
                game = next((g for g in self.storage.state.get("games", []) if g.get("id") == game_id), None)
                if not game:
                    return {"ok": False, "error": "Game not found."}
                game_title = game.get("title", "Unknown")
                auto_status = bool(self.storage.state.get("desktopSettings", {}).get("autoStatusOnTrack", True))
            now_w = time.time()
            now_m = time.monotonic()
            self.manual_timer = {
                "gameId": game_id,
                "gameTitle": game_title,
                "startedAt": now_w,
                "lastTickMono": now_m,
                "elapsedSec": 0.0,
            }
            if auto_status:
                if self.storage.set_game_status_active_if_backlog(game_id) and self.on_state_changed:
                    self.on_state_changed("status_changed")
            logger.log("Tracker", f"Manual console timer started: {game.get('title')}")
            return {"ok": True, "timer": self._manual_timer_public_locked()}

    def stop_manual_timer(self, save: bool = True, note: str = "", create_backup: bool = True, notify: bool = True) -> Dict[str, Any]:
        with self._lock:
            mt = self.manual_timer
            self.manual_timer = None
            if not mt:
                return {"ok": False, "error": "No active manual timer."}

            now_m = time.monotonic()
            step = max(0.0, now_m - mt["lastTickMono"])
            elapsed_sec = mt["elapsedSec"] + (min(step, 120.0) if step > 120.0 else step)
            if not save:
                logger.log("Tracker", f"Manual timer discarded: {mt['gameTitle']}")
                return {"ok": True, "discarded": True}

            duration_min = max(1, int(round(elapsed_sec / 60.0)))
            start_iso = datetime.fromtimestamp(mt["startedAt"]).isoformat(timespec="seconds")
            res = self.storage.add_manual_session(
                mt["gameId"],
                start_iso,
                duration_min,
                note=note,
                source="Stopwatch",
                session_id=f"s_timer_{int(mt['startedAt'])}",
            )
            if res.get("ok"):
                with self.storage._lock:
                    ds = dict(self.storage.state.get("desktopSettings", {}))
                if create_backup and ds.get("autoBackupEnabled", True) and ds.get("autoBackupOnSessionEnd", True):
                    self.storage.create_auto_backup(reason="session")
                if notify and self.on_state_changed:
                    self.on_state_changed("session_end")
            return res

    def _manual_timer_public_locked(self) -> Optional[Dict[str, Any]]:
        if not self.manual_timer:
            return None
        now_m = time.monotonic()
        delta = max(0.0, now_m - self.manual_timer["lastTickMono"])
        if delta > 120.0:
            self.manual_timer["lastTickMono"] = now_m
            delta = 0.0
        total_sec = int(self.manual_timer["elapsedSec"] + delta)
        return {
            "gameId": self.manual_timer["gameId"],
            "gameTitle": self.manual_timer["gameTitle"],
            "startedAt": self.manual_timer["startedAt"],
            "elapsedSec": max(0, total_sec),
        }

    def get_active_game_id(self) -> Optional[str]:
        with self._lock:
            if self.active_session:
                return self.active_session["gameId"]
            if self.manual_timer:
                return self.manual_timer["gameId"]
            return None

    def get_active_session_snapshot(self) -> Optional[Dict[str, Any]]:
        with self._lock:
            if self.active_session:
                return dict(self.active_session)
            if self.manual_timer:
                return {
                    "sessionId": f"s_timer_{int(self.manual_timer['startedAt'])}",
                    "gameId": self.manual_timer["gameId"],
                    "gameTitle": self.manual_timer["gameTitle"],
                    "exeName": "Stopwatch",
                }
            return None

    def get_status(self) -> Dict[str, Any]:
        with self._lock:
            with self.storage._lock:
                state = self.storage.state
                ds = dict(state.get("desktopSettings", {}))
                tracked_games_count = sum(
                    1 for g in state.get("games", []) if g.get("exeNames")
                )
                recent_sessions = copy.deepcopy(state.get("sessions", [])[-10:][::-1])
            active = None
            if self.active_session:
                now_m = time.monotonic()
                step = max(0.0, now_m - self.active_session["lastTickMono"])
                poll_sec = max(2, int(ds.get("pollIntervalSec", 5)))
                max_step = max(poll_sec * 3, 45)
                extra = min(step, float(poll_sec)) if step > max_step else step
                elapsed_sec = int(self.active_session["elapsedSec"] + extra)
                active = {
                    "gameId": self.active_session["gameId"],
                    "gameTitle": self.active_session["gameTitle"],
                    "exeName": self.active_session["exeName"],
                    "startedAt": self.active_session["startedAt"],
                    "elapsedSec": max(0, elapsed_sec),
                }
            return {
                "paused": self.paused,
                "trackedGamesCount": tracked_games_count,
                "minSessionMinutes": int(ds.get("minSessionMinutes", 2)),
                "activeSession": active,
                "manualTimer": self._manual_timer_public_locked(),
                "recentSessions": recent_sessions,
            }

    def list_running_processes_detailed(self) -> Dict[str, Any]:
        with self.storage._lock:
            ignored = {
                str(p).lower()
                for p in self.storage.state.get("desktopSettings", {}).get("ignoredProcesses", [])
            }
        pid_titles = get_visible_window_titles_by_pid()

        windowed_by_exe: Dict[str, Dict[str, str]] = {}
        background_by_exe: Dict[str, str] = {}

        for proc in psutil.process_iter(["pid", "name"]):
            try:
                name = proc.info.get("name")
                pid = proc.info.get("pid")
                if not name:
                    continue
                low = name.lower()
                if not low.endswith(".exe"):
                    continue
                if low in ignored or low in SYSTEM_NOISE_PROCS:
                    continue

                title = pid_titles.get(pid, "")
                if title:
                    if low not in windowed_by_exe:
                        windowed_by_exe[low] = {"exe": name, "title": title}
                else:
                    if low not in background_by_exe:
                        background_by_exe[low] = name
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue

        windowed = sorted(windowed_by_exe.values(), key=lambda x: x["title"].lower())
        background = sorted(
            [name for low, name in background_by_exe.items() if low not in windowed_by_exe],
            key=lambda s: s.lower(),
        )
        return {"windowed": windowed, "background": background}

    def _get_running_process_set(self) -> set:
        running = set()
        for proc in psutil.process_iter(["name"]):
            try:
                name = proc.info.get("name")
                if name:
                    running.add(name.lower())
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue
        return running

    def _find_matching_game(self, running_lower: set) -> Optional[Dict[str, Any]]:
        with self.storage._lock:
            ignored = {
                str(p).lower()
                for p in self.storage.state.get("desktopSettings", {}).get("ignoredProcesses", [])
            }
            exe_map: Dict[str, Tuple[Dict[str, Any], str]] = {}
            for g in self.storage.state.get("games", []):
                for exe in (g.get("exeNames") or []):
                    low = str(exe).strip().lower()
                    if low and low not in ignored and low not in exe_map:
                        exe_map[low] = (g, str(exe).strip())
        for low in running_lower:
            hit = exe_map.get(low)
            if hit:
                return {"game": hit[0], "exeName": hit[1]}
        return None

    def _resolve_active_game_exe(self, game_id: str, cur_exe: str, running_lower: set) -> Tuple[Optional[str], Optional[str]]:
        """
        Checks if the currently tracked game still has a valid running EXE:
        - Returns (active_exe_name, latest_game_title).
        - Prefers cur_exe if still linked, not ignored, and running.
        - Otherwise seamlessly hands off to another linked, non-ignored running EXE of the SAME game.
        - Returns (None, latest_title) if none of the game's linked EXEs are running (or game was deleted).
        """
        with self.storage._lock:
            ignored = {
                str(p).lower()
                for p in self.storage.state.get("desktopSettings", {}).get("ignoredProcesses", [])
            }
            game = next((g for g in self.storage.state.get("games", []) if g.get("id") == game_id), None)
            if not game:
                return (None, None)
            latest_title = str(game.get("title") or "Unknown")
            linked = [
                str(e).strip()
                for e in (game.get("exeNames") or [])
                if str(e).strip() and str(e).strip().lower() not in ignored
            ]
        cur_low = cur_exe.lower()
        if cur_low in running_lower and any(e.lower() == cur_low for e in linked):
            return (cur_exe, latest_title)
        for e in linked:
            if e.lower() in running_lower:
                return (e, latest_title)
        return (None, latest_title)

    def _tick_active_only_locked(self, poll_sec: int = 5) -> None:
        if not self.active_session:
            return
        now_m = time.monotonic()
        max_step = max(poll_sec * 3, 45)
        step = max(0.0, now_m - self.active_session["lastTickMono"])
        if step > max_step:
            logger.log(
                "Tracker",
                f"Standby/Sleep jump detected ({int(step)}s) -> clamped to {poll_sec}s",
                "WARN",
            )
            step = float(poll_sec)
        self.active_session["elapsedSec"] += step
        self.active_session["lastTickMono"] = now_m

    def _tick_manual_only_locked(self, poll_sec: int = 5) -> None:
        if not self.manual_timer:
            return
        now_m = time.monotonic()
        max_step = max(poll_sec * 3, 45)
        mstep = max(0.0, now_m - self.manual_timer["lastTickMono"])
        if mstep > max_step:
            mstep = float(poll_sec)
        self.manual_timer["elapsedSec"] += mstep
        self.manual_timer["lastTickMono"] = now_m

    def _autosave_active_session_locked(self) -> None:
        if not self.active_session:
            return
        total_min = self.active_session["elapsedSec"] / 60.0
        with self.storage._lock:
            ds_snap = dict(self.storage.state.get("desktopSettings", {}))
        min_minutes = float(ds_snap.get("minSessionMinutes", 2))
        if total_min < min_minutes:
            return

        unsaved_min = max(0.0, total_min - self.active_session["savedMinutes"])
        if unsaved_min < 0.5:
            return

        auto_status = bool(ds_snap.get("autoStatusOnTrack", True))
        self.storage.apply_tracker_minutes(
            self.active_session["gameId"],
            unsaved_min,
            _today_local_iso(),
            auto_activate_backlog=auto_status,
        )
        self.active_session["savedMinutes"] += unsaved_min
        self.active_session["lastSavedMono"] = time.monotonic()
        self.storage.save()
        if self.on_state_changed:
            self.on_state_changed("autosave")

    def _finalize_active_session_locked(self, create_backup: bool = True, notify: bool = True) -> None:
        sess = self.active_session
        self.active_session = None
        if not sess:
            return

        now_w = time.time()
        total_min = max(0.0, sess["elapsedSec"] / 60.0)
        with self.storage._lock:
            ds = dict(self.storage.state.get("desktopSettings", {}))
            g_now = next((g for g in self.storage.state.get("games", []) if g.get("id") == sess["gameId"]), None)
            if g_now and g_now.get("title"):
                sess["gameTitle"] = str(g_now["title"])
        min_minutes = float(ds.get("minSessionMinutes", 2))

        if total_min < min_minutes:
            logger.log("Tracker", f"Discarded short session ({total_min:.1f}m < {min_minutes:.0f}m): {sess['gameTitle']}")
            return

        remaining_min = max(0.0, total_min - sess["savedMinutes"])
        auto_status = bool(ds.get("autoStatusOnTrack", True))
        new_hours = self.storage.apply_tracker_minutes(
            sess["gameId"],
            remaining_min,
            _today_local_iso(),
            auto_activate_backlog=auto_status,
        )
        if new_hours is None:
            logger.log("Tracker", f"Skipped recording session for deleted game: {sess['gameTitle']}", "WARN")
            return

        duration_min = max(1, int(round(total_min)))
        session_entry = {
            "id": sess["sessionId"],
            "gameId": sess["gameId"],
            "gameTitle": sess["gameTitle"],
            "exeName": sess["exeName"],
            "start": datetime.fromtimestamp(sess["startedAt"]).isoformat(timespec="seconds"),
            "end": datetime.fromtimestamp(now_w).isoformat(timespec="seconds"),
            "durationMin": duration_min,
            "note": "",
        }
        self.storage.record_tracker_session(session_entry)
        logger.log("Tracker", f"Session saved: {sess['gameTitle']} (+{duration_min} min)")

        if create_backup and ds.get("autoBackupEnabled", True) and ds.get("autoBackupOnSessionEnd", True):
            self.storage.create_auto_backup(reason="session")

        if notify and self.on_state_changed:
            self.on_state_changed("session_end")
        if notify and self.on_session_saved and new_hours is not None:
            self.on_session_saved(sess["gameTitle"], duration_min, new_hours)

    def _loop(self) -> None:
        while not self._stop_event.is_set():
            with self.storage._lock:
                ds = dict(self.storage.state.get("desktopSettings", {}))
                has_linked = any(g.get("exeNames") for g in self.storage.state.get("games", []))
            poll_sec = max(2, int(ds.get("pollIntervalSec", 5)))
            autosave_sec = max(60, int(ds.get("autoSaveMinutes", 5)) * 60)

            try:
                with self._lock:
                    if self.manual_timer:
                        self._tick_manual_only_locked(poll_sec)
                    need_scan = (not self.paused) and (bool(self.active_session) or has_linked)

                running = self._get_running_process_set() if need_scan else None

                if running is not None:
                    with self._lock:
                        if self._stop_event.is_set() or self.paused:
                            pass
                        elif self.active_session:
                            next_exe, latest_title = self._resolve_active_game_exe(
                                self.active_session["gameId"],
                                self.active_session["exeName"],
                                running,
                            )
                            if latest_title:
                                self.active_session["gameTitle"] = latest_title
                            if next_exe:
                                if next_exe.lower() != self.active_session["exeName"].lower():
                                    logger.log(
                                        "Tracker",
                                        f"Seamless EXE handoff for {self.active_session['gameTitle']}: "
                                        f"{self.active_session['exeName']} -> {next_exe}",
                                    )
                                    self.active_session["exeName"] = next_exe
                                self._tick_active_only_locked(poll_sec)
                                if (time.monotonic() - self.active_session["lastSavedMono"]) >= autosave_sec:
                                    self._autosave_active_session_locked()
                            else:
                                self._tick_active_only_locked(poll_sec)
                                self._finalize_active_session_locked()
                        else:
                            match = self._find_matching_game(running)
                            if match:
                                now_w = time.time()
                                now_m = time.monotonic()
                                g = match["game"]
                                self.active_session = {
                                    "sessionId": f"s_{int(now_w)}_{g['id']}",
                                    "gameId": g["id"],
                                    "gameTitle": g.get("title", "Unknown"),
                                    "exeName": match["exeName"],
                                    "startedAt": now_w,
                                    "lastTickMono": now_m,
                                    "lastSavedMono": now_m,
                                    "elapsedSec": 0.0,
                                    "savedMinutes": 0.0,
                                }
                                logger.log("Tracker", f"Started tracking: {g.get('title')} ({match['exeName']})")
                                if ds.get("autoStatusOnTrack", True):
                                    self.storage.set_game_status_active_if_backlog(g["id"])
                                if self.on_state_changed:
                                    self.on_state_changed("session_start")
            except Exception as exc:
                logger.log("Tracker", f"Poll error: {exc}", "ERROR")

            self._stop_event.wait(poll_sec)
