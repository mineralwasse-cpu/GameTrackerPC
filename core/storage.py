import base64
import copy
import uuid
import csv
import hashlib
import html as html_lib
import io
import json
import math
import os
import re
import shutil
import threading
import time
import urllib.request
import zipfile
from datetime import datetime, timedelta
import ipaddress
import socket
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from core.logger import logger
from core.win_utils import (
    get_portable_data_dir,
    get_standard_app_data_dir,
)

STANDARD_LAUNCHERS = ["Steam", "Epic Games", "GOG", "Blizzard", "EA", "Ubisoft", "Riot Games", "Rockstar", "Amazon Games", "itch.io", "Nintendo", "PlayStation", "Xbox", "Unknown"]

DEFAULT_IGNORED_PROCESSES = [
    "steam.exe",
    "steamwebhelper.exe",
    "battle.net.exe",
    "agent.exe",
    "eadesktop.exe",
    "eabackgroundservice.exe",
    "upc.exe",
    "ubisoftconnect.exe",
    "epicgameslauncher.exe",
    "galaxyclient.exe",
    "playnite.desktopapp.exe",
    "discord.exe",
    "chrome.exe",
    "msedge.exe",
    "firefox.exe",
    "explorer.exe",
    "svchost.exe",
    "python.exe",
    "pythonw.exe",
    "gametracker.exe",
]

DEFAULT_WINDOW_STATE = {
    "x": None,
    "y": None,
    "width": 1440,
    "height": 900,
    "maximized": False,
}

DEFAULT_DESKTOP_SETTINGS = {
    "minSessionMinutes": 2,
    "pollIntervalSec": 5,
    "autoSaveMinutes": 5,
    "crashGraceMinutes": 3,
    "autoStatusOnTrack": True,
    "notificationsEnabled": True,
    "notifyOnScreenshot": True,
    "minimizeToTrayOnClose": False,
    "startMinimized": False,
    "screenshotWatchEnabled": True,
    "screenshotCopyMode": "copy",
    "customScreenshotDir": "",
    "autoBackupEnabled": True,
    "autoBackupOnSessionEnd": True,
    "autoBackupDir": "",
    "autoBackupLimitMode": "both",
    "autoBackupRetention": 15,
    "autoBackupMaxMB": 50,
    "uiDensity": "normal",
    "viewMode": "list",
    "detailPanelOpen": True,
    "coverCacheEnabled": True,
    "casinoConfettiEnabled": True,
    "currencySymbol": "€",
    "hltbMetric": "main_extra",
    "defaultStartView": "library",
    "accentOverride": "auto",
    "detailPanelWidth": 370,
    "playtimeFormat": "decimal",
    "librarySort": "lastPlayed:desc",
    "backlogSort": "price:desc",
    "lastWebExportAt": "",
    "bgLogoMode": "center",
    "bgLogoOpacity": 12,
    "bgLogoSize": 85,
    "bgLogoSpread": 55,
    "bgLogoGlow": 55,
    "bgGlassLayout": "floating",
    "bgGlassCards": True,
    "bgGlassIntensity": 40,
    "gridZoom": "medium",
    "dynamicCoverColor": True,
    "cardShowHltb": True,
    "cardShowEph": True,
    "cardShowGenres": True,
    "cardShowYear": True,
    "displayFont": "default",
    "reduceAnimations": False,
    "protectWeeklyBackups": True,
    "ignoredProcesses": DEFAULT_IGNORED_PROCESSES,
    "statsCardOrder": [],
    "sidebarIcons": {},
    "windowState": dict(DEFAULT_WINDOW_STATE),
}

WEB_ALLOWED_GAME_KEYS = (
    "id",
    "title",
    "status",
    "hours",
    "minutes",
    "rating",
    "lastPlayed",
    "notes",
    "cover",
    "genres",
    "releaseDate",
    "releaseYear",
    "copies",
    "updatedAt",
)


def _today_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d")

def pick_hours_from_hltb_data(hltb_data: Any, metric: str = "main_extra") -> Tuple[Optional[float], str]:
    """Resolves the preferred length from a cached 3-value hltbData dict with clean fallbacks."""
    if not isinstance(hltb_data, dict):
        return None, ""
    m = str(metric or "main_extra").strip().lower()
    main_v = hltb_data.get("main")
    extra_v = hltb_data.get("main_extra")
    comp_v = hltb_data.get("completionist")
    rawg_v = hltb_data.get("rawg")

    if m == "main":
        order = [
            ("HLTB (Main Story)", main_v),
            ("HLTB (Main+Extras)", extra_v),
            ("HLTB (Completionist)", comp_v),
            ("RAWG", rawg_v),
        ]
    elif m == "completionist":
        order = [
            ("HLTB (Completionist)", comp_v),
            ("HLTB (Main+Extras)", extra_v),
            ("HLTB (Main Story)", main_v),
            ("RAWG", rawg_v),
        ]
    else:
        order = [
            ("HLTB (Main+Extras)", extra_v),
            ("HLTB (Main Story)", main_v),
            ("HLTB (Completionist)", comp_v),
            ("RAWG", rawg_v),
        ]

    for label, val in order:
        if val is not None:
            try:
                fv = round(float(val), 1)
                if fv > 0:
                    return fv, label
            except Exception:
                pass
    return None, ""



def _is_public_http_url(url: str) -> bool:
    """Blocks non-HTTP(S) schemes and private/loopback/link-local targets (SSRF protection)."""
    try:
        parsed = urllib.parse.urlparse(str(url or "").strip())
        if parsed.scheme not in ("http", "https"):
            return False
        host = (parsed.hostname or "").strip().lower()
        if not host or host in ("localhost", "localhost.localdomain") or host.endswith(".local"):
            return False
        try:
            ip_obj = ipaddress.ip_address(host)
            return not (ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved or ip_obj.is_multicast)
        except ValueError:
            pass
        infos = socket.getaddrinfo(host, None)
        if not infos:
            return False
        for info in infos:
            addr = info[4][0]
            ip_obj = ipaddress.ip_address(addr.split("%")[0])
            if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved or ip_obj.is_multicast:
                return False
        return True
    except Exception:
        return False


class _SafePublicRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not _is_public_http_url(newurl):
            raise urllib.error.URLError("Blocked redirect to non-public address")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _validate_image_bytes(raw_bytes: bytes) -> bool:
    """Verifies that bytes represent a real, decodable image via Pillow."""
    if not raw_bytes or len(raw_bytes) < 64:
        return False
    try:
        from PIL import Image
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im.verify()
        return True
    except Exception:
        return False


def _csv_safe_cell(val: Any) -> Any:
    """Prevents Excel CSV formula injection for cells starting with =, +, -, @, tab, or CR."""
    if not isinstance(val, str) or not val:
        return val
    if val[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + val
    return val


def _parse_num(val: Any) -> float:
    if isinstance(val, (int, float)):
        f = float(val)
        return f if math.isfinite(f) else 0.0
    s = str(val or "").strip()
    if not s:
        return 0.0
    if "," in s and "." in s:
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    else:
        s = s.replace(",", ".")
    try:
        f = float(s)
        return f if math.isfinite(f) else 0.0
    except Exception:
        return 0.0


def _safe_int(val: Any, default: int) -> int:
    if val is None or isinstance(val, bool):
        return default
    try:
        f = float(val)
        if not math.isfinite(f):
            return default
        return int(round(f))
    except (TypeError, ValueError):
        return default


def _safe_float(val: Any, default: float) -> float:
    if val is None or isinstance(val, bool):
        return default
    try:
        f = float(val)
        return f if math.isfinite(f) else default
    except (TypeError, ValueError):
        return default


def _sanitize_nonfinite(obj: Any) -> Any:
    """Recursively scrubs legacy NaN/Infinity floats so allow_nan=False JSON writes never fail."""
    if isinstance(obj, float):
        return obj if math.isfinite(obj) else 0.0
    if isinstance(obj, dict):
        return {k: _sanitize_nonfinite(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_nonfinite(v) for v in obj]
    return obj


def _parse_timestamp_ms(val: Any, default: int = 0) -> int:
    """Safely parses epoch ms, epoch seconds, or ISO-8601 strings into epoch milliseconds."""
    if val is None or isinstance(val, bool):
        return default
    if isinstance(val, (int, float)):
        f = float(val)
        if not math.isfinite(f) or f <= 0:
            return default
        return int(f * 1000) if f < 10_000_000_000 else int(f)
    s = str(val).strip()
    if not s:
        return default
    try:
        f = float(s)
        if math.isfinite(f) and f > 0:
            return int(f * 1000) if f < 10_000_000_000 else int(f)
    except ValueError:
        pass
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        ts = int(dt.timestamp() * 1000)
        return ts if ts > 0 else default
    except Exception:
        return default


def _has_numeric(val: Any) -> bool:
    return val is not None and str(val).strip() != ""


def _round_hours(h: float) -> float:
    return round(max(0.0, float(h)), 2)


def _clean_exe_name(raw: Any) -> str:
    """Normalizes a process name or pasted full path (Windows/POSIX) to a clean basename.exe."""
    s = str(raw or "").strip().strip('"').strip("'").strip()
    if not s:
        return ""
    # Handle both Windows backslashes and POSIX forward slashes regardless of host OS
    if "\\" in s or "/" in s:
        s = re.split(r"[\\/]+", s)[-1].strip()
    if not s:
        return ""
    if not s.lower().endswith(".exe"):
        s = s + ".exe"
    return s


def clean_launcher_name(raw: Any) -> str:
    s = str(raw or "").strip()
    if not s:
        return "Unknown"
    s = re.sub(r"\s*\(PC\)\s*$", "", s, flags=re.IGNORECASE).strip()
    if not s:
        return "Unknown"
    for std in STANDARD_LAUNCHERS:
        if std.lower() == s.lower():
            return std
    return s


def normalize_status(raw: Any) -> str:
    s = str(raw or "").strip().lower()
    if s in ("active", "playing", "aktiv"):
        return "Active"
    if s in ("completed", "done", "finished", "100%", "durchgespielt", "beendet"):
        return "Completed"
    if s in ("dropped", "abgebrochen"):
        return "Dropped"
    return "Backlog"


def _normalize_iso_date(raw_val: Any) -> str:
    """Returns validated YYYY-MM-DD calendar date (1970-2100) or empty string."""
    ds = str(raw_val or "").strip()[:10]
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", ds)
    if not m:
        return ""
    y, mo, da = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if not (1970 <= y <= 2100):
        return ""
    try:
        datetime(y, mo, da)
        return ds
    except ValueError:
        return ""


def normalize_release_info(raw_date: Any, raw_year: Any) -> Tuple[str, Optional[int]]:
    release_date = ""
    release_year: Optional[int] = None
    ds = str(raw_date or "").strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", ds)
    if m:
        y, mo, da = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 1970 <= y <= 2100:
            try:
                datetime(y, mo, da)
                release_date = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
                release_year = y
            except ValueError:
                release_year = y
    if release_year is None:
        try:
            ry = int(str(raw_year).strip())
            if 1970 <= ry <= 2100:
                release_year = ry
        except Exception:
            if re.match(r"^\d{4}$", ds):
                y_only = int(ds)
                if 1970 <= y_only <= 2100:
                    release_year = y_only
    return (release_date, release_year)


def extract_hours_from_raw(raw: Dict[str, Any]) -> Tuple[float, int, bool]:
    hours = 0.0
    found = False
    for key in ("hours", "hoursPlayed", "playtimeHours", "playtime_hours"):
        if _has_numeric(raw.get(key)):
            hours = _round_hours(_parse_num(raw.get(key)))
            found = True
            break
    if not found:
        for key in ("minutes", "playtimeMinutes", "playtime_minutes"):
            if _has_numeric(raw.get(key)):
                hours = _round_hours(_parse_num(raw.get(key)) / 60.0)
                found = True
                break
    if not found and _has_numeric(raw.get("playtime")):
        hours = _round_hours(_parse_num(raw.get("playtime")))
        found = True

    raw_mins = max(0.0, _parse_num(raw.get("minutes"))) if _has_numeric(raw.get("minutes")) else 0.0
    if hours == 0.0 and raw_mins > 0.0:
        hours = _round_hours(raw_mins / 60.0)
        found = True
    return (hours, int(round(hours * 60.0)), found)


def _get_storage_config_path() -> Path:
    base = get_standard_app_data_dir()
    base.mkdir(parents=True, exist_ok=True)
    return base / "storage_config.json"


def is_dir_writable(target_dir: Path) -> Tuple[bool, str]:
    try:
        target_dir.mkdir(parents=True, exist_ok=True)
        probe = target_dir / f".gt_write_test_{os.getpid()}_{int(time.time() * 1000)}"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink()
        return (True, "")
    except Exception as exc:
        return (False, str(exc))


def resolve_storage_location() -> Dict[str, Any]:
    std_dir = get_standard_app_data_dir()
    portable_dir = get_portable_data_dir()
    cfg_path = _get_storage_config_path()

    mode = "standard"
    custom_dir = ""
    fallback_warning = ""

    if cfg_path.exists():
        try:
            cfg = json.loads(cfg_path.read_text(encoding="utf-8-sig"))
            if isinstance(cfg, dict):
                raw_mode = str(cfg.get("mode") or "standard").strip().lower()
                if raw_mode in ("standard", "portable", "custom"):
                    mode = raw_mode
                custom_dir = str(cfg.get("customDir") or "").strip()
        except Exception as exc:
            logger.log("Storage", f"Failed to read storage_config.json: {exc}", "WARN")
    else:
        if (portable_dir / "portable.flag").exists() or (portable_dir / "gametracker_db.json").exists():
            mode = "portable"

    if mode == "portable":
        candidate = portable_dir
    elif mode == "custom" and custom_dir:
        candidate = Path(custom_dir)
    else:
        mode = "standard"
        candidate = std_dir

    if mode == "standard" and (candidate / "gametracker_db.json").is_file():
        ok, err = (True, "")
    else:
        ok, err = is_dir_writable(candidate)
    if not ok:
        fallback_warning = (
            f"Folder '{candidate}' is not writable ({err}). "
            f"Safely falling back to Windows Standard ({std_dir})."
        )
        logger.log("Storage", fallback_warning, "WARN")
        mode = "standard"
        candidate = std_dir
        candidate.mkdir(parents=True, exist_ok=True)

    (candidate / "backups").mkdir(parents=True, exist_ok=True)
    (candidate / "media").mkdir(parents=True, exist_ok=True)
    (candidate / "media" / "covers").mkdir(parents=True, exist_ok=True)

    return {
        "mode": mode,
        "data_dir": candidate,
        "custom_dir": custom_dir,
        "standard_dir": std_dir,
        "portable_dir": portable_dir,
        "fallback_warning": fallback_warning,
    }


def _game_total_price(g: Dict[str, Any]) -> float:
    return sum(max(0.0, _parse_num(c.get("price", 0))) for c in (g.get("copies") or []) if isinstance(c, dict))


class Storage:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._undo_stack: Dict[str, Dict[str, Any]] = {}
        self._cover_color_cache: Dict[str, Tuple[int, int, str]] = {}
        self._backup_info_cache: Optional[Tuple[str, bool, Dict[str, Any]]] = None
        self._last_saved_hash: str = ""
        self._dirty_since_backup: bool = False

        loc = resolve_storage_location()
        self.storage_mode: str = loc["mode"]
        self.custom_storage_dir: str = loc["custom_dir"]
        self.fallback_warning: str = loc["fallback_warning"]
        self.data_dir: Path = loc["data_dir"]
        self.media_dir: Path = self.data_dir / "media"
        self.covers_dir: Path = self.media_dir / "covers"
        self.db_path: Path = self.data_dir / "gametracker_db.json"
        self.state: Dict[str, Any] = self._default_state()
        self.load()
        logger.log("Storage", f"Active storage [{self.storage_mode}]: {self.data_dir}")

    @staticmethod
    def _default_state() -> Dict[str, Any]:
        return {
            "games": [],
            "rawgKey": "",
            "apiKeyUpdatedAt": None,
            "theme": "rado",
            "lang": "en",
            "soundEnabled": True,
            "customLaunchers": [],
            "goty": {},
            "gotyUpdatedAt": 0,
            "sessions": [],
            "desktopSettings": copy.deepcopy(DEFAULT_DESKTOP_SETTINGS),
        }

    def _register_launcher_locked(self, name: Any) -> str:
        cleaned = clean_launcher_name(name)
        customs = self.state.setdefault("customLaunchers", [])
        if cleaned not in STANDARD_LAUNCHERS and cleaned not in customs:
            customs.append(cleaned)
        return cleaned

    def normalize_game_dict(self, raw: Dict[str, Any], preserve_from: Optional[Dict[str, Any]] = None, default_updated_at: Optional[int] = None) -> Dict[str, Any]:
        hours, minutes, _ = extract_hours_from_raw(raw)
        rating_raw = raw.get("rating")
        rating: Optional[int] = None
        if _has_numeric(rating_raw):
            r = int(round(_parse_num(rating_raw)))
            if 1 <= r <= 10:
                rating = r

        copies_raw = raw.get("copies")
        copies: List[Dict[str, Any]] = []
        if isinstance(copies_raw, list) and len(copies_raw) > 0:
            for c in copies_raw:
                if isinstance(c, dict):
                    pdate = _normalize_iso_date(c.get("purchaseDate"))
                    c_entry: Dict[str, Any] = {
                        "platform": self._register_launcher_locked(c.get("platform") or c.get("launcher") or "Unknown"),
                        "price": max(0.0, _parse_num(c.get("price", 0))),
                    }
                    if pdate:
                        c_entry["purchaseDate"] = pdate
                    copies.append(c_entry)
        if not copies and "copies" not in raw and preserve_from and isinstance(preserve_from.get("copies"), list) and preserve_from["copies"]:
            copies = copy.deepcopy(preserve_from["copies"])
        if not copies:
            copies = [{
                "platform": self._register_launcher_locked(raw.get("platform") or raw.get("launcher") or "Unknown"),
                "price": max(0.0, _parse_num(raw.get("price", 0))),
            }]

        genres: List[str] = []
        if isinstance(raw.get("genres"), list):
            genres = [str(x).strip() for x in raw["genres"] if str(x).strip()]
        elif isinstance(raw.get("genre"), str) and raw["genre"].strip():
            genres = [x.strip() for x in raw["genre"].split(",") if x.strip()]
        seen_g = set()
        uniq_g = []
        for gn in genres:
            if gn not in seen_g:
                seen_g.add(gn)
                uniq_g.append(gn)
        if raw.get("primaryGenre") and raw["primaryGenre"] in uniq_g:
            pg = raw["primaryGenre"]
            uniq_g = [pg] + [x for x in uniq_g if x != pg]

        rel_date, rel_year = normalize_release_info(
            raw.get("releaseDate") or raw.get("released"),
            raw.get("releaseYear") or raw.get("year"),
        )

        gid = str(raw.get("id") or f"g_{int(time.time() * 1000)}_{uuid.uuid4().hex[:8]}").strip()
        status = normalize_status(raw.get("status"))

        est_raw = raw.get("estimatedHours")
        est_hours: Optional[float] = None
        if _has_numeric(est_raw):
            ev = _parse_num(est_raw)
            if ev > 0:
                est_hours = round(ev, 1)

        completed_at = _normalize_iso_date(raw.get("completedAt")) if status == "Completed" else ""
        is_100 = bool(raw.get("is100Percent", False))
        is_endless = bool(raw.get("isEndless", False))

        exe_names_raw = raw.get("exeNames")
        if not isinstance(exe_names_raw, list):
            exe_names_raw = preserve_from.get("exeNames", []) if preserve_from else []
        exe_names: List[str] = []
        seen_exe = set()
        for ex_item in exe_names_raw:
            ce = _clean_exe_name(ex_item)
            if ce and ce.lower() not in seen_exe:
                seen_exe.add(ce.lower())
                exe_names.append(ce)

        media_list = raw.get("media")
        if not isinstance(media_list, list):
            media_list = preserve_from.get("media", []) if preserve_from else []

        banner_media_id = raw.get("bannerMediaId")
        if banner_media_id is None and preserve_from:
            banner_media_id = preserve_from.get("bannerMediaId", "")

        raw_cover_str = str(raw.get("cover") or "").strip() if "cover" in raw else None
        prev_cover_str = str(preserve_from.get("cover") or "").strip() if preserve_from else ""
        local_cover = raw.get("localCover")
        if raw_cover_str is not None and raw_cover_str.startswith("local://"):
            local_cover = Path(raw_cover_str[len("local://"):]).name
        elif raw_cover_str is not None and raw_cover_str != prev_cover_str:
            # Cover explicitly changed to empty or a new online URL -> drop stale localCover
            if not local_cover:
                local_cover = ""
        elif not local_cover and preserve_from:
            local_cover = preserve_from.get("localCover", "")

        hltb_data = raw.get("hltbData")
        if hltb_data is None and preserve_from:
            hltb_data = copy.deepcopy(preserve_from.get("hltbData"))
        if not isinstance(hltb_data, dict):
            hltb_data = None

        if "estimatedManual" in raw:
            est_manual = bool(raw.get("estimatedManual"))
        elif preserve_from is not None:
            est_manual = bool(preserve_from.get("estimatedManual", False))
        else:
            est_manual = bool(est_hours is not None and not hltb_data)

        out: Dict[str, Any] = {
            "id": gid,
            "title": str(raw.get("title") or raw.get("name") or "Untitled").strip(),
            "status": status,
            "hours": hours,
            "minutes": minutes,
            "rating": rating,
            "lastPlayed": str(raw.get("lastPlayed") or "").strip()[:10],
            "notes": str(raw.get("notes") if raw.get("notes") is not None else (raw.get("note") or "")),
            "cover": str(raw.get("cover") or raw.get("coverUrl") or raw.get("image") or "").strip(),
            "genres": uniq_g,
            "releaseDate": rel_date,
            "releaseYear": rel_year,
            "copies": copies,
            "updatedAt": _parse_timestamp_ms(raw.get("updatedAt"), default=int(time.time() * 1000) if default_updated_at is None else int(default_updated_at)),
            "exeNames": list(exe_names),
            "media": list(media_list),
            "bannerMediaId": str(banner_media_id or ""),
            "estimatedHours": est_hours,
            "completedAt": completed_at,
            "is100Percent": is_100,
            "isEndless": is_endless,
            "localCover": str(local_cover or ""),
            "hltbData": hltb_data,
            "estimatedManual": est_manual,
        }

        if preserve_from:
            for k in ("_exactMinutes", "_trackerUpdatedAt", "_preTrackerHours"):
                if k in raw:
                    out[k] = raw[k]
                elif k in preserve_from:
                    out[k] = preserve_from[k]
        else:
            for k in ("_exactMinutes", "_trackerUpdatedAt", "_preTrackerHours"):
                if k in raw:
                    out[k] = raw[k]

        return out

    def load(self) -> Dict[str, Any]:
        with self._lock:
            if not self.db_path.exists():
                self.state = self._default_state()
                self.save()
                return self.state
            try:
                raw = _sanitize_nonfinite(json.loads(self.db_path.read_text(encoding="utf-8-sig")))
                if not isinstance(raw, dict):
                    raise ValueError(f"Database root must be a JSON object, got {type(raw).__name__}")
                merged = self._default_state()
                merged.update(raw)
                ds = copy.deepcopy(DEFAULT_DESKTOP_SETTINGS)
                if isinstance(raw.get("desktopSettings"), dict):
                    raw_ds = raw["desktopSettings"]
                    ds.update(raw_ds)
                    if "bgGlassIntensity" not in raw_ds and "bgGlassCards" in raw_ds:
                        ds["bgGlassIntensity"] = 40 if raw_ds.get("bgGlassCards") else 0
                ws = dict(DEFAULT_WINDOW_STATE)
                if isinstance(ds.get("windowState"), dict):
                    ws.update(ds["windowState"])
                ds["windowState"] = ws
                if not isinstance(ds.get("sidebarIcons"), dict):
                    ds["sidebarIcons"] = {}
                merged["desktopSettings"] = ds
                if not isinstance(merged.get("sessions"), list):
                    merged["sessions"] = []
                else:
                    merged["sessions"] = [s for s in merged["sessions"] if isinstance(s, dict)]
                if not isinstance(merged.get("games"), list):
                    merged["games"] = []
                if not isinstance(merged.get("customLaunchers"), list):
                    merged["customLaunchers"] = []
                if not isinstance(merged.get("goty"), dict):
                    merged["goty"] = {}
                self.state = merged
                self.state["games"] = [
                    self.normalize_game_dict(g, preserve_from=g)
                    for g in self.state["games"]
                    if isinstance(g, dict) and not g.get("deletedAt")
                ]
                self._last_saved_hash = hashlib.sha1(
                    json.dumps(self.state, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
                ).hexdigest()
                self._dirty_since_backup = False
            except Exception as exc:
                logger.log("Storage", f"Failed to load DB: {exc}", "ERROR")
                try:
                    if self.db_path.exists():
                        ts_tag = datetime.now().strftime("%Y%m%d_%H%M%S")
                        corrupt_bak = self.db_path.with_name(f"gametracker_db.corrupt_{ts_tag}.json")
                        shutil.copy2(self.db_path, corrupt_bak)
                        logger.log("Storage", f"Preserved corrupt DB copy at {corrupt_bak.name}", "WARN")
                except Exception:
                    pass
                self.state = self._default_state()
            return self.state

    def save(self) -> None:
        """Thread-safe atomic write with payload-hash deduplication & Windows rename retry."""
        with self._lock:
            payload = json.dumps(self.state, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            payload_hash = hashlib.sha1(payload.encode("utf-8")).hexdigest()
            if payload_hash == self._last_saved_hash and self.db_path.exists():
                return
            self.data_dir.mkdir(parents=True, exist_ok=True)
            tmp_path = self.db_path.with_name(f"{self.db_path.name}.{threading.get_ident()}.tmp")
            tmp_path.write_text(payload, encoding="utf-8")
            last_exc: Optional[Exception] = None
            for attempt in range(6):
                try:
                    os.replace(tmp_path, self.db_path)
                    self._last_saved_hash = payload_hash
                    self._dirty_since_backup = True
                    return
                except PermissionError as exc:
                    last_exc = exc
                    time.sleep(0.05 * (attempt + 1))
                except Exception as exc:
                    last_exc = exc
                    break
            try:
                if tmp_path.exists():
                    tmp_path.unlink()
            except Exception:
                pass
            if last_exc:
                logger.log("Storage", f"Atomic save failed: {last_exc}", "ERROR")
                raise last_exc

    def get_state_for_ui(self) -> Dict[str, Any]:
        with self._lock:
            snap = dict(self.state)
            snap["sessions"] = [dict(s) for s in self.state.get("sessions", []) if isinstance(s, dict)]
            snap["customLaunchers"] = list(self.state.get("customLaunchers", []))
            raw_goty = self.state.get("goty", {})
            snap["goty"] = {k: list(v) for k, v in raw_goty.items() if isinstance(v, list)} if isinstance(raw_goty, dict) else {}
            raw_ds = self.state.get("desktopSettings", {})
            if isinstance(raw_ds, dict):
                ds_copy = dict(raw_ds)
                if isinstance(ds_copy.get("ignoredProcesses"), list):
                    ds_copy["ignoredProcesses"] = list(ds_copy["ignoredProcesses"])
                if isinstance(ds_copy.get("statsCardOrder"), list):
                    ds_copy["statsCardOrder"] = list(ds_copy["statsCardOrder"])
                if isinstance(ds_copy.get("sidebarIcons"), dict):
                    ds_copy["sidebarIcons"] = dict(ds_copy["sidebarIcons"])
                if isinstance(ds_copy.get("windowState"), dict):
                    ds_copy["windowState"] = dict(ds_copy["windowState"])
                snap["desktopSettings"] = ds_copy

            self.covers_dir.mkdir(parents=True, exist_ok=True)
            existing_covers = set()
            try:
                with os.scandir(self.covers_dir) as it:
                    for entry in it:
                        if entry.is_file():
                            existing_covers.add(entry.name)
            except OSError:
                pass
            games_out = []
            for g in self.state.get("games", []):
                gcopy = dict(g)
                if isinstance(gcopy.get("copies"), list):
                    gcopy["copies"] = [dict(c) for c in gcopy["copies"] if isinstance(c, dict)]
                if isinstance(gcopy.get("genres"), list):
                    gcopy["genres"] = list(gcopy["genres"])
                if isinstance(gcopy.get("exeNames"), list):
                    gcopy["exeNames"] = list(gcopy["exeNames"])
                if isinstance(gcopy.get("media"), list):
                    gcopy["media"] = [dict(m) for m in gcopy["media"] if isinstance(m, dict)]
                if isinstance(gcopy.get("hltbData"), dict):
                    gcopy["hltbData"] = dict(gcopy["hltbData"])
                lc = Path(str(gcopy.get("localCover") or "")).name
                if not lc and str(gcopy.get("cover") or "").startswith("local://"):
                    lc = Path(str(gcopy["cover"])[len("local://"):]).name
                if lc and lc in existing_covers:
                    gcopy["localCoverUri"] = (self.covers_dir / lc).as_uri()
                else:
                    gcopy["localCoverUri"] = ""
                games_out.append(gcopy)
            snap["games"] = games_out
            return snap

    def get_storage_info(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "mode": self.storage_mode,
                "activeDir": str(self.data_dir),
                "standardDir": str(get_standard_app_data_dir()),
                "portableDir": str(get_portable_data_dir()),
                "customDir": self.custom_storage_dir,
                "fallbackWarning": self.fallback_warning,
            }

    def switch_storage_location(
        self,
        mode: str,
        custom_dir: str = "",
        copy_data: bool = True,
    ) -> Dict[str, Any]:
        with self._lock:
            clean_mode = str(mode or "standard").strip().lower()
            if clean_mode not in ("standard", "portable", "custom"):
                return {"ok": False, "error": "Invalid storage mode."}

            clean_custom = str(custom_dir or "").strip()
            if clean_mode == "portable":
                target_dir = get_portable_data_dir()
            elif clean_mode == "custom":
                if not clean_custom:
                    return {"ok": False, "error": "Please select a custom folder first."}
                target_dir = Path(clean_custom)
            else:
                target_dir = get_standard_app_data_dir()

            ok, err = is_dir_writable(target_dir)
            if not ok:
                return {
                    "ok": False,
                    "error": (
                        f"The selected folder is not writable ({err}). "
                        f"Please pick a folder outside C:\\Program Files."
                    ),
                }

            old_dir = self.data_dir
            old_res = old_dir.resolve()
            tgt_res = target_dir.resolve()
            same_dir = old_res == tgt_res
            if not same_dir:
                nested = False
                try:
                    tgt_res.relative_to(old_res)
                    nested = True
                except ValueError:
                    pass
                try:
                    old_res.relative_to(tgt_res)
                    nested = True
                except ValueError:
                    pass
                if nested:
                    return {
                        "ok": False,
                        "error": "Target folder cannot be inside the current data folder (or vice versa). Please choose a separate folder.",
                    }
            self.save()

            copied_files = 0
            if copy_data and not same_dir:
                tmp_db: Optional[Path] = None
                try:
                    target_db = target_dir / "gametracker_db.json"
                    if self.db_path.exists():
                        if target_db.exists():
                            ts_mig = datetime.now().strftime("%Y%m%d_%H%M%S")
                            mig_bak = target_dir / f"gametracker_db.pre_migrate_{ts_mig}.json"
                            shutil.copy2(target_db, mig_bak)
                        tmp_db = target_dir / f".gametracker_db.migrate.{os.getpid()}.tmp"
                        shutil.copy2(self.db_path, tmp_db)
                        os.replace(tmp_db, target_db)
                        tmp_db = None
                        copied_files += 1
                    for sub in ("media", "backups"):
                        src_sub = old_dir / sub
                        dst_sub = target_dir / sub
                        dst_sub.mkdir(parents=True, exist_ok=True)
                        if src_sub.exists():
                            for item in src_sub.rglob("*"):
                                if item.is_file():
                                    rel = item.relative_to(src_sub)
                                    dst_file = dst_sub / rel
                                    dst_file.parent.mkdir(parents=True, exist_ok=True)
                                    shutil.copy2(item, dst_file)
                                    copied_files += 1
                except Exception as exc:
                    if tmp_db is not None:
                        try:
                            if tmp_db.exists():
                                tmp_db.unlink()
                        except OSError:
                            pass
                    logger.log("Storage", f"Migration copy failed: {exc}", "ERROR")
                    return {"ok": False, "error": f"Migration copy failed: {exc}"}

            portable_flag = target_dir / "portable.flag"
            if clean_mode == "portable":
                try:
                    portable_flag.write_text("GameTracker Portable Mode\n", encoding="utf-8")
                except Exception:
                    pass
            elif self.storage_mode == "portable" and not same_dir:
                old_flag = old_dir / "portable.flag"
                try:
                    if old_flag.exists():
                        old_flag.unlink()
                except Exception:
                    pass

            cfg_path = _get_storage_config_path()
            cfg_payload = {
                "mode": clean_mode,
                "customDir": clean_custom if clean_mode == "custom" else "",
                "updatedAt": datetime.now().isoformat(timespec="seconds"),
            }
            cfg_tmp = cfg_path.with_name(f"{cfg_path.name}.{os.getpid()}.tmp")
            try:
                cfg_tmp.write_text(json.dumps(cfg_payload, ensure_ascii=False, indent=2), encoding="utf-8")
                os.replace(cfg_tmp, cfg_path)
            except Exception:
                try:
                    if cfg_tmp.exists():
                        cfg_tmp.unlink()
                except OSError:
                    pass
                raise

            self.storage_mode = clean_mode
            self.custom_storage_dir = clean_custom if clean_mode == "custom" else ""
            self.fallback_warning = ""
            self.data_dir = target_dir
            self.media_dir = target_dir / "media"
            self.covers_dir = self.media_dir / "covers"
            self.db_path = target_dir / "gametracker_db.json"
            (self.data_dir / "backups").mkdir(parents=True, exist_ok=True)
            self.media_dir.mkdir(parents=True, exist_ok=True)
            self.covers_dir.mkdir(parents=True, exist_ok=True)
            self._cover_color_cache.clear()
            self._invalidate_backup_cache_locked()
            self._last_saved_hash = ""
            self.load()

            logger.log("Storage", f"Switched storage to [{clean_mode}]: {target_dir} (copied {copied_files} files)")
            return {
                "ok": True,
                "copiedFiles": copied_files,
                "info": self.get_storage_info(),
            }

    # -------- Game CRUD, Batch & Undo --------
    def _create_undo_token_locked(self, kind: str, payload: Dict[str, Any]) -> str:
        now = time.time()
        self._undo_stack = {k: v for k, v in self._undo_stack.items() if now - v["ts"] < 120}
        token = f"undo_{int(now * 1000)}_{len(self._undo_stack)}"
        self._undo_stack[token] = {"kind": kind, "payload": copy.deepcopy(payload), "ts": now}
        return token

    def restore_undo(self, token: str) -> Dict[str, Any]:
        with self._lock:
            entry = self._undo_stack.pop(str(token or ""), None)
            if not entry:
                return {"ok": False, "error": "Undo entry has expired."}
            kind = entry["kind"]
            payload = entry["payload"]
            if kind == "delete_games":
                existing_ids = {g["id"] for g in self.state.get("games", [])}
                restored = 0
                for g in payload.get("games", []):
                    if g["id"] not in existing_ids:
                        self.state["games"].insert(0, g)
                        existing_ids.add(g["id"])
                        restored += 1
                if payload.get("sessions"):
                    existing_sids = {s.get("id") for s in self.state.get("sessions", [])}
                    for sess in payload["sessions"]:
                        if sess.get("id") not in existing_sids:
                            self.state.setdefault("sessions", []).append(sess)
                            existing_sids.add(sess.get("id"))
                if "goty" in payload:
                    self.state["goty"] = payload["goty"]
                    self.state["gotyUpdatedAt"] = payload.get("gotyUpdatedAt", int(time.time() * 1000))
                self.save()
                logger.log("Storage", f"Undo restored {restored} game(s)")
                return {"ok": True, "kind": kind, "restored": restored}
            elif kind == "delete_session":
                sess = payload.get("session")
                if isinstance(sess, dict):
                    sid = sess.get("id")
                    gid = sess.get("gameId")
                    existing_sids = {s.get("id") for s in self.state.get("sessions", [])}
                    target_game = next((g for g in self.state.get("games", []) if g.get("id") == gid), None)
                    if sid not in existing_sids and target_game is not None:
                        self.state.setdefault("sessions", []).append(sess)
                        self._adjust_game_minutes_locked(gid, float(sess.get("durationMin") or 0))
                        day_iso = str(sess.get("start") or "")[:10]
                        if re.match(r"^\d{4}-\d{2}-\d{2}$", day_iso):
                            if not target_game.get("lastPlayed") or day_iso > str(target_game.get("lastPlayed")):
                                target_game["lastPlayed"] = day_iso
                        self.save()
                        logger.log("Storage", f"Undo restored session {sid}")
                        return {"ok": True, "kind": kind}
                    return {"ok": False, "error": "Associated game no longer exists or session already restored."}
            return {"ok": False, "error": "Unknown undo type."}

    def upsert_game(self, game_data: Dict[str, Any], defer_save: bool = False) -> Dict[str, Any]:
        with self._lock:
            if not isinstance(game_data, dict):
                return {"ok": False, "error": "Invalid game data."}
            gid = str(game_data.get("id") or "").strip()
            existing_idx = next((i for i, g in enumerate(self.state["games"]) if g.get("id") == gid), None) if gid else None
            existing = self.state["games"][existing_idx] if existing_idx is not None else None

            norm = self.normalize_game_dict(game_data, preserve_from=existing)
            if isinstance(game_data.get("hltbData"), dict):
                norm["hltbData"] = copy.deepcopy(game_data["hltbData"])
                norm["estimatedManual"] = False
            elif "estimatedHours" in game_data:
                if norm["estimatedHours"] is None:
                    norm["estimatedManual"] = False
                elif existing is None:
                    norm["estimatedManual"] = True
                else:
                    old_est = existing.get("estimatedHours")
                    if old_est is None or abs(float(norm["estimatedHours"]) - float(old_est)) >= 0.05:
                        norm["estimatedManual"] = True
            if norm["status"] != "Completed":
                norm["completedAt"] = ""
            elif not norm.get("completedAt"):
                if not existing or existing.get("status") != "Completed":
                    norm["completedAt"] = _today_iso()

            if existing is not None:
                if abs(float(norm["hours"]) - float(existing.get("hours") or 0)) >= 0.005:
                    norm["_exactMinutes"] = round(float(norm["hours"]) * 60.0, 4)
                    norm.pop("_preTrackerHours", None)
                self.state["games"][existing_idx] = norm
            else:
                norm["_exactMinutes"] = round(float(norm["hours"]) * 60.0, 4)
                self.state["games"].insert(0, norm)

            if not defer_save:
                self.save()
            return {"ok": True, "game": copy.deepcopy(norm)}

    def patch_game(self, game_id: str, patch: Dict[str, Any]) -> Dict[str, Any]:
        """Atomically merges a partial patch onto the freshest game record under lock (never overwrites tracker hours)."""
        with self._lock:
            gid = str(game_id or "").strip()
            if not gid or not isinstance(patch, dict):
                return {"ok": False, "error": "Invalid game patch."}
            existing = next((g for g in self.state.get("games", []) if g.get("id") == gid), None)
            if not existing:
                return {"ok": False, "error": "Game not found."}
            merged = copy.deepcopy(existing)
            for k, v in patch.items():
                if k in ("id", "_exactMinutes", "_preTrackerHours"):
                    continue
                merged[k] = copy.deepcopy(v)
            if "cover" in patch and "localCover" not in patch:
                new_cov = str(patch.get("cover") or "").strip()
                if new_cov != str(existing.get("cover") or "").strip():
                    merged["localCover"] = ""
            if "hltbData" not in patch:
                # Let normalize_game_dict(preserve_from=existing) preserve existing hltbData
                # without tricking upsert_game() into resetting estimatedManual=False.
                merged.pop("hltbData", None)
            merged["id"] = gid
            merged["updatedAt"] = int(patch.get("updatedAt") or int(time.time() * 1000))
            return self.upsert_game(merged)

    def delete_games(self, game_ids: List[str]) -> Dict[str, Any]:
        with self._lock:
            id_set = {str(x) for x in (game_ids or []) if x}
            if not id_set:
                return {"ok": False, "error": "No games selected."}
            removed = [g for g in self.state["games"] if g.get("id") in id_set]
            if not removed:
                return {"ok": False, "error": "Game not found."}

            removed_sessions = [s for s in self.state.get("sessions", []) if s.get("gameId") in id_set]
            undo_token = self._create_undo_token_locked("delete_games", {
                "games": removed,
                "sessions": removed_sessions,
                "goty": copy.deepcopy(self.state.get("goty", {})),
                "gotyUpdatedAt": self.state.get("gotyUpdatedAt", 0),
            })

            for rg in removed:
                lc_name = Path(str(rg.get("localCover") or "")).name
                if lc_name:
                    self._cover_color_cache.pop(lc_name, None)
            self.state["games"] = [g for g in self.state["games"] if g.get("id") not in id_set]
            if removed_sessions:
                self.state["sessions"] = [s for s in self.state.get("sessions", []) if s.get("gameId") not in id_set]
            goty_changed = False
            for yr, arr in list(self.state.get("goty", {}).items()):
                if isinstance(arr, list):
                    new_arr = [None if x in id_set else x for x in arr]
                    if new_arr != arr:
                        self.state["goty"][yr] = new_arr
                        goty_changed = True
            if goty_changed:
                self.state["gotyUpdatedAt"] = int(time.time() * 1000)

            self.save()
            logger.log("Storage", f"Deleted {len(removed)} game(s)")
            return {"ok": True, "deletedCount": len(removed), "undoToken": undo_token}

    def batch_update_games(self, game_ids: List[str], updates: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            id_set = {str(x) for x in (game_ids or []) if x}
            if not id_set or not isinstance(updates, dict):
                return {"ok": False, "error": "Invalid batch update."}
            count = 0
            now_ms = int(time.time() * 1000)
            for g in self.state["games"]:
                if g.get("id") not in id_set:
                    continue
                if "status" in updates and updates["status"]:
                    new_st = normalize_status(updates["status"])
                    if new_st == "Completed":
                        if g.get("status") != "Completed" and not g.get("completedAt"):
                            g["completedAt"] = _today_iso()
                    else:
                        g["completedAt"] = ""
                    g["status"] = new_st
                if "addGenre" in updates and str(updates["addGenre"]).strip():
                    gn = str(updates["addGenre"]).strip()
                    if gn not in g.setdefault("genres", []):
                        g["genres"].append(gn)
                if "setLauncher" in updates and str(updates["setLauncher"]).strip():
                    ln = self._register_launcher_locked(updates["setLauncher"])
                    if g.get("copies"):
                        g["copies"][0]["platform"] = ln
                    else:
                        g["copies"] = [{"platform": ln, "price": 0.0}]
                if "is100Percent" in updates and updates["is100Percent"] is not None:
                    g["is100Percent"] = bool(updates["is100Percent"])
                if "isEndless" in updates and updates["isEndless"] is not None:
                    g["isEndless"] = bool(updates["isEndless"])
                g["updatedAt"] = now_ms
                count += 1
            if count:
                self.save()
            return {"ok": True, "updatedCount": count}

    def update_app_prefs(self, partial: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            if not isinstance(partial, dict):
                return {"ok": False}
            if "theme" in partial and partial["theme"] in ("rado", "midnight", "oled", "cyberpunk", "retro", "ember"):
                self.state["theme"] = partial["theme"]
            if "lang" in partial:
                self.state["lang"] = "de" if partial["lang"] == "de" else "en"
            if "soundEnabled" in partial:
                self.state["soundEnabled"] = bool(partial["soundEnabled"])
            if "rawgKey" in partial:
                self.state["rawgKey"] = str(partial["rawgKey"] or "").strip()
                self.state["apiKeyUpdatedAt"] = int(time.time() * 1000)
            if "customLaunchers" in partial and isinstance(partial["customLaunchers"], list):
                cleaned = []
                for l in partial["customLaunchers"]:
                    c = clean_launcher_name(l)
                    if c not in STANDARD_LAUNCHERS and c not in cleaned:
                        cleaned.append(c)
                self.state["customLaunchers"] = cleaned
            if "goty" in partial and isinstance(partial["goty"], dict):
                clean_goty: Dict[str, List[Optional[str]]] = {}
                for yr_k, arr in partial["goty"].items():
                    yr_s = str(yr_k or "").strip()
                    if not re.match(r"^(19[7-9]\d|20\d\d|2100)$", yr_s) or not isinstance(arr, list):
                        continue
                    slots: List[Optional[str]] = [None, None, None, None, None]
                    seen_yr = set()
                    for idx, val in enumerate(arr[:5]):
                        if isinstance(val, str) and val.strip() and val.strip() not in seen_yr:
                            slots[idx] = val.strip()
                            seen_yr.add(val.strip())
                    clean_goty[yr_s] = slots
                self.state["goty"] = clean_goty
                self.state["gotyUpdatedAt"] = int(time.time() * 1000)
            self.save()
            return {"ok": True}

    def reset_database(self) -> Dict[str, Any]:
        with self._lock:
            self.create_auto_backup(reason="pre_reset")
            self.state["games"] = []
            self.state["customLaunchers"] = []
            self.state["goty"] = {}
            self.state["gotyUpdatedAt"] = 0
            self.state["sessions"] = []
            self._cover_color_cache.clear()
            self._invalidate_backup_cache_locked()
            self.save()
            logger.log("Storage", "Database reset (pre_reset backup created)", "WARN")
            return {"ok": True}

    # -------- Tracker Playtime --------
    def apply_tracker_minutes(
        self,
        game_id: str,
        delta_minutes: float,
        last_played_iso: str,
        auto_activate_backlog: bool = False,
    ) -> Optional[float]:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") != game_id:
                    continue
                cur_hours = float(g.get("hours") or 0)
                if "_preTrackerHours" not in g:
                    g["_preTrackerHours"] = cur_hours
                exact_min = float(g.get("_exactMinutes") if g.get("_exactMinutes") is not None else cur_hours * 60.0)
                if delta_minutes > 0:
                    exact_min += float(delta_minutes)
                    g["_exactMinutes"] = round(exact_min, 4)
                    g["minutes"] = int(round(exact_min))
                    g["hours"] = round(exact_min / 60.0, 2)
                g["lastPlayed"] = last_played_iso
                if auto_activate_backlog and g.get("status") == "Backlog":
                    g["status"] = "Active"
                now_ms = int(time.time() * 1000)
                g["updatedAt"] = now_ms
                g["_trackerUpdatedAt"] = now_ms
                return float(g.get("hours") or 0)
            return None

    def record_tracker_session(self, session_entry: Dict[str, Any]) -> None:
        """Thread-safely appends a finalized auto-tracker session and persists DB."""
        with self._lock:
            self.state.setdefault("sessions", []).append(copy.deepcopy(session_entry))
            self.save()

    def set_game_status_active_if_backlog(self, game_id: str) -> bool:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") == game_id and g.get("status") == "Backlog":
                    g["status"] = "Active"
                    g["updatedAt"] = int(time.time() * 1000)
                    self.save()
                    return True
            return False

    def set_game_exes(self, game_id: str, exe_names: List[str], defer_save: bool = False) -> bool:
        with self._lock:
            cleaned = []
            seen = set()
            for name in exe_names:
                n = _clean_exe_name(name)
                if not n:
                    continue
                low = n.lower()
                if low not in seen:
                    seen.add(low)
                    cleaned.append(n)

            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    g["exeNames"] = cleaned
                    g["updatedAt"] = int(time.time() * 1000)
                    if not defer_save:
                        self.save()
                    return True
            return False

    def set_hltb_result_if_missing(
        self,
        game_id: str,
        hours_val: float,
        hltb_data: Optional[Dict[str, Any]] = None,
        defer_save: bool = False,
    ) -> bool:
        """Stores 3-value hltbData + estimatedHours unless the game has a protected manual value."""
        with self._lock:
            val = round(float(hours_val or 0), 1)
            if val <= 0:
                return False
            metric = str(self.state.get("desktopSettings", {}).get("hltbMetric") or "main_extra")
            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    if g.get("estimatedManual"):
                        return False
                    if g.get("estimatedHours") and g.get("hltbData"):
                        return False
                    if isinstance(hltb_data, dict):
                        g["hltbData"] = copy.deepcopy(hltb_data)
                        picked, _ = pick_hours_from_hltb_data(hltb_data, metric)
                        if picked:
                            val = picked
                    g["estimatedHours"] = val
                    g["estimatedManual"] = False
                    g["updatedAt"] = int(time.time() * 1000)
                    if not defer_save:
                        self.save()
                    return True
            return False

    def set_estimated_hours_if_missing(self, game_id: str, hours_val: float) -> bool:
        return self.set_hltb_result_if_missing(game_id, hours_val, None)

    def _apply_hltb_metric_locked(self, metric: str) -> int:
        changed = 0
        for g in self.state.get("games", []):
            if g.get("estimatedManual"):
                continue
            hdata = g.get("hltbData")
            if not isinstance(hdata, dict):
                continue
            val, _ = pick_hours_from_hltb_data(hdata, metric)
            if val and g.get("estimatedHours") != val:
                g["estimatedHours"] = val
                changed += 1
        return changed

    def mark_web_export_now(self) -> str:
        with self._lock:
            ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
            ds = self.state.setdefault("desktopSettings", copy.deepcopy(DEFAULT_DESKTOP_SETTINGS))
            ds["lastWebExportAt"] = ts
            self.save()
            return ts

    # -------- Local Cover Cache --------
    def cache_game_cover(self, game_id: str, force: bool = False, defer_save: bool = False) -> Dict[str, Any]:
        with self._lock:
            game = next((g for g in self.state.get("games", []) if g.get("id") == game_id), None)
            if not game:
                return {"ok": False, "error": "Game not found"}
            url = str(game.get("cover") or "").strip()
            if not url.startswith(("http://", "https://")):
                return {"ok": False, "error": "No valid online cover URL"}
            self.covers_dir.mkdir(parents=True, exist_ok=True)
            url_hash = hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]
            existing_name = game.get("localCover") or ""
            if not force and existing_name and existing_name.startswith(url_hash):
                p = self.covers_dir / existing_name
                if p.exists() and p.stat().st_size > 200:
                    return {"ok": True, "cached": True, "uri": p.as_uri()}

        if not _is_public_http_url(url):
            return {"ok": False, "error": "Blocked non-public cover URL"}
        try:
            opener = urllib.request.build_opener(_SafePublicRedirectHandler())
            req = urllib.request.Request(url, headers={"User-Agent": "GameTrackerPC/8.5"})
            with opener.open(req, timeout=8) as resp:
                ctype = (resp.headers.get("Content-Type") or "").lower()
                data = resp.read(5 * 1024 * 1024)
            if len(data) < 200 or not _validate_image_bytes(data):
                return {"ok": False, "error": "Invalid or non-image cover response"}
            ext = ".jpg"
            if "png" in ctype or url.lower().endswith(".png"):
                ext = ".png"
            elif "webp" in ctype or url.lower().endswith(".webp"):
                ext = ".webp"
            fname = f"{url_hash}{ext}"

            with self._lock:
                g = next((x for x in self.state.get("games", []) if x.get("id") == game_id), None)
                if not g or str(g.get("cover") or "").strip() != url:
                    return {"ok": False, "stale": True, "error": "Cover changed during download"}
                self.covers_dir.mkdir(parents=True, exist_ok=True)
                target = self.covers_dir / fname
                target.write_bytes(data)
                g["localCover"] = fname
                if not defer_save:
                    self.save()
                target_uri = target.as_uri()
            return {"ok": True, "cached": False, "file": fname, "uri": target_uri}
        except urllib.error.HTTPError as exc:
            logger.log("CoverCache", f"Cache HTTP error for {game_id}: {exc.code}", "WARN")
            return {"ok": False, "error": f"HTTP {exc.code}"}
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError) as exc:
            logger.log("CoverCache", f"Cache network error for {game_id}: {exc}", "WARN")
            return {"ok": False, "networkError": True, "error": str(exc)}
        except Exception as exc:
            logger.log("CoverCache", f"Cache failed for {game_id}: {exc}", "WARN")
            return {"ok": False, "error": str(exc)}

    def cache_all_covers(self) -> Dict[str, Any]:
        with self._lock:
            targets = [
                g["id"] for g in self.state.get("games", [])
                if str(g.get("cover") or "").startswith(("http://", "https://"))
            ]
        cached_now = 0
        already = 0
        failed = 0
        consec_net_err = 0
        aborted_offline = False
        for gid in targets:
            res = self.cache_game_cover(gid, force=False, defer_save=True)
            if res.get("ok"):
                consec_net_err = 0
                if res.get("cached"):
                    already += 1
                else:
                    cached_now += 1
            else:
                failed += 1
                if res.get("networkError"):
                    consec_net_err += 1
                    if consec_net_err >= 3:
                        aborted_offline = True
                        logger.log("CoverCache", "Aborted cover batch after 3 consecutive network errors (offline)", "WARN")
                        break
                else:
                    consec_net_err = 0
        if cached_now > 0:
            self.save()
        logger.log("CoverCache", f"Batch cover cache: {cached_now} new, {already} existing, {failed} failed")
        return {
            "ok": True,
            "new": cached_now,
            "existing": already,
            "failed": failed,
            "total": len(targets),
            "abortedOffline": aborted_offline,
        }

    def get_cover_cache_info(self) -> Dict[str, Any]:
        with self._lock:
            self.covers_dir.mkdir(parents=True, exist_ok=True)
            count = 0
            total_bytes = 0
            for f in self.covers_dir.iterdir():
                if f.is_file():
                    count += 1
                    try:
                        total_bytes += f.stat().st_size
                    except OSError:
                        pass
            return {
                "count": count,
                "totalBytes": total_bytes,
                "totalMB": round(total_bytes / (1024.0 * 1024.0), 2),
                "dir": str(self.covers_dir),
            }

    def clear_cover_cache(self) -> Dict[str, Any]:
        with self._lock:
            protected_files = set()
            for g in self.state.get("games", []):
                cov = str(g.get("cover") or "").strip()
                lc = str(g.get("localCover") or "").strip()
                if cov.startswith("local://"):
                    protected_files.add(Path(cov[len("local://"):]).name)
                if lc.startswith("custom_"):
                    protected_files.add(Path(lc).name)

            removed = 0
            if self.covers_dir.exists():
                for f in list(self.covers_dir.iterdir()):
                    if f.is_file() and f.name not in protected_files and not f.name.startswith("custom_"):
                        try:
                            f.unlink()
                            removed += 1
                        except Exception:
                            pass
            for g in self.state.get("games", []):
                cov = str(g.get("cover") or "").strip()
                lc = str(g.get("localCover") or "").strip()
                if lc and not cov.startswith("local://") and not lc.startswith("custom_"):
                    g["localCover"] = ""
            self._cover_color_cache.clear()
            self.save()
            logger.log("CoverCache", f"Cleared online cover cache ({removed} files; custom covers preserved)")
            return {"ok": True, "removed": removed, "info": self.get_cover_cache_info()}

    def reset_settings_only(self) -> Dict[str, Any]:
        """Resets UI/desktop settings to factory defaults without touching games, GOTY, sessions, or media."""
        with self._lock:
            prev_ws = copy.deepcopy(self.state.get("desktopSettings", {}).get("windowState", DEFAULT_WINDOW_STATE))
            prev_exp = str(self.state.get("desktopSettings", {}).get("lastWebExportAt") or "")
            self.state["theme"] = "rado"
            self.state["lang"] = "en"
            self.state["soundEnabled"] = True
            new_ds = copy.deepcopy(DEFAULT_DESKTOP_SETTINGS)
            new_ds["windowState"] = prev_ws
            new_ds["lastWebExportAt"] = prev_exp
            self.state["desktopSettings"] = new_ds
            self._invalidate_backup_cache_locked()
            self.save()
            logger.log("Storage", "App settings reset to defaults (library data untouched)")
            return {"ok": True}

    # -------- Media & Banners --------
    def get_game_media_dir(self, game_id: str, create: bool = True) -> Path:
        safe_id = "".join(c for c in str(game_id) if c.isalnum() or c in ("-", "_")) or "unknown"
        d = self.media_dir / safe_id
        if create:
            d.mkdir(parents=True, exist_ok=True)
        return d

    def get_media_file_path(self, game_id: str, media_id: str) -> Optional[Path]:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    for m in g.get("media", []):
                        if m.get("id") == media_id:
                            fname = Path(str(m.get("file") or "")).name
                            if not fname:
                                return None
                            fpath = self.get_game_media_dir(game_id, create=False) / fname
                            return fpath if fpath.is_file() else None
            return None

    def add_game_media(self, game_id: str, entry: Dict[str, Any], defer_save: bool = False) -> bool:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    g.setdefault("media", []).append(entry)
                    g["updatedAt"] = int(time.time() * 1000)
                    if not defer_save:
                        self.save()
                    return True
            return False

    def update_media_note(self, game_id: str, media_id: str, note: str) -> bool:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    for m in g.get("media", []):
                        if m.get("id") == media_id:
                            m["note"] = str(note or "")
                            self.save()
                            return True
            return False

    def set_game_banner_media(self, game_id: str, media_id: str) -> bool:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    g["bannerMediaId"] = str(media_id or "")
                    self.save()
                    return True
            return False

    def delete_media_item(self, game_id: str, media_id: str) -> bool:
        with self._lock:
            for g in self.state.get("games", []):
                if g.get("id") == game_id:
                    media_list = g.get("media", [])
                    target = next((m for m in media_list if m.get("id") == media_id), None)
                    if not target:
                        return False
                    fname = Path(str(target.get("file") or "")).name
                    file_path = (self.get_game_media_dir(game_id, create=False) / fname) if fname else None
                    try:
                        if file_path and file_path.is_file():
                            file_path.unlink()
                    except Exception as exc:
                        logger.log("Storage", f"Could not delete media file: {exc}", "WARN")
                    g["media"] = [m for m in media_list if m.get("id") != media_id]
                    if g.get("bannerMediaId") == media_id:
                        g["bannerMediaId"] = ""
                    self.save()
                    return True
            return False

    def list_all_media(self, game_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._lock:
            items: List[Dict[str, Any]] = []
            for g in self.state.get("games", []):
                gid = g.get("id")
                if not gid:
                    continue
                if game_id and gid != game_id:
                    continue
                media_entries = g.get("media") or []
                if not media_entries:
                    continue
                gdir = self.get_game_media_dir(gid, create=False)
                if not gdir.exists():
                    continue
                banner_id = g.get("bannerMediaId") or ""
                for m in media_entries:
                    fname = Path(str(m.get("file") or "")).name
                    if not fname:
                        continue
                    fpath = gdir / fname
                    if not fpath.is_file():
                        continue
                    items.append({
                        "id": m.get("id"),
                        "gameId": gid,
                        "gameTitle": g.get("title", "Unknown"),
                        "file": m.get("file"),
                        "url": fpath.as_uri(),
                        "createdAt": m.get("createdAt", ""),
                        "note": m.get("note", ""),
                        "sessionId": m.get("sessionId"),
                        "isBanner": bool(banner_id and m.get("id") == banner_id),
                    })
            items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
            return items

    # -------- Session CRUD + Session Notes --------
    def _adjust_game_minutes_locked(self, game_id: str, delta_minutes: float) -> None:
        if abs(delta_minutes) < 1e-6:
            return
        for g in self.state.get("games", []):
            if g.get("id") == game_id:
                cur_hours = float(g.get("hours") or 0)
                exact = float(g.get("_exactMinutes") if g.get("_exactMinutes") is not None else cur_hours * 60.0)
                exact = max(0.0, exact + float(delta_minutes))
                g["_exactMinutes"] = round(exact, 4)
                g["minutes"] = int(round(exact))
                g["hours"] = round(exact / 60.0, 2)
                now_ms = int(time.time() * 1000)
                g["updatedAt"] = now_ms
                g["_trackerUpdatedAt"] = now_ms
                return

    def add_manual_session(
        self,
        game_id: str,
        start_iso: str,
        duration_min: int,
        note: str = "",
        source: str = "Manual",
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        with self._lock:
            dur = max(1, min(1440, _safe_int(duration_min, 1)))
            game = next((g for g in self.state.get("games", []) if g.get("id") == game_id), None)
            if not game:
                return {"ok": False, "error": "Game not found."}
            try:
                start_dt = datetime.fromisoformat(str(start_iso).strip())
            except Exception:
                return {"ok": False, "error": "Invalid start date/time."}
            end_dt = start_dt + timedelta(minutes=dur)
            entry = {
                "id": str(session_id or "").strip() or f"s_man_{int(time.time() * 1000)}_{uuid.uuid4().hex[:6]}",
                "gameId": game_id,
                "gameTitle": game.get("title", "Unknown"),
                "exeName": source,
                "start": start_dt.isoformat(timespec="seconds"),
                "end": end_dt.isoformat(timespec="seconds"),
                "durationMin": dur,
                "manual": True,
                "note": str(note or "").strip(),
            }
            self.state.setdefault("sessions", []).append(entry)
            self._adjust_game_minutes_locked(game_id, float(dur))
            day_iso = start_dt.strftime("%Y-%m-%d")
            if not game.get("lastPlayed") or day_iso > str(game.get("lastPlayed")):
                game["lastPlayed"] = day_iso
            self.save()
            logger.log("Storage", f"Session added ({source}): {game.get('title')} (+{dur} min)")
            return {"ok": True, "session": entry}

    def update_session(
        self,
        session_id: str,
        start_iso: str,
        duration_min: int,
        game_id: Optional[str] = None,
        note: Optional[str] = None,
    ) -> Dict[str, Any]:
        with self._lock:
            dur = max(1, min(1440, _safe_int(duration_min, 1)))
            sessions = self.state.get("sessions", [])
            sess = next((s for s in sessions if s.get("id") == session_id), None)
            if not sess:
                return {"ok": False, "error": "Session not found."}
            try:
                start_dt = datetime.fromisoformat(str(start_iso).strip())
            except Exception:
                return {"ok": False, "error": "Invalid start date/time."}

            old_gid = sess.get("gameId")
            old_dur = int(sess.get("durationMin") or 0)
            new_gid = game_id if game_id else old_gid
            new_game = next((g for g in self.state.get("games", []) if g.get("id") == new_gid), None)
            if not new_game:
                return {"ok": False, "error": "Target game not found."}

            if new_gid == old_gid:
                self._adjust_game_minutes_locked(old_gid, float(dur - old_dur))
            else:
                self._adjust_game_minutes_locked(old_gid, float(-old_dur))
                self._adjust_game_minutes_locked(new_gid, float(dur))

            end_dt = start_dt + timedelta(minutes=dur)
            sess["gameId"] = new_gid
            sess["gameTitle"] = new_game.get("title", sess.get("gameTitle", "Unknown"))
            sess["start"] = start_dt.isoformat(timespec="seconds")
            sess["end"] = end_dt.isoformat(timespec="seconds")
            sess["durationMin"] = dur
            if note is not None:
                sess["note"] = str(note).strip()
            day_iso = start_dt.strftime("%Y-%m-%d")
            if not new_game.get("lastPlayed") or day_iso > str(new_game.get("lastPlayed")):
                new_game["lastPlayed"] = day_iso
            self.save()
            logger.log("Storage", f"Session updated: {session_id} -> {dur} min")
            return {"ok": True, "session": sess}

    def update_session_note(self, session_id: str, note: str) -> Dict[str, Any]:
        with self._lock:
            for s in self.state.get("sessions", []):
                if s.get("id") == session_id:
                    s["note"] = str(note or "").strip()
                    self.save()
                    return {"ok": True}
            return {"ok": False, "error": "Session not found."}

    def delete_session(self, session_id: str) -> Dict[str, Any]:
        with self._lock:
            sessions = self.state.get("sessions", [])
            sess = next((s for s in sessions if s.get("id") == session_id), None)
            if not sess:
                return {"ok": False, "error": "Session not found."}
            undo_token = self._create_undo_token_locked("delete_session", {"session": sess})
            old_gid = sess.get("gameId")
            old_dur = int(sess.get("durationMin") or 0)
            self.state["sessions"] = [s for s in sessions if s.get("id") != session_id]
            if old_gid and old_dur > 0:
                self._adjust_game_minutes_locked(old_gid, float(-old_dur))
            self.save()
            logger.log("Storage", f"Session deleted: {session_id} (-{old_dur} min)")
            return {"ok": True, "undoToken": undo_token}

    # -------- 1:1 Web-JSON Export & Safe PC Merge-Import --------
    def build_web_export_payload(self, exclude_key: bool = True) -> Dict[str, Any]:
        """Builds a 100% clean Web-App / iPhone compatible JSON payload (strips all PC-only fields)."""
        with self._lock:
            key = "" if exclude_key else (self.state.get("rawgKey") or "")
            key_ts = None if exclude_key else self.state.get("apiKeyUpdatedAt")
            clean_games = []
            for g in self.state.get("games", []):
                if not isinstance(g, dict):
                    continue
                item = {k: copy.deepcopy(g[k]) for k in WEB_ALLOWED_GAME_KEYS if k in g}
                if str(item.get("cover") or "").startswith("local://"):
                    item["cover"] = ""
                item.setdefault("minutes", int(round(float(item.get("hours") or 0) * 60)))
                clean_games.append(item)

            return {
                "games": clean_games,
                "rawgKey": key,
                "apiKeyUpdatedAt": key_ts,
                "settings": {
                    "apiKey": key,
                    "apiKeyUpdatedAt": key_ts,
                },
                "theme": self.state.get("theme", "rado"),
                "lang": self.state.get("lang", "en"),
                "soundEnabled": self.state.get("soundEnabled", True),
                "customLaunchers": list(self.state.get("customLaunchers", [])),
                "goty": copy.deepcopy(self.state.get("goty", {})),
                "gotyUpdatedAt": int(self.state.get("gotyUpdatedAt") or 0),
                "exportedAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
            }

    def merge_web_json_payload(self, parsed: Any) -> Dict[str, Any]:
        with self._lock:
            parsed = _sanitize_nonfinite(parsed)
            incoming_games = (
                parsed if isinstance(parsed, list)
                else (parsed.get("games", []) if isinstance(parsed, dict) and isinstance(parsed.get("games"), list) else [])
            )
            incoming_goty = parsed.get("goty") if isinstance(parsed, dict) and isinstance(parsed.get("goty"), dict) else None
            if not incoming_games and not incoming_goty:
                return {"ok": False, "error": "Invalid JSON format (no games or GOTY entries found)."}

            safety = self.create_auto_backup(reason="pre_import")

            if isinstance(parsed, dict):
                raw_cl = parsed.get("customLaunchers")
                if isinstance(raw_cl, list):
                    for l in raw_cl:
                        if isinstance(l, str) and l.strip():
                            self._register_launcher_locked(l)
                settings_obj = parsed.get("settings") if isinstance(parsed.get("settings"), dict) else {}
                inc_key = parsed.get("rawgKey") or parsed.get("apiKey") or settings_obj.get("apiKey") or ""
                if inc_key and not self.state.get("rawgKey"):
                    self.state["rawgKey"] = str(inc_key).strip()
                    self.state["apiKeyUpdatedAt"] = (
                        _safe_int(parsed.get("apiKeyUpdatedAt"), 0)
                        or _safe_int(settings_obj.get("apiKeyUpdatedAt"), 0)
                        or int(time.time() * 1000)
                    )

            added = 0
            updated = 0
            by_id = {g["id"]: g for g in self.state["games"]}
            id_to_idx = {g["id"]: i for i, g in enumerate(self.state["games"])}
            by_title = {str(g.get("title") or "").lower(): g for g in self.state["games"]}
            id_map: Dict[str, str] = {}

            for raw in incoming_games:
                if not isinstance(raw, dict) or raw.get("deletedAt"):
                    continue
                _, _, playtime_found = extract_hours_from_raw(raw)
                norm = self.normalize_game_dict(raw, default_updated_at=0)
                match = by_id.get(norm["id"]) or by_title.get(str(norm.get("title") or "").lower())
                if match:
                    id_map[norm["id"]] = match["id"]
                    idx = id_to_idx[match["id"]]
                    inc_upd = _safe_int(norm.get("updatedAt"), 0)
                    loc_upd = _safe_int(match.get("updatedAt"), 0)
                    incoming_newer = inc_upd > loc_upd
                    primary = norm if incoming_newer else match
                    fallback = match if incoming_newer else norm

                    tracker_ts = _safe_int(match.get("_trackerUpdatedAt"), 0)
                    preserve_exact_min = False
                    merged_hours = primary["hours"]
                    if float(match.get("hours") or 0) == 0.0 and float(norm.get("hours") or 0) > 0.0:
                        merged_hours = norm["hours"]
                    elif incoming_newer and not playtime_found:
                        merged_hours = match["hours"]
                        preserve_exact_min = True
                    elif tracker_ts > 0 and float(match.get("hours") or 0) > float(norm.get("hours") or 0) and (
                        tracker_ts >= inc_upd or "exeNames" not in raw
                    ):
                        merged_hours = match["hours"]
                        preserve_exact_min = True
                    elif not incoming_newer:
                        preserve_exact_min = True

                    rel_date, rel_year = normalize_release_info(
                        primary.get("releaseDate") or fallback.get("releaseDate"),
                        primary.get("releaseYear") or fallback.get("releaseYear"),
                    )

                    merged_copies = copy.deepcopy(primary["copies"] if primary.get("copies") else fallback.get("copies", []))
                    fb_copies = fallback.get("copies") or []
                    if merged_copies and fb_copies:
                        used_fb = set()
                        for mc in merged_copies:
                            if mc.get("purchaseDate"):
                                continue
                            mc_plat = str(mc.get("platform") or "").strip().lower()
                            mc_price = round(float(mc.get("price") or 0.0), 2)
                            # Prefer exact platform + price match, else platform match
                            chosen_idx = None
                            for fi, fc in enumerate(fb_copies):
                                if fi in used_fb or not fc.get("purchaseDate"):
                                    continue
                                if str(fc.get("platform") or "").strip().lower() == mc_plat and round(float(fc.get("price") or 0.0), 2) == mc_price:
                                    chosen_idx = fi
                                    break
                            if chosen_idx is None:
                                for fi, fc in enumerate(fb_copies):
                                    if fi in used_fb or not fc.get("purchaseDate"):
                                        continue
                                    if str(fc.get("platform") or "").strip().lower() == mc_plat:
                                        chosen_idx = fi
                                        break
                            if chosen_idx is not None:
                                mc["purchaseDate"] = fb_copies[chosen_idx]["purchaseDate"]
                                used_fb.add(chosen_idx)

                    merged_game = self.normalize_game_dict({
                        **fallback,
                        **primary,
                        "id": match["id"],
                        "hours": merged_hours,
                        "minutes": int(round(merged_hours * 60.0)),
                        "cover": primary.get("cover") or fallback.get("cover") or "",
                        "genres": primary["genres"] if primary.get("genres") else fallback.get("genres", []),
                        "releaseDate": rel_date,
                        "releaseYear": rel_year,
                        "notes": primary["notes"] if str(primary.get("notes") or "").strip() else fallback.get("notes", ""),
                        "rating": primary["rating"] if primary.get("rating") is not None else fallback.get("rating"),
                        "lastPlayed": primary.get("lastPlayed") or fallback.get("lastPlayed") or "",
                        "copies": merged_copies,
                        "updatedAt": max(int(match.get("updatedAt") or 0), int(norm.get("updatedAt") or 0)),
                        "exeNames": match.get("exeNames", []) or norm.get("exeNames", []),
                        "media": match.get("media", []) or norm.get("media", []),
                        "bannerMediaId": match.get("bannerMediaId") or norm.get("bannerMediaId") or "",
                        "estimatedHours": match.get("estimatedHours") if match.get("estimatedHours") is not None else norm.get("estimatedHours"),
                        "hltbData": match.get("hltbData") if match.get("hltbData") is not None else norm.get("hltbData"),
                        "estimatedManual": (
                            bool(match.get("estimatedManual"))
                            if "estimatedManual" not in raw
                            else bool(primary.get("estimatedManual"))
                        ),
                        "completedAt": (
                            (match.get("completedAt") or "")
                            if (not incoming_newer and match.get("status") == "Completed")
                            else (primary.get("completedAt") or fallback.get("completedAt") or "")
                        ),
                        "is100Percent": bool(primary.get("is100Percent")) if "is100Percent" in raw else bool(match.get("is100Percent")),
                        "isEndless": bool(primary.get("isEndless")) if "isEndless" in raw else bool(match.get("isEndless")),
                        "localCover": (
                            match.get("localCover") or ""
                            if (primary.get("cover") or fallback.get("cover") or "") == (match.get("cover") or "")
                            else ""
                        ),
                    }, preserve_from=match)
                    if preserve_exact_min and match.get("_exactMinutes") is not None:
                        merged_game["_exactMinutes"] = match["_exactMinutes"]
                    else:
                        merged_game["_exactMinutes"] = round(float(merged_hours) * 60.0, 4)
                    old_title_key = str(match.get("title") or "").lower()
                    new_title_key = str(merged_game.get("title") or "").lower()
                    if old_title_key and old_title_key != new_title_key and by_title.get(old_title_key) is match:
                        by_title.pop(old_title_key, None)
                    self.state["games"][idx] = merged_game
                    by_id[match["id"]] = merged_game
                    if new_title_key:
                        by_title[new_title_key] = merged_game
                    updated += 1
                else:
                    id_map[norm["id"]] = norm["id"]
                    if not norm.get("updatedAt"):
                        norm["updatedAt"] = int(time.time() * 1000)
                    norm["_exactMinutes"] = round(float(norm["hours"]) * 60.0, 4)
                    id_to_idx[norm["id"]] = len(self.state["games"])
                    self.state["games"].append(norm)
                    by_id[norm["id"]] = norm
                    nt_key = str(norm.get("title") or "").lower()
                    if nt_key:
                        by_title[nt_key] = norm
                    added += 1

            if incoming_goty is not None:
                valid_ids = {g["id"] for g in self.state["games"]}

                def map_goty_arr(arr: Any) -> List[Optional[str]]:
                    out: List[Optional[str]] = [None, None, None, None, None]
                    if not isinstance(arr, list):
                        return out
                    seen_in_yr = set()
                    for idx, gid in enumerate(arr[:5]):
                        if not gid or not isinstance(gid, str):
                            continue
                        mapped = id_map.get(gid, gid)
                        if mapped in valid_ids and mapped not in seen_in_yr:
                            out[idx] = mapped
                            seen_in_yr.add(mapped)
                    return out

                raw_goty_ts = _safe_int(parsed.get("gotyUpdatedAt"), 0) if isinstance(parsed, dict) else 0
                has_explicit_ts = raw_goty_ts > 0
                has_entries = any(isinstance(arr, list) and any(arr) for arr in incoming_goty.values())
                exp_ts = 0
                if isinstance(parsed, dict) and parsed.get("exportedAt"):
                    try:
                        exp_ts = int(datetime.fromisoformat(str(parsed["exportedAt"]).replace("Z", "+00:00")).timestamp() * 1000)
                    except Exception:
                        exp_ts = 0

                incoming_ts = raw_goty_ts if has_explicit_ts else (exp_ts if has_entries else 0)
                local_ts = _safe_int(self.state.get("gotyUpdatedAt"), 0)

                valid_yr_re = re.compile(r"^(19[7-9]\d|20\d\d|2100)$")
                if incoming_ts > local_ts:
                    if has_explicit_ts:
                        next_goty = {}
                        for yr, arr in incoming_goty.items():
                            yr_s = str(yr or "").strip()
                            if valid_yr_re.match(yr_s) and isinstance(arr, list):
                                next_goty[yr_s] = map_goty_arr(arr)
                        self.state["goty"] = next_goty
                    else:
                        for yr, arr in incoming_goty.items():
                            yr_s = str(yr or "").strip()
                            if valid_yr_re.match(yr_s) and isinstance(arr, list):
                                self.state.setdefault("goty", {})[yr_s] = map_goty_arr(arr)
                    self.state["gotyUpdatedAt"] = incoming_ts
                else:
                    for yr, arr in incoming_goty.items():
                        yr_s = str(yr or "").strip()
                        if not valid_yr_re.match(yr_s) or not isinstance(arr, list):
                            continue
                        cur = self.state.setdefault("goty", {}).setdefault(yr_s, [None, None, None, None, None])
                        while len(cur) < 5:
                            cur.append(None)
                        cur_set = {x for x in cur if x}
                        for idx, mapped in enumerate(map_goty_arr(arr)):
                            if mapped and not cur[idx] and mapped not in cur_set:
                                cur[idx] = mapped
                                cur_set.add(mapped)

            self._cover_color_cache.clear()
            self.save()
            logger.log("Storage", f"JSON Merge complete: +{added} added, {updated} updated (safety: {safety.get('file')})")
            return {
                "ok": True,
                "added": added,
                "updated": updated,
                "safetyBackup": safety.get("file", ""),
            }

    # -------- CSV Export, Standalone HTML Showcase & Media-ZIP --------
    def export_csv(self, target_path: Path) -> Dict[str, Any]:
        with self._lock:
            buf = io.StringIO()
            writer = csv.writer(buf, delimiter=";")
            is_de = self.state.get("lang", "en") == "de"
            cur = str(self.state.get("desktopSettings", {}).get("currencySymbol") or "€")
            writer.writerow([
                "Titel", "Status", "100%", "Endlosspiel", "Spielzeit (h)", "Geschätzt (h)",
                "Bewertung (1-10)", f"Preis ({cur})", f"{cur}/h", "Haupt-Genre", "Alle Genres",
                "Launcher", "Release", "Zuletzt gespielt", "Durchgespielt am", "Notizen",
            ] if is_de else [
                "Title", "Status", "100%", "Endless", "Playtime (h)", "Estimated (h)",
                "Rating (1-10)", f"Price ({cur})", f"{cur}/h", "Primary Genre", "All Genres",
                "Launcher", "Release", "Last Played", "Completed At", "Notes",
            ])
            def _fmt_dec(val: float, digits: int = 2) -> str:
                s = f"{val:.{digits}f}"
                return s.replace(".", ",") if is_de else s

            for g in self.state.get("games", []):
                price = _game_total_price(g)
                hours = float(g.get("hours") or 0)
                eph = "" if price <= 0 else ("∞" if hours <= 0 else _fmt_dec(price / hours, 2))
                genres = g.get("genres") or []
                launchers = sorted({c.get("platform", "Unknown") for c in (g.get("copies") or [])})
                clean_notes = (g.get("notes") or "").replace("\r\n", " ").replace("\n", " ")
                writer.writerow([
                    _csv_safe_cell(g.get("title", "")),
                    _csv_safe_cell(g.get("status", "")),
                    ("Ja" if is_de else "Yes") if g.get("is100Percent") else "",
                    ("Ja" if is_de else "Yes") if g.get("isEndless") else "",
                    _fmt_dec(hours, 2),
                    _fmt_dec(float(g["estimatedHours"]), 1) if g.get("estimatedHours") else "",
                    g.get("rating") if g.get("rating") is not None else "",
                    _fmt_dec(price, 2),
                    eph,
                    _csv_safe_cell(genres[0] if genres else ""),
                    _csv_safe_cell(", ".join(genres)),
                    _csv_safe_cell(", ".join(launchers)),
                    g.get("releaseDate") or g.get("releaseYear") or "",
                    g.get("lastPlayed") or "",
                    g.get("completedAt") or "",
                    _csv_safe_cell(clean_notes),
                ])
            tmp_path = target_path.with_name(f"{target_path.name}.{os.getpid()}.tmp")
            try:
                tmp_path.write_bytes(buf.getvalue().encode("utf-8-sig"))
                os.replace(tmp_path, target_path)
                return {"ok": True, "path": str(target_path), "count": len(self.state.get("games", []))}
            except Exception as exc:
                try:
                    if tmp_path.exists():
                        tmp_path.unlink()
                except OSError:
                    pass
                logger.log("Storage", f"CSV export failed: {exc}", "ERROR")
                return {"ok": False, "error": f"Could not write CSV file: {exc}"}

    def export_html_showcase(self, target_path: Path) -> Dict[str, Any]:
        with self._lock:
            games = sorted(self.state.get("games", []), key=lambda g: float(g.get("hours") or 0), reverse=True)
            total_hours = sum(float(g.get("hours") or 0) for g in games)
            total_spent = sum(_game_total_price(g) for g in games)
            paid_games = [g for g in games if _game_total_price(g) > 0]
            paid_hours = sum(float(g.get("hours") or 0) for g in paid_games)
            cur = html_lib.escape(str(self.state.get("desktopSettings", {}).get("currencySymbol") or "€"))
            avg_eph = f"{(sum(_game_total_price(g) for g in paid_games) / paid_hours):.2f} {cur}/h" if paid_hours > 0 else "—"
            rated = [g["rating"] for g in games if g.get("rating") is not None]
            avg_rating = f"{(sum(rated) / len(rated)):.2f} / 10" if rated else "—"
            cnt_100 = sum(1 for g in games if g.get("is100Percent"))

            by_id = {g["id"]: g for g in games}
            goty_blocks = []
            for yr in sorted((self.state.get("goty") or {}).keys(), key=lambda x: int(x) if str(x).isdigit() else 0, reverse=True):
                arr = self.state["goty"].get(yr) or []
                items = []
                for idx, gid in enumerate(arr[:5], 1):
                    g = by_id.get(gid)
                    if g:
                        items.append(f"<li><strong>#{idx}</strong> {html_lib.escape(g['title'])} <span>({float(g.get('hours') or 0):.1f} h)</span></li>")
                if items:
                    goty_blocks.append(f"<div class='goty-card'><h3>🏆 {html_lib.escape(str(yr))}</h3><ol>{''.join(items)}</ol></div>")

            is_de = self.state.get("lang", "en") == "de"
            lbl_free = "Kostenlos" if is_de else "Free"
            lbl_endless = "♾️ Endlos" if is_de else "♾️ Endless"
            rows_html = []
            for g in games:
                price = _game_total_price(g)
                hours = float(g.get("hours") or 0)
                eph_str = lbl_free if price <= 0 else ("∞" if hours <= 0 else f"{price / hours:.2f} {cur}/h")
                flags = []
                if g.get("is100Percent"):
                    flags.append("<span class='tag gold'>🏆 100%</span>")
                if g.get("isEndless"):
                    flags.append(f"<span class='tag purple'>{lbl_endless}</span>")
                genres_str = ", ".join((g.get("genres") or [])[:3])
                launchers_str = ", ".join(sorted({c.get("platform", "Unknown") for c in (g.get("copies") or [])}))
                rows_html.append(
                    f"<tr>"
                    f"<td><strong>{html_lib.escape(g.get('title',''))}</strong> {' '.join(flags)}</td>"
                    f"<td><span class='st st-{html_lib.escape(g.get('status','Backlog'))}'>{html_lib.escape(g.get('status','Backlog'))}</span></td>"
                    f"<td class='num'>{hours:.1f} h</td>"
                    f"<td class='num'>{str(g['rating']) + '/10' if g.get('rating') is not None else '—'}</td>"
                    f"<td class='num'>{f'{price:.2f} {cur}' if price > 0 else lbl_free}</td>"
                    f"<td class='num'>{eph_str}</td>"
                    f"<td>{html_lib.escape(genres_str)}</td>"
                    f"<td>{html_lib.escape(launchers_str)}</td>"
                    f"<td>{html_lib.escape(g.get('lastPlayed') or '—')}</td>"
                    f"</tr>"
                )

            gen_date = datetime.now().strftime("%d.%m.%Y %H:%M" if is_de else "%Y-%m-%d %H:%M")
            t_title = "GameTracker Bibliothek – Übersicht" if is_de else "GameTracker Library – Overview"
            t_sub = f"Exportiert am {gen_date} · {len(games)} Spiele" if is_de else f"Exported on {gen_date} · {len(games)} games"
            t_k_pt = "Gesamtspielzeit" if is_de else "Total Playtime"
            t_k_gm = "Spiele" if is_de else "Games"
            t_k_sp = "Ausgaben" if is_de else "Total Spent"
            t_k_eh = f"Ø {cur}/h (Bezahlt)" if is_de else f"Avg {cur}/h (Paid)"
            t_k_rt = "Ø Bewertung" if is_de else "Avg Rating"
            t_k_100 = "100 % / Platin" if is_de else "100% / Platinum"
            t_lib = "📚 Bibliothek" if is_de else "📚 Library"
            t_ph = "Spiele, Genres oder Launcher filtern..." if is_de else "Filter games, genres, or launchers..."
            t_th = (
                f'<th>Titel</th><th>Status</th><th class="num">Spielzeit</th><th class="num">Rating</th><th class="num">Preis</th><th class="num">{cur}/h</th><th>Genres</th><th>Launcher</th><th>Zuletzt</th>'
                if is_de else
                f'<th>Title</th><th>Status</th><th class="num">Playtime</th><th class="num">Rating</th><th class="num">Price</th><th class="num">{cur}/h</th><th>Genres</th><th>Launcher</th><th>Last Played</th>'
            )
            html_doc = f"""<!doctype html>
<html lang="{'de' if is_de else 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t_title} ({_today_iso()})</title>
<style>
  :root {{ --bg:#0b0f17; --panel:#131926; --panel2:#1b2436; --text:#e8edf5; --muted:#94a3b8; --accent:#4f8cff; --gold:#f5c542; --border:#263248; }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; padding:28px 20px 50px; background:var(--bg); color:var(--text); font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; }}
  .wrap {{ max-width:1240px; margin:0 auto; }}
  h1 {{ margin:0 0 4px; font-size:1.7rem; }}
  .sub {{ color:var(--muted); font-size:.88rem; margin-bottom:20px; }}
  .kpis {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; margin-bottom:22px; }}
  .kpi {{ background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:14px 16px; }}
  .kpi .k {{ font-size:.74rem; color:var(--muted); text-transform:uppercase; letter-spacing:.05em; }}
  .kpi .v {{ font-size:1.45rem; font-weight:800; margin-top:4px; }}
  .goty-grid {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:12px; margin-bottom:24px; }}
  .goty-card {{ background:var(--panel); border:1px solid rgba(245,197,66,.35); border-radius:12px; padding:14px; }}
  .goty-card h3 {{ margin:0 0 8px; color:var(--gold); font-size:1rem; }}
  .goty-card ol {{ margin:0; padding-left:18px; display:flex; flex-direction:column; gap:4px; font-size:.88rem; }}
  .goty-card li span {{ color:var(--muted); font-size:.8rem; }}
  .search {{ width:100%; max-width:380px; padding:9px 13px; border-radius:9px; border:1px solid var(--border); background:var(--panel); color:var(--text); font-size:.92rem; margin-bottom:12px; }}
  table {{ width:100%; border-collapse:collapse; background:var(--panel); border:1px solid var(--border); border-radius:12px; overflow:hidden; font-size:.86rem; }}
  th, td {{ padding:10px 12px; border-bottom:1px solid var(--border); text-align:left; }}
  th {{ background:var(--panel2); color:var(--muted); font-size:.76rem; text-transform:uppercase; letter-spacing:.04em; }}
  tr:hover td {{ background:rgba(79,140,255,.07); }}
  .num {{ text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }}
  .st {{ display:inline-block; padding:2px 8px; border-radius:999px; font-size:.74rem; font-weight:700; }}
  .st-Active {{ background:rgba(59,130,246,.2); color:#93c5fd; }}
  .st-Completed {{ background:rgba(34,197,94,.2); color:#86efac; }}
  .st-Dropped {{ background:rgba(239,68,68,.2); color:#fca5a5; }}
  .st-Backlog {{ background:rgba(148,163,184,.18); color:#cbd5e1; }}
  .tag {{ display:inline-block; font-size:.7rem; padding:1px 6px; border-radius:999px; margin-left:4px; }}
  .tag.gold {{ background:rgba(245,197,66,.16); color:var(--gold); }}
  .tag.purple {{ background:rgba(168,85,247,.18); color:#d8b4fe; }}
</style></head><body><div class="wrap">
  <h1>🎮 {t_title}</h1>
  <div class="sub">{t_sub}</div>
  <div class="kpis">
    <div class="kpi"><div class="k">{t_k_pt}</div><div class="v">{total_hours:.1f} h</div></div>
    <div class="kpi"><div class="k">{t_k_gm}</div><div class="v">{len(games)}</div></div>
    <div class="kpi"><div class="k">{t_k_sp}</div><div class="v">{total_spent:.2f} {cur}</div></div>
    <div class="kpi"><div class="k">{t_k_eh}</div><div class="v">{avg_eph}</div></div>
    <div class="kpi"><div class="k">{t_k_rt}</div><div class="v">{avg_rating}</div></div>
    <div class="kpi"><div class="k">{t_k_100}</div><div class="v">{cnt_100}</div></div>
  </div>
  {f"<h2>🏆 Personal GOTY Hall of Fame</h2><div class='goty-grid'>{''.join(goty_blocks)}</div>" if goty_blocks else ""}
  <h2>{t_lib}</h2>
  <input class="search" id="q" placeholder="{t_ph}" oninput="filterRows(this.value)">
  <table><thead><tr>{t_th}</tr></thead>
  <tbody id="tb">{''.join(rows_html)}</tbody></table>
</div>
<script>
function filterRows(v){{const s=v.toLowerCase();document.querySelectorAll('#tb tr').forEach(r=>{{r.style.display=r.textContent.toLowerCase().includes(s)?'':'none';}});}}
</script></body></html>"""
            tmp_path = target_path.with_name(f"{target_path.name}.{os.getpid()}.tmp")
            try:
                tmp_path.write_text(html_doc, encoding="utf-8")
                os.replace(tmp_path, target_path)
                return {"ok": True, "path": str(target_path), "count": len(games)}
            except Exception as exc:
                try:
                    if tmp_path.exists():
                        tmp_path.unlink()
                except OSError:
                    pass
                logger.log("Storage", f"HTML showcase export failed: {exc}", "ERROR")
                return {"ok": False, "error": f"Could not write HTML file: {exc}"}

    def export_media_zip(self, target_zip_path: Path, exclude_key: bool = True) -> Dict[str, Any]:
        with self._lock:
            media_count = 0
            export_db = copy.deepcopy(self.state)
            if exclude_key:
                export_db["rawgKey"] = ""
                export_db["apiKeyUpdatedAt"] = None

            tmp_zip = target_zip_path.with_name(f"{target_zip_path.name}.{os.getpid()}.tmp")
            try:
                target_resolved = target_zip_path.resolve()
                tmp_resolved = tmp_zip.resolve()
                compressed_exts = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".zip"}
                with zipfile.ZipFile(tmp_zip, "w", zipfile.ZIP_DEFLATED) as zf:
                    zf.writestr(
                        "gametracker_db.json",
                        json.dumps(_sanitize_nonfinite(export_db), ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8"),
                    )
                    if self.media_dir.exists():
                        for file_path in self.media_dir.rglob("*"):
                            if not file_path.is_file():
                                continue
                            try:
                                fp_res = file_path.resolve()
                                if fp_res in (target_resolved, tmp_resolved):
                                    continue
                            except OSError:
                                pass
                            rel = file_path.relative_to(self.data_dir)
                            ctype = zipfile.ZIP_STORED if file_path.suffix.lower() in compressed_exts else zipfile.ZIP_DEFLATED
                            zf.write(file_path, arcname=str(rel), compress_type=ctype)
                            media_count += 1
                os.replace(tmp_zip, target_zip_path)
                return {"ok": True, "path": str(target_zip_path), "mediaCount": media_count}
            except Exception as exc:
                try:
                    if tmp_zip.exists():
                        tmp_zip.unlink()
                except OSError:
                    pass
                logger.log("Storage", f"Media-ZIP export failed: {exc}", "ERROR")
                return {"ok": False, "error": f"Could not write ZIP file: {exc}"}

    # -------- Data Health Check --------
    def run_health_check(self) -> Dict[str, Any]:
        with self._lock:
            games = self.state.get("games", [])
            title_groups: Dict[str, List[Dict[str, Any]]] = {}
            for g in games:
                k = g.get("title", "").strip().lower()
                if k:
                    title_groups.setdefault(k, []).append({"id": g["id"], "title": g["title"], "hours": g.get("hours", 0)})
            duplicates = [v for v in title_groups.values() if len(v) > 1]

            missing_cover = [{"id": g["id"], "title": g["title"]} for g in games if not g.get("cover")]
            pc_launchers = {"Steam", "Blizzard", "EA", "Ubisoft", "Epic Games", "GOG", "Riot Games", "Rockstar", "Amazon Games", "itch.io"}
            pc_without_exe = []
            for g in games:
                plats = {c.get("platform", "") for c in (g.get("copies") or [])}
                if (plats & pc_launchers) and not (g.get("exeNames") or []):
                    pc_without_exe.append({"id": g["id"], "title": g["title"]})

            referenced_files = set()
            missing_media_refs = 0
            for g in games:
                gid = g["id"]
                gdir = self.get_game_media_dir(gid, create=False)
                for m in (g.get("media") or []):
                    m_fname = Path(str(m.get("file") or "")).name
                    fpath = (gdir / m_fname) if m_fname else None
                    if fpath is not None and fpath.is_file():
                        referenced_files.add(fpath.resolve())
                    else:
                        missing_media_refs += 1

            orphaned_files = []
            if self.media_dir.exists():
                for item in self.media_dir.rglob("*"):
                    if not item.is_file():
                        continue
                    try:
                        item.relative_to(self.covers_dir)
                        continue
                    except ValueError:
                        pass
                    if item.resolve() not in referenced_files:
                        orphaned_files.append(str(item.relative_to(self.media_dir)))

            referenced_custom_covers = set()
            broken_cover_cache = 0
            for g in games:
                cov = str(g.get("cover") or "").strip()
                lc = str(g.get("localCover") or "").strip()
                if not lc and cov.startswith("local://"):
                    lc = Path(cov[len("local://"):]).name
                if lc:
                    cpath = self.covers_dir / Path(lc).name
                    if cpath.is_file():
                        referenced_custom_covers.add(cpath.resolve())
                    else:
                        broken_cover_cache += 1

            if self.covers_dir.exists():
                for item in self.covers_dir.iterdir():
                    if item.is_file() and item.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
                        if item.resolve() not in referenced_custom_covers:
                            orphaned_files.append(f"covers/{item.name}")

            valid_game_ids = {g["id"] for g in games}
            orphaned_sessions = [s for s in self.state.get("sessions", []) if s.get("gameId") not in valid_game_ids]

            return {
                "duplicates": duplicates,
                "missingCoverCount": len(missing_cover),
                "pcWithoutExe": pc_without_exe[:50],
                "pcWithoutExeCount": len(pc_without_exe),
                "orphanedMediaFiles": orphaned_files[:50],
                "orphanedMediaCount": len(orphaned_files),
                "missingMediaRefsCount": missing_media_refs,
                "brokenCoverCacheCount": broken_cover_cache,
                "orphanedSessionsCount": len(orphaned_sessions),
            }

    def cleanup_health_issues(self) -> Dict[str, Any]:
        with self._lock:
            referenced = set()
            referenced_covers = set()
            cleaned_refs = 0
            cleaned_covers = 0
            for g in self.state.get("games", []):
                gid = g["id"]
                gdir = self.get_game_media_dir(gid, create=False)
                kept_media = []
                for m in (g.get("media") or []):
                    m_fname = Path(str(m.get("file") or "")).name
                    fpath = (gdir / m_fname) if m_fname else None
                    if fpath is not None and fpath.is_file():
                        referenced.add(fpath.resolve())
                        kept_media.append(m)
                    else:
                        cleaned_refs += 1
                g["media"] = kept_media
                if g.get("bannerMediaId") and not any(m.get("id") == g.get("bannerMediaId") for m in kept_media):
                    g["bannerMediaId"] = ""
                cov = str(g.get("cover") or "").strip()
                lc = str(g.get("localCover") or "").strip()
                eff_lc = lc or (Path(cov[len("local://"):]).name if cov.startswith("local://") else "")
                if eff_lc:
                    cpath = self.covers_dir / Path(eff_lc).name
                    if cpath.is_file():
                        referenced_covers.add(cpath.resolve())
                    else:
                        g["localCover"] = ""
                        if cov.startswith("local://"):
                            g["cover"] = ""
                        cleaned_covers += 1

            deleted_orphans = 0
            if self.media_dir.exists():
                for item in list(self.media_dir.rglob("*")):
                    if not item.is_file():
                        continue
                    try:
                        item.relative_to(self.covers_dir)
                        continue
                    except ValueError:
                        pass
                    if item.resolve() not in referenced:
                        try:
                            item.unlink()
                            deleted_orphans += 1
                        except Exception:
                            pass

            if self.covers_dir.exists():
                for item in list(self.covers_dir.iterdir()):
                    if item.is_file() and item.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp", ".gif") and item.resolve() not in referenced_covers:
                        try:
                            item.unlink()
                            deleted_orphans += 1
                        except Exception:
                            pass

            valid_game_ids = {g["id"] for g in self.state.get("games", [])}
            all_sess = self.state.get("sessions", [])
            kept_sess = [s for s in all_sess if s.get("gameId") in valid_game_ids]
            cleaned_sessions = len(all_sess) - len(kept_sess)
            if cleaned_sessions > 0:
                self.state["sessions"] = kept_sess

            self._cover_color_cache.clear()
            self.save()
            logger.log("HealthCheck", f"Cleaned {deleted_orphans} orphan files, {cleaned_refs} dead refs, {cleaned_covers} cover refs, {cleaned_sessions} orphan sessions")
            return {
                "ok": True,
                "deletedOrphans": deleted_orphans,
                "cleanedRefs": cleaned_refs,
                "cleanedCovers": cleaned_covers,
                "cleanedSessions": cleaned_sessions,
                "health": self.run_health_check(),
            }

    # -------- Window State & Desktop Settings --------
    def update_window_state(
        self,
        x: Optional[int],
        y: Optional[int],
        width: int,
        height: int,
        maximized: bool = False,
    ) -> None:
        with self._lock:
            ds = self.state.setdefault("desktopSettings", copy.deepcopy(DEFAULT_DESKTOP_SETTINGS))
            prev = ds.get("windowState") if isinstance(ds.get("windowState"), dict) else dict(DEFAULT_WINDOW_STATE)
            sx = _safe_int(x, -99999) if x is not None else -99999
            sy = _safe_int(y, -99999) if y is not None else -99999
            sw = _safe_int(width, 0) if width is not None else 0
            sh = _safe_int(height, 0) if height is not None else 0
            if maximized:
                next_ws = {
                    "x": sx if sx > -10000 else prev.get("x"),
                    "y": sy if sy > -10000 else prev.get("y"),
                    "width": max(1020, sw) if sw >= 500 else prev.get("width", 1440),
                    "height": max(680, sh) if sh >= 350 else prev.get("height", 900),
                    "maximized": True,
                }
            else:
                next_ws = {
                    "x": sx if sx > -10000 else prev.get("x"),
                    "y": sy if sy > -10000 else prev.get("y"),
                    "width": max(1020, _safe_int(width, 1440)),
                    "height": max(680, _safe_int(height, 900)),
                    "maximized": False,
                }
            if next_ws == prev:
                return
            ds["windowState"] = next_ws
            self.save()

    def update_desktop_settings(self, partial: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            if not isinstance(partial, dict):
                return self.state.get("desktopSettings", {})
            ds = copy.deepcopy(DEFAULT_DESKTOP_SETTINGS)
            ds.update(self.state.get("desktopSettings", {}))

            if "minSessionMinutes" in partial:
                ds["minSessionMinutes"] = max(1, min(60, _safe_int(partial["minSessionMinutes"], ds.get("minSessionMinutes", 2))))
            if "pollIntervalSec" in partial:
                ds["pollIntervalSec"] = max(2, min(60, _safe_int(partial["pollIntervalSec"], ds.get("pollIntervalSec", 5))))
            if "autoSaveMinutes" in partial:
                ds["autoSaveMinutes"] = max(1, min(60, _safe_int(partial["autoSaveMinutes"], ds.get("autoSaveMinutes", 5))))
            if "crashGraceMinutes" in partial:
                ds["crashGraceMinutes"] = max(0, min(5, _safe_int(partial["crashGraceMinutes"], ds.get("crashGraceMinutes", 3))))
            if "autoBackupRetention" in partial:
                ds["autoBackupRetention"] = max(1, min(200, _safe_int(partial["autoBackupRetention"], ds.get("autoBackupRetention", 15))))
            if "autoBackupMaxMB" in partial:
                mb = _safe_float(partial["autoBackupMaxMB"], float(ds.get("autoBackupMaxMB", 50)))
                ds["autoBackupMaxMB"] = max(1.0, min(5000.0, round(mb, 1)))
            if "autoBackupLimitMode" in partial:
                lm = str(partial["autoBackupLimitMode"] or "both").strip().lower()
                ds["autoBackupLimitMode"] = lm if lm in ("count", "size", "both") else "both"
            if "uiDensity" in partial:
                ud = str(partial["uiDensity"] or "normal").strip().lower()
                ds["uiDensity"] = ud if ud in ("compact", "normal", "large") else "normal"
            if "viewMode" in partial:
                vm = str(partial["viewMode"] or "list").strip().lower()
                ds["viewMode"] = vm if vm in ("list", "grid") else "list"
            if "currencySymbol" in partial:
                cs = str(partial["currencySymbol"] or "€").strip()
                ds["currencySymbol"] = cs if cs in ("€", "$", "£") else "€"
            hltb_metric_changed = False
            if "hltbMetric" in partial:
                hm = str(partial["hltbMetric"] or "main_extra").strip().lower()
                hm = hm if hm in ("main_extra", "main", "completionist") else "main_extra"
                if ds.get("hltbMetric") != hm:
                    hltb_metric_changed = True
                ds["hltbMetric"] = hm
            if "accentOverride" in partial:
                ao = str(partial["accentOverride"] or "auto").strip().lower()
                ds["accentOverride"] = ao if ao in ("auto", "mako", "blue", "cyan", "gold", "green", "purple", "orange", "red") else "auto"
            if "detailPanelWidth" in partial:
                try:
                    w = int(partial["detailPanelWidth"])
                except Exception:
                    w = 370
                ds["detailPanelWidth"] = max(300, min(620, w))
            if "playtimeFormat" in partial:
                pf = str(partial["playtimeFormat"] or "decimal").strip().lower()
                ds["playtimeFormat"] = pf if pf in ("decimal", "hm") else "decimal"
            if "librarySort" in partial:
                ls = str(partial["librarySort"] or "lastPlayed:desc").strip()
                if ls:
                    ds["librarySort"] = ls
            if "backlogSort" in partial:
                bs = str(partial["backlogSort"] or "price:desc").strip()
                if bs:
                    ds["backlogSort"] = bs
            if "defaultStartView" in partial:
                sv = str(partial["defaultStartView"] or "library").strip().lower()
                ds["defaultStartView"] = sv if sv in ("library", "backlog", "casino", "stats", "analytics") else "library"

            for bkey in (
                "autoStatusOnTrack",
                "notificationsEnabled",
                "notifyOnScreenshot",
                "minimizeToTrayOnClose",
                "startMinimized",
                "screenshotWatchEnabled",
                "autoBackupEnabled",
                "autoBackupOnSessionEnd",
                "detailPanelOpen",
                "coverCacheEnabled",
                "casinoConfettiEnabled",
            ):
                if bkey in partial:
                    ds[bkey] = bool(partial[bkey])

            if "screenshotCopyMode" in partial:
                ds["screenshotCopyMode"] = "move" if partial["screenshotCopyMode"] == "move" else "copy"
            if "customScreenshotDir" in partial:
                ds["customScreenshotDir"] = str(partial["customScreenshotDir"] or "").strip()
            if "autoBackupDir" in partial:
                ds["autoBackupDir"] = str(partial["autoBackupDir"] or "").strip()
            if "ignoredProcesses" in partial and isinstance(partial["ignoredProcesses"], list):
                cleaned = []
                seen = set()
                for item in partial["ignoredProcesses"]:
                    p = str(item or "").strip()
                    if not p:
                        continue
                    if not p.lower().endswith(".exe"):
                        p += ".exe"
                    if p.lower() not in seen:
                        seen.add(p.lower())
                        cleaned.append(p)
                ds["ignoredProcesses"] = cleaned

            self.state["desktopSettings"] = ds
            if hltb_metric_changed:
                cnt = self._apply_hltb_metric_locked(ds["hltbMetric"])
                logger.log("HLTB", f"Switched HLTB metric offline to {ds['hltbMetric']} ({cnt} games updated)")

            if "bgLogoMode" in partial:
                m = str(partial["bgLogoMode"] or "center").strip().lower()
                ds["bgLogoMode"] = m if m in ("off", "center") else "center"
            if "bgLogoOpacity" in partial:
                ds["bgLogoOpacity"] = max(0, min(40, _safe_int(partial["bgLogoOpacity"], int(ds.get("bgLogoOpacity", 12)))))
            if "bgLogoSize" in partial:
                ds["bgLogoSize"] = max(40, min(140, _safe_int(partial["bgLogoSize"], int(ds.get("bgLogoSize", 85)))))
            if "bgLogoSpread" in partial:
                ds["bgLogoSpread"] = max(0, min(100, _safe_int(partial["bgLogoSpread"], int(ds.get("bgLogoSpread", 55)))))
            if "bgLogoGlow" in partial:
                ds["bgLogoGlow"] = max(0, min(100, _safe_int(partial["bgLogoGlow"], int(ds.get("bgLogoGlow", 55)))))
            if "bgGlassLayout" in partial:
                gl_mode = str(partial["bgGlassLayout"] or "floating").strip().lower()
                ds["bgGlassLayout"] = gl_mode if gl_mode in ("floating", "flush") else "floating"
            if "bgGlassIntensity" in partial:
                gi = max(0, min(100, _safe_int(partial["bgGlassIntensity"], int(ds.get("bgGlassIntensity", 40)))))
                ds["bgGlassIntensity"] = gi
                ds["bgGlassCards"] = gi > 0
            elif "bgGlassCards" in partial:
                gc = bool(partial["bgGlassCards"])
                ds["bgGlassCards"] = gc
                ds["bgGlassIntensity"] = 40 if gc else 0
            if "statsCardOrder" in partial and isinstance(partial["statsCardOrder"], list):
                cleaned_ord = []
                for cid in partial["statsCardOrder"][:40]:
                    s_cid = str(cid or "").strip()
                    if s_cid and re.match(r"^[a-zA-Z0-9_-]{1,40}$", s_cid) and s_cid not in cleaned_ord:
                        cleaned_ord.append(s_cid)
                ds["statsCardOrder"] = cleaned_ord
            if "sidebarIcons" in partial and isinstance(partial["sidebarIcons"], dict):
                allowed_slots = {"library", "backlog", "casino", "stats", "analytics", "gallery", "goty", "search", "help"}
                cleaned_icons: Dict[str, str] = {}
                for sk, sv in partial["sidebarIcons"].items():
                    sk_s = str(sk or "").strip().lower()
                    sv_s = str(sv or "").strip().lower()
                    if sk_s in allowed_slots and re.match(r"^[a-z0-9_-]{1,32}$", sv_s):
                        cleaned_icons[sk_s] = sv_s
                ds["sidebarIcons"] = cleaned_icons
            if "gridZoom" in partial:
                gz = str(partial["gridZoom"] or "medium").strip().lower()
                ds["gridZoom"] = gz if gz in ("compact", "medium", "large") else "medium"
            if "dynamicCoverColor" in partial:
                ds["dynamicCoverColor"] = bool(partial["dynamicCoverColor"])
            for ckey in ("cardShowHltb", "cardShowEph", "cardShowGenres", "cardShowYear", "reduceAnimations", "protectWeeklyBackups"):
                if ckey in partial:
                    ds[ckey] = bool(partial[ckey])
            if "displayFont" in partial:
                df = str(partial["displayFont"] or "default").strip().lower()
                ds["displayFont"] = df if df in ("default", "tech") else "default"
            self._invalidate_backup_cache_locked()
            self.save()
            return ds

    # -------- Smart Auto-Backups & 1-Click Restore --------
    def get_backup_dir(self) -> Path:
        with self._lock:
            custom = str(self.state.get("desktopSettings", {}).get("autoBackupDir") or "").strip()
            if custom:
                try:
                    p = Path(custom)
                    p.mkdir(parents=True, exist_ok=True)
                    return p
                except Exception as exc:
                    logger.log("Storage", f"Custom backup dir failed ({custom}): {exc}", "WARN")
            d = self.data_dir / "backups"
            d.mkdir(parents=True, exist_ok=True)
            return d

    def _list_backup_paths(self, bdir: Path) -> List[Path]:
        if not bdir.exists():
            return []
        items: List[Tuple[float, Path]] = []
        for p in bdir.glob("gametracker_backup_*.json"):
            try:
                items.append((p.stat().st_mtime, p))
            except OSError:
                continue
        items.sort(key=lambda pair: pair[0], reverse=True)
        return [p for _, p in items]

    def _weekly_milestone_names(self, paths: List[Path], max_weeks: int = 4) -> set:
        """Returns filenames of the newest backup per ISO week for up to max_weeks recent weeks."""
        seen_weeks = []
        protected = set()
        for p in paths:
            try:
                dt = datetime.fromtimestamp(p.stat().st_mtime)
                wk = dt.isocalendar()[:2]
            except OSError:
                continue
            if wk not in seen_weeks:
                if len(seen_weeks) >= max_weeks:
                    continue
                seen_weeks.append(wk)
                protected.add(p.name)
        return protected

    def enforce_backup_limits(self) -> int:
        with self._lock:
            bdir = self.get_backup_dir()
            ds = self.state.get("desktopSettings", {})
            mode = str(ds.get("autoBackupLimitMode") or "both").lower()
            max_count = max(1, _safe_int(ds.get("autoBackupRetention", 15), 15))
            max_bytes = max(1, int(_safe_float(ds.get("autoBackupMaxMB", 50), 50.0) * 1024 * 1024))
            protect_weekly = bool(ds.get("protectWeeklyBackups", True))

            existing = self._list_backup_paths(bdir)
            if len(existing) <= 1:
                return 0

            protected_names = self._weekly_milestone_names(existing, max_weeks=4) if protect_weekly else set()
            keep: List[Path] = []
            delete_list: List[Path] = []
            running_bytes = 0
            normal_kept = 0

            for idx, fpath in enumerate(existing):
                try:
                    sz = fpath.stat().st_size
                except OSError:
                    continue
                if idx == 0 or fpath.name in protected_names:
                    keep.append(fpath)
                    running_bytes += sz
                    if idx == 0:
                        normal_kept += 1
                    continue

                over_count = mode in ("count", "both") and normal_kept >= max_count
                over_size = mode in ("size", "both") and (running_bytes + sz) > max_bytes
                if over_count or over_size:
                    delete_list.append(fpath)
                else:
                    keep.append(fpath)
                    normal_kept += 1
                    running_bytes += sz

            deleted = 0
            for old_file in delete_list:
                try:
                    old_file.unlink()
                    deleted += 1
                except Exception:
                    pass
            if deleted > 0:
                self._invalidate_backup_cache_locked()
            return deleted

    def _invalidate_backup_cache_locked(self) -> None:
        self._backup_info_cache = None

    def get_backup_info(self, force: bool = False) -> Dict[str, Any]:
        with self._lock:
            ds = self.state.get("desktopSettings", {})
            protect_weekly = bool(ds.get("protectWeeklyBackups", True))
            custom = str(ds.get("autoBackupDir") or "").strip()
            expected_key = str(Path(custom)) if custom else str(self.data_dir / "backups")
            if (
                not force
                and self._backup_info_cache is not None
                and self._backup_info_cache[0] == expected_key
                and self._backup_info_cache[1] == protect_weekly
            ):
                return copy.deepcopy(self._backup_info_cache[2])
            bdir = self.get_backup_dir()
            bdir_key = str(bdir)
            paths = self._list_backup_paths(bdir)
            protected_names = self._weekly_milestone_names(paths, max_weeks=4) if protect_weekly else set()
            total_bytes = 0
            items = []
            for p in paths:
                try:
                    st = p.stat()
                    total_bytes += st.st_size
                    stem_parts = p.stem.split("_")
                    reason_parts = stem_parts[4:]
                    if len(reason_parts) >= 2 and reason_parts[0].isdigit() and len(reason_parts[0]) == 3:
                        reason_parts = reason_parts[1:]
                    reason = "_".join(reason_parts) if reason_parts else "auto"
                    items.append({
                        "file": p.name,
                        "sizeBytes": st.st_size,
                        "sizeKB": round(st.st_size / 1024.0, 1),
                        "mtime": st.st_mtime,
                        "createdAt": datetime.fromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M:%S"),
                        "reason": reason,
                        "isWeeklyMilestone": p.name in protected_names,
                    })
                except OSError:
                    continue
            info = {
                "dir": str(bdir),
                "count": len(items),
                "totalBytes": total_bytes,
                "totalMB": round(total_bytes / (1024.0 * 1024.0), 2),
                "lastBackupAt": items[0]["createdAt"] if items else "",
                "files": items[:60],
            }
            self._backup_info_cache = (bdir_key, protect_weekly, info)
            return copy.deepcopy(info)

    def create_auto_backup(self, reason: str = "auto", only_if_dirty: bool = False) -> Dict[str, Any]:
        with self._lock:
            if only_if_dirty and not self._dirty_since_backup:
                return {"ok": True, "skipped": True, "reason": "unchanged"}
            try:
                bdir = self.get_backup_dir()
                ts = time.strftime("%Y-%m-%d_%H-%M-%S")
                safe_reason = "".join(c for c in str(reason) if c.isalnum() or c in ("-", "_")) or "auto"
                fname = f"gametracker_backup_{ts}_{safe_reason}.json"
                target = bdir / fname
                if target.exists():
                    fname = f"gametracker_backup_{ts}_{int(time.time() * 1000) % 1000:03d}_{safe_reason}.json"
                    target = bdir / fname
                payload = json.dumps(self.state, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
                tmp_bk = target.with_name(f"{target.name}.{os.getpid()}.tmp")
                try:
                    tmp_bk.write_text(payload, encoding="utf-8")
                    os.replace(tmp_bk, target)
                except Exception:
                    try:
                        if tmp_bk.exists():
                            tmp_bk.unlink()
                    except OSError:
                        pass
                    raise

                self._dirty_since_backup = False
                self._invalidate_backup_cache_locked()
                deleted = self.enforce_backup_limits()
                logger.log("Storage", f"Backup created: {fname} (pruned {deleted})")
                return {
                    "ok": True,
                    "path": str(target),
                    "file": fname,
                    "pruned": deleted,
                    "stats": self.get_backup_info(),
                }
            except Exception as exc:
                logger.log("Storage", f"Auto-backup failed: {exc}", "ERROR")
                return {"ok": False, "error": str(exc)}

    def restore_backup(self, filename: str) -> Dict[str, Any]:
        with self._lock:
            bdir = self.get_backup_dir()
            safe_name = Path(str(filename or "")).name
            target = bdir / safe_name
            if not safe_name.startswith("gametracker_backup_") or not target.exists():
                return {"ok": False, "error": "Backup file not found."}

            try:
                raw = _sanitize_nonfinite(json.loads(target.read_text(encoding="utf-8-sig")))
                if not isinstance(raw, dict) or not isinstance(raw.get("games"), list):
                    return {"ok": False, "error": "Backup file has an invalid format."}
            except Exception as exc:
                return {"ok": False, "error": f"Could not read backup file: {exc}"}

            safety = self.create_auto_backup(reason="pre_restore")

            merged = self._default_state()
            merged.update(raw)
            ds = copy.deepcopy(DEFAULT_DESKTOP_SETTINGS)
            if isinstance(raw.get("desktopSettings"), dict):
                raw_ds = raw["desktopSettings"]
                ds.update(raw_ds)
                if "bgGlassIntensity" not in raw_ds and "bgGlassCards" in raw_ds:
                    ds["bgGlassIntensity"] = 40 if raw_ds.get("bgGlassCards") else 0
            if isinstance(self.state.get("desktopSettings", {}).get("windowState"), dict):
                ds["windowState"] = dict(self.state["desktopSettings"]["windowState"])
            if not isinstance(ds.get("sidebarIcons"), dict):
                ds["sidebarIcons"] = {}
            merged["desktopSettings"] = ds
            if not isinstance(merged.get("sessions"), list):
                merged["sessions"] = []
            else:
                merged["sessions"] = [s for s in merged["sessions"] if isinstance(s, dict)]
            if not isinstance(merged.get("customLaunchers"), list):
                merged["customLaunchers"] = []
            if not isinstance(merged.get("goty"), dict):
                merged["goty"] = {}

            self.state = merged
            self.state["games"] = [
                self.normalize_game_dict(g, preserve_from=g)
                for g in self.state["games"]
                if isinstance(g, dict) and not g.get("deletedAt")
            ]
            self._cover_color_cache.clear()
            self._invalidate_backup_cache_locked()
            self.save()
            logger.log("Storage", f"Restored backup: {safe_name} (safety: {safety.get('file')})")
            return {
                "ok": True,
                "restoredFile": safe_name,
                "safetyBackup": safety.get("file", ""),
                "gamesCount": len(self.state.get("games", [])),
                "sessionsCount": len(self.state.get("sessions", [])),
            }


    # -------- v7.0 Custom Local Cover, Drag&Drop Media, Dominant Color & Storage Breakdown --------
    def save_custom_cover_bytes(self, raw_bytes: bytes, ext: str = ".png", game_id: Optional[str] = None) -> Dict[str, Any]:
        if not raw_bytes or len(raw_bytes) < 64:
            return {"ok": False, "error": "Invalid or empty image data."}
        if len(raw_bytes) > 15 * 1024 * 1024:
            return {"ok": False, "error": "Image exceeds 15 MB size limit."}
        if not _validate_image_bytes(raw_bytes):
            return {"ok": False, "error": "File is not a valid image."}
        clean_ext = str(ext or ".png").lower().strip()
        if not clean_ext.startswith("."):
            clean_ext = "." + clean_ext
        if clean_ext not in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
            clean_ext = ".png"
        with self._lock:
            self.covers_dir.mkdir(parents=True, exist_ok=True)
            fname = f"custom_{uuid.uuid4().hex[:12]}{clean_ext}"
            target = self.covers_dir / fname
            target.write_bytes(raw_bytes)
            uri = target.as_uri()
            if game_id:
                for g in self.state.get("games", []):
                    if g.get("id") == game_id:
                        g["localCover"] = fname
                        g["cover"] = f"local://{fname}"
                        g["updatedAt"] = int(time.time() * 1000)
                        self.save()
                        break
            return {"ok": True, "localCover": fname, "coverRef": f"local://{fname}", "uri": uri}

    def save_pasted_cover_dataurl(self, data_url: str, game_id: Optional[str] = None) -> Dict[str, Any]:
        m = re.match(r"^data:image/([a-zA-Z0-9+.-]+);base64,(.+)$", str(data_url or "").strip(), flags=re.S)
        if not m:
            return {"ok": False, "error": "Invalid image data URL."}
        sub = m.group(1).lower()
        ext = ".jpg" if sub in ("jpeg", "jpg") else (".webp" if "webp" in sub else (".gif" if "gif" in sub else ".png"))
        try:
            raw = base64.b64decode(m.group(2))
        except Exception as exc:
            return {"ok": False, "error": f"Failed to decode image: {exc}"}
        if len(raw) > 15 * 1024 * 1024:
            return {"ok": False, "error": "Image too large (max 15 MB)."}
        return self.save_custom_cover_bytes(raw, ext=ext, game_id=game_id)

    def import_media_dataurls(self, game_id: str, items: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not game_id or not isinstance(items, list) or not items:
            return {"ok": False, "added": 0, "error": "No media items provided."}
        with self._lock:
            if not any(g.get("id") == game_id for g in self.state.get("games", [])):
                return {"ok": False, "added": 0, "error": "Game not found."}
        mdir = self.get_game_media_dir(game_id, create=True)
        added = 0
        for item in items[:20]:
            if not isinstance(item, dict):
                continue
            data_url = str(item.get("dataUrl") or "").strip()
            orig_name = str(item.get("name") or "").strip()
            m = re.match(r"^data:image/([a-zA-Z0-9+.-]+);base64,(.+)$", data_url, flags=re.S)
            if not m:
                continue
            sub = m.group(1).lower()
            ext = ".jpg" if sub in ("jpeg", "jpg") else (".webp" if "webp" in sub else ".png")
            try:
                raw = base64.b64decode(m.group(2))
            except Exception:
                continue
            if len(raw) < 64 or len(raw) > 25 * 1024 * 1024 or not _validate_image_bytes(raw):
                continue
            mid = f"m_{uuid.uuid4().hex[:10]}"
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            fname = f"drop_{ts}_{mid}{ext}"
            (mdir / fname).write_bytes(raw)
            entry = {
                "id": mid,
                "file": fname,
                "createdAt": datetime.now().isoformat(timespec="seconds"),
                "note": Path(orig_name).stem[:60] if orig_name else "",
                "sessionId": "",
                "source": "drop",
            }
            if self.add_game_media(game_id, entry, defer_save=True):
                added += 1
            else:
                try:
                    (mdir / fname).unlink(missing_ok=True)
                except Exception:
                    pass
        if added > 0:
            self.save()
        return {"ok": added > 0, "added": added}

    def import_media_file_paths(self, game_id: str, file_paths: List[str]) -> Dict[str, Any]:
        if not game_id or not file_paths:
            return {"ok": False, "added": 0}
        with self._lock:
            if not any(g.get("id") == game_id for g in self.state.get("games", [])):
                return {"ok": False, "added": 0, "error": "Game not found."}
        mdir = self.get_game_media_dir(game_id, create=True)
        added = 0
        for fp in file_paths[:20]:
            src = Path(str(fp))
            if not src.exists() or not src.is_file():
                continue
            ext = src.suffix.lower()
            if ext not in (".png", ".jpg", ".jpeg", ".webp"):
                continue
            try:
                sz = src.stat().st_size
                if sz < 64 or sz > 25 * 1024 * 1024:
                    continue
                raw_img = src.read_bytes()
            except OSError:
                continue
            if not _validate_image_bytes(raw_img):
                continue
            mid = f"m_{uuid.uuid4().hex[:10]}"
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            fname = f"drop_{ts}_{mid}{ext}"
            try:
                (mdir / fname).write_bytes(raw_img)
            except OSError:
                continue
            entry = {
                "id": mid,
                "file": fname,
                "createdAt": datetime.now().isoformat(timespec="seconds"),
                "note": src.stem[:60],
                "sessionId": "",
                "source": "drop",
            }
            if self.add_game_media(game_id, entry, defer_save=True):
                added += 1
            else:
                try:
                    (mdir / fname).unlink(missing_ok=True)
                except Exception:
                    pass
        if added > 0:
            self.save()
        return {"ok": added > 0, "added": added}

    def get_cover_dominant_color(self, game_id: str) -> Dict[str, Any]:
        """Extracts a vibrant dominant hex color from the game's local cached/custom cover."""
        with self._lock:
            game = next((g for g in self.state.get("games", []) if g.get("id") == game_id), None)
            if not game:
                return {"ok": False}
            lc = str(game.get("localCover") or "").strip()
            if not lc and str(game.get("cover") or "").startswith("local://"):
                lc = Path(str(game["cover"])[len("local://"):]).name
            if not lc:
                return {"ok": False}
            p = self.covers_dir / Path(lc).name
            if not p.is_file():
                return {"ok": False}
            try:
                pst = p.stat()
                ckey = p.name
                cached = self._cover_color_cache.get(ckey)
                if cached and cached[0] == pst.st_mtime_ns and cached[1] == pst.st_size:
                    return {"ok": True, "hex": cached[2]}
            except OSError:
                return {"ok": False}
        try:
            from PIL import Image
            with Image.open(p) as im:
                im = im.convert("RGB").resize((28, 28))
                pixels = list(im.getdata())
            best_r, best_g, best_b, wsum = 0.0, 0.0, 0.0, 0.0
            for r, g, b in pixels:
                mx, mn = max(r, g, b), min(r, g, b)
                lum = r * 0.299 + g * 0.587 + b * 0.114
                sat = (mx - mn) / 255.0
                if lum < 28 or lum > 235:
                    continue
                weight = 0.2 + sat * 2.5
                best_r += r * weight
                best_g += g * weight
                best_b += b * weight
                wsum += weight
            if wsum <= 0:
                return {"ok": False}
            rr = int(max(35, min(235, best_r / wsum)))
            gg = int(max(35, min(235, best_g / wsum)))
            bb = int(max(35, min(235, best_b / wsum)))
            hx = f"#{rr:02x}{gg:02x}{bb:02x}"
            with self._lock:
                self._cover_color_cache[ckey] = (pst.st_mtime_ns, pst.st_size, hx)
            return {"ok": True, "hex": hx}
        except Exception:
            return {"ok": False}

    def get_storage_breakdown(self) -> Dict[str, Any]:
        """Returns exact disk usage breakdown for DB, cover cache, screenshots/media, and backups."""
        with self._lock:
            def _dir_stats(d: Path, exclude_dir: Optional[Path] = None) -> Tuple[int, int]:
                if not d.exists():
                    return 0, 0
                ex_resolved = exclude_dir.resolve() if exclude_dir else None
                tot, cnt = 0, 0
                for fp in d.rglob("*"):
                    if fp.is_file():
                        if ex_resolved is not None:
                            try:
                                fp.resolve().relative_to(ex_resolved)
                                continue
                            except ValueError:
                                pass
                        try:
                            tot += fp.stat().st_size
                            cnt += 1
                        except OSError:
                            pass
                return tot, cnt

            db_bytes = self.db_path.stat().st_size if self.db_path.exists() else 0
            cov_bytes, cov_cnt = _dir_stats(self.covers_dir)
            med_bytes, med_cnt = _dir_stats(self.media_dir, exclude_dir=self.covers_dir)
            bk_dir = self.get_backup_dir()
            bk_bytes, bk_cnt = _dir_stats(bk_dir)
            total = db_bytes + cov_bytes + med_bytes + bk_bytes
            return {
                "ok": True,
                "dataDir": str(self.data_dir),
                "backupDir": str(bk_dir),
                "database": {"bytes": db_bytes, "count": 1 if self.db_path.exists() else 0},
                "covers": {"bytes": cov_bytes, "count": cov_cnt},
                "media": {"bytes": med_bytes, "count": med_cnt},
                "backups": {"bytes": bk_bytes, "count": bk_cnt},
                "totalBytes": total,
            }


    # -------- v7.2 Backfill Purchase Dates from Release Date (Paid Empty Copies Only) --------
    def _resolve_release_date_for_backfill(self, g: Dict[str, Any]) -> Tuple[str, bool]:
        """Returns (YYYY-MM-DD, is_year_only_fallback) or ("", False) if no release info."""
        rd = str(g.get("releaseDate") or "").strip()[:10]
        if rd and re.match(r"^\d{4}-\d{2}-\d{2}$", rd):
            return rd, False
        ry = g.get("releaseYear")
        if ry is not None:
            try:
                y = int(ry)
                if 1970 <= y <= 2100:
                    return f"{y:04d}-01-01", True
            except (TypeError, ValueError):
                pass
        return "", False

    def preview_backfill_purchase_dates(self) -> Dict[str, Any]:
        with self._lock:
            copies_to_fill = 0
            games_affected = 0
            year_only_fallbacks = 0
            skipped_no_release = 0
            for g in self.state.get("games", []):
                if not isinstance(g, dict):
                    continue
                target_date, is_fallback = self._resolve_release_date_for_backfill(g)
                game_hit = False
                for c in (g.get("copies") or []):
                    if not isinstance(c, dict):
                        continue
                    price = max(0.0, _parse_num(c.get("price", 0)))
                    has_date = bool(str(c.get("purchaseDate") or "").strip())
                    if price <= 0.0 or has_date:
                        continue
                    if target_date:
                        copies_to_fill += 1
                        game_hit = True
                        if is_fallback:
                            year_only_fallbacks += 1
                    else:
                        skipped_no_release += 1
                if game_hit:
                    games_affected += 1
            return {
                "ok": True,
                "copiesToFill": copies_to_fill,
                "gamesAffected": games_affected,
                "yearOnlyFallbacks": year_only_fallbacks,
                "skippedNoRelease": skipped_no_release,
            }

    def backfill_purchase_dates_from_release(self) -> Dict[str, Any]:
        with self._lock:
            preview = self.preview_backfill_purchase_dates()
            if preview["copiesToFill"] <= 0:
                return {
                    "ok": True,
                    "updatedCopies": 0,
                    "updatedGames": 0,
                    "skippedNoRelease": preview["skippedNoRelease"],
                    "safetyBackup": "",
                }

            safety = self.create_auto_backup(reason="pre_backfill_dates")
            updated_copies = 0
            updated_games = 0
            now_ms = int(time.time() * 1000)
            for g in self.state.get("games", []):
                if not isinstance(g, dict):
                    continue
                target_date, _ = self._resolve_release_date_for_backfill(g)
                if not target_date:
                    continue
                game_changed = False
                for c in (g.get("copies") or []):
                    if not isinstance(c, dict):
                        continue
                    price = max(0.0, _parse_num(c.get("price", 0)))
                    has_date = bool(str(c.get("purchaseDate") or "").strip())
                    if price > 0.0 and not has_date:
                        c["purchaseDate"] = target_date
                        updated_copies += 1
                        game_changed = True
                if game_changed:
                    g["updatedAt"] = now_ms
                    updated_games += 1

            self.save()
            logger.log(
                "Storage",
                f"Backfilled purchaseDate from release date: {updated_copies} copies in {updated_games} games (safety: {safety.get('file')})",
            )
            return {
                "ok": True,
                "updatedCopies": updated_copies,
                "updatedGames": updated_games,
                "skippedNoRelease": preview["skippedNoRelease"],
                "safetyBackup": safety.get("file", ""),
            }
