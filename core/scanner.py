import json
import os
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, List, Tuple

from core.logger import logger

try:
    import winreg
except ImportError:
    winreg = None

HELPER_EXE_KEYWORDS = (
    "unins",
    "setup",
    "install",
    "redist",
    "vcredist",
    "dxsetup",
    "directx",
    "crash",
    "report",
    "helper",
    "updater",
    "update",
    "launcher",
    "easyanticheat",
    "battleye",
    "beservice",
    "unitycrashhandler",
    "ue4prereq",
    "ueprereq",
    "dotnet",
    "vc_redist",
    "bootstrap",
    "config",
    "benchmark",
    "gameserver",
    "_server",
    "-server",
    "dedicatedserver",
    "crashserver",
    "dedicated",
    "cleanup",
    "activation",
    "webview",
    "cef",
)

IGNORED_TITLE_SUBSTRINGS = (
    "steamworks common redistributables",
    "proton ",
    "steam linux runtime",
    "wallpaper engine",
    "soundtrack",
    "dedicated server",
)


def _norm_title(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()


def _clean_reg_path(val: Any) -> str:
    return str(val or "").strip().strip('"').strip("'").strip()


def _is_valid_game_exe(name: str) -> bool:
    clean = Path(str(name or "").strip().strip('"').strip("'")).name
    low = clean.lower()
    if not low.endswith(".exe"):
        return False
    if low == "server.exe" or any(k in low for k in HELPER_EXE_KEYWORDS):
        return False
    return True


def _pick_best_exes_in_dir(game_dir: Path, game_title: str, max_depth: int = 3) -> List[str]:
    if not game_dir.exists() or not game_dir.is_dir():
        return []

    title_tokens = [tok for tok in _norm_title(game_title).split() if len(tok) >= 3]
    scored: List[Tuple[float, str]] = []
    seen = set()

    def walk(cur: Path, depth: int) -> None:
        if depth > max_depth:
            return
        try:
            entries = list(cur.iterdir())
        except OSError:
            return
        for entry in entries:
            try:
                if entry.is_symlink():
                    continue
                if entry.is_dir():
                    low_d = entry.name.lower()
                    if low_d in (
                        "_commonredist", "redist", "directx", "support", "installer", "__installer",
                        "easyanticheat", "battleye", "assets", "paks", "mods", "logs", "cache",
                        "saved", "shaders", "movies", "videos", "audio", "sound", "textures",
                        "locales", "localization", "dlc", "soundtrack", "artbook", "extras",
                    ):
                        continue
                    walk(entry, depth + 1)
                elif entry.is_file() and entry.suffix.lower() == ".exe":
                    name = entry.name
                    low = name.lower()
                    if low in seen:
                        continue
                    if low == "server.exe" or any(k in low for k in HELPER_EXE_KEYWORDS):
                        continue
                    seen.add(low)
                    sz = entry.stat().st_size
                    score = 0.0
                    if depth == 0:
                        score += 25.0
                    elif depth == 1:
                        score += 10.0
                    if "win64-shipping" in low or "x64" in low:
                        score += 18.0
                    score += min(30.0, sz / (1024.0 * 1024.0))
                    stem_norm = _norm_title(entry.stem)
                    for tok in title_tokens:
                        if tok in stem_norm:
                            score += 15.0
                    scored.append((score, name))
            except OSError:
                continue

    walk(game_dir, 0)
    scored.sort(key=lambda x: x[0], reverse=True)
    return [name for _, name in scored[:3]]


def _scan_steam() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    steam_paths: List[Path] = []

    if winreg is not None:
        for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            for sub in (r"Software\Valve\Steam", r"Software\WOW6432Node\Valve\Steam"):
                try:
                    with winreg.OpenKey(hive, sub) as key:
                        for vname in ("SteamPath", "InstallPath"):
                            try:
                                val, _ = winreg.QueryValueEx(key, vname)
                                val_clean = _clean_reg_path(val)
                                if val_clean and Path(val_clean).exists():
                                    steam_paths.append(Path(val_clean))
                            except FileNotFoundError:
                                pass
                except OSError:
                    pass

    for fallback in (Path(r"C:\Program Files (x86)\Steam"), Path(r"C:\Program Files\Steam")):
        if fallback.exists():
            steam_paths.append(fallback)

    lib_folders: List[Path] = []
    seen_libs = set()
    for sp in steam_paths:
        sa = sp / "steamapps"
        if sa.exists() and str(sa.resolve()).lower() not in seen_libs:
            seen_libs.add(str(sa.resolve()).lower())
            lib_folders.append(sa)
        vdf = sa / "libraryfolders.vdf"
        if vdf.exists():
            try:
                text = vdf.read_text(encoding="utf-8", errors="ignore")
                for m in re.finditer(r'"path"\s+"([^"]+)"', text):
                    raw_p = m.group(1).replace(chr(92) * 2, chr(92))
                    lsa = Path(raw_p) / "steamapps"
                    if lsa.exists():
                        key = str(lsa.resolve()).lower()
                        if key not in seen_libs:
                            seen_libs.add(key)
                            lib_folders.append(lsa)
            except Exception:
                pass

    for sa in lib_folders:
        for acf in sa.glob("appmanifest_*.acf"):
            try:
                txt = acf.read_text(encoding="utf-8", errors="ignore")
                m_flags = re.search(r'"StateFlags"\s+"(\d+)"', txt)
                if m_flags and (int(m_flags.group(1)) & 4) == 0:
                    continue
                m_name = re.search(r'"name"\s+"([^"]+)"', txt)
                m_dir = re.search(r'"installdir"\s+"([^"]+)"', txt)
                if not m_name or not m_dir:
                    continue
                title = m_name.group(1).strip()
                if any(sub in title.lower() for sub in IGNORED_TITLE_SUBSTRINGS):
                    continue
                gdir = sa / "common" / m_dir.group(1).strip()
                exes = _pick_best_exes_in_dir(gdir, title)
                if exes:
                    results.append({
                        "title": title,
                        "launcher": "Steam",
                        "installDir": str(gdir),
                        "exes": exes,
                    })
            except Exception:
                continue
    return results


def _scan_epic() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    prog_data = os.environ.get("PROGRAMDATA", r"C:\ProgramData")
    manifests_dir = Path(prog_data) / "Epic" / "EpicGamesLauncher" / "Data" / "Manifests"
    if not manifests_dir.exists():
        return results

    for item in manifests_dir.glob("*.item"):
        try:
            data = json.loads(item.read_text(encoding="utf-8", errors="ignore"))
            if data.get("bIsIncompleteInstall"):
                continue
            main_app = str(data.get("MainGameAppName") or "").strip()
            app_name = str(data.get("AppName") or "").strip()
            if main_app and app_name and main_app != app_name:
                continue
            title = str(data.get("DisplayName") or "").strip()
            loc = str(data.get("InstallLocation") or "").strip()
            launch_exe = str(data.get("LaunchExecutable") or "").strip()
            if not title or not loc:
                continue
            gdir = Path(loc)
            if not gdir.exists() or not gdir.is_dir():
                continue
            exes: List[str] = []
            if launch_exe and _is_valid_game_exe(launch_exe):
                exes.append(Path(launch_exe).name)
            for cand in _pick_best_exes_in_dir(gdir, title):
                if cand.lower() not in {e.lower() for e in exes}:
                    exes.append(cand)
            if exes:
                results.append({
                    "title": title,
                    "launcher": "Epic Games",
                    "installDir": str(gdir),
                    "exes": exes[:3],
                })
        except Exception:
            continue
    return results


def _scan_registry_launchers() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    if winreg is None:
        return results

    for sub in (r"Software\WOW6432Node\GOG.com\Games", r"Software\GOG.com\Games"):
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, sub) as root:
                idx = 0
                while True:
                    try:
                        sk_name = winreg.EnumKey(root, idx)
                        idx += 1
                    except OSError:
                        break
                    try:
                        with winreg.OpenKey(root, sk_name) as sk:
                            title, _ = winreg.QueryValueEx(sk, "gameName")
                            path_val, _ = winreg.QueryValueEx(sk, "path")
                            path_clean = _clean_reg_path(path_val)
                            if not path_clean or not Path(path_clean).exists():
                                continue
                            exe_val = ""
                            try:
                                exe_val, _ = winreg.QueryValueEx(sk, "exeFile")
                            except OSError:
                                pass
                            exes = [Path(exe_val).name] if (exe_val and _is_valid_game_exe(exe_val)) else []
                            for c in _pick_best_exes_in_dir(Path(path_clean), str(title)):
                                if c.lower() not in {e.lower() for e in exes}:
                                    exes.append(c)
                            if exes:
                                results.append({
                                    "title": str(title).strip(),
                                    "launcher": "GOG",
                                    "installDir": path_clean,
                                    "exes": exes[:3],
                                })
                    except OSError:
                        continue
        except OSError:
            pass

    uninstall_paths = [
        (winreg.HKEY_LOCAL_MACHINE, r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_LOCAL_MACHINE, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
    ]
    seen_titles = set()
    for hive, upath in uninstall_paths:
        try:
            with winreg.OpenKey(hive, upath) as root:
                idx = 0
                while True:
                    try:
                        sk_name = winreg.EnumKey(root, idx)
                        idx += 1
                    except OSError:
                        break
                    try:
                        with winreg.OpenKey(root, sk_name) as sk:
                            try:
                                title, _ = winreg.QueryValueEx(sk, "DisplayName")
                            except OSError:
                                continue
                            pub = ""
                            try:
                                pub, _ = winreg.QueryValueEx(sk, "Publisher")
                            except OSError:
                                pass
                            loc = ""
                            try:
                                loc, _ = winreg.QueryValueEx(sk, "InstallLocation")
                            except OSError:
                                pass
                            loc = _clean_reg_path(loc)
                            if not loc or not Path(loc).exists():
                                continue

                            pub_low = str(pub).lower()
                            sk_low = sk_name.lower()
                            launcher = None
                            if "blizzard" in pub_low or "battle.net" in pub_low:
                                launcher = "Blizzard"
                            elif "electronic arts" in pub_low or "ea games" in pub_low:
                                launcher = "EA"
                            elif "ubisoft" in pub_low or sk_low.startswith("uplay install"):
                                launcher = "Ubisoft"
                            elif "riot games" in pub_low or sk_low.startswith("riot game"):
                                launcher = "Riot Games"
                            elif "rockstar games" in pub_low:
                                launcher = "Rockstar"
                            elif "amazon games" in pub_low:
                                launcher = "Amazon Games"
                            elif "itch.io" in pub_low or pub_low == "itch" or "itch corp" in pub_low:
                                launcher = "itch.io"

                            if not launcher:
                                continue
                            title_s = str(title).strip()
                            if title_s.lower() in ("battle.net", "ea app", "ubisoft connect", "origin", "riot client", "rockstar games launcher", "rockstar games social club", "amazon games"):
                                continue
                            if title_s.lower() in seen_titles:
                                continue
                            seen_titles.add(title_s.lower())

                            exes = _pick_best_exes_in_dir(Path(loc), title_s)
                            if exes:
                                results.append({
                                    "title": title_s,
                                    "launcher": launcher,
                                    "installDir": str(loc),
                                    "exes": exes,
                                })
                    except OSError:
                        continue
        except OSError:
            pass

    return results




def _scan_xbox_and_riot() -> List[Dict[str, Any]]:
    """Scans local Xbox/PC Game Pass (XboxGames folders) and Riot Games metadata without login."""
    results: List[Dict[str, Any]] = []
    fixed_drives: List[str] = []
    if sys.platform == "win32":
        try:
            import ctypes
            kernel32 = ctypes.windll.kernel32
            kernel32.GetDriveTypeW.argtypes = [ctypes.c_wchar_p]
            kernel32.GetDriveTypeW.restype = ctypes.c_uint
            DRIVE_FIXED = 3
            for drv in "CDEFGHIJKLMNOPQRSTUVWXYZ":
                if kernel32.GetDriveTypeW(f"{drv}:\\") == DRIVE_FIXED:
                    fixed_drives.append(drv)
        except Exception:
            fixed_drives = ["C"]
    for drv in fixed_drives:
        xb = Path(f"{drv}:\\XboxGames")
        try:
            if not xb.exists() or not xb.is_dir():
                continue
            for sub in xb.iterdir():
                if not sub.is_dir():
                    continue
                content_dir = sub / "Content"
                scan_root = content_dir if content_dir.exists() and content_dir.is_dir() else sub
                exes = _pick_best_exes_in_dir(scan_root, sub.name)
                if exes:
                    results.append({
                        "title": sub.name.strip(),
                        "launcher": "Xbox",
                        "installDir": str(scan_root),
                        "exes": exes,
                    })
        except OSError:
            continue

    prog_data = os.environ.get("PROGRAMDATA") or r"C:\ProgramData"
    riot_meta_dir = Path(prog_data) / "Riot Games" / "Metadata"
    try:
        if riot_meta_dir.exists() and riot_meta_dir.is_dir():
            for pdir in riot_meta_dir.iterdir():
                if not pdir.is_dir():
                    continue
                for yml in pdir.glob("*.product_settings.yaml"):
                    try:
                        txt = yml.read_text(encoding="utf-8", errors="ignore")
                        m = re.search(r'product_install_full_path:\s*"?([^"\r\n]+)"?', txt)
                        if not m:
                            continue
                        inst = Path(m.group(1).strip())
                        if not inst.exists():
                            continue
                        raw_name = pdir.name.replace(".live", "").replace("_", " ").strip().title()
                        if raw_name.lower() in ("riot client", "riotclient"):
                            continue
                        exes = _pick_best_exes_in_dir(inst, raw_name)
                        if exes:
                            results.append({
                                "title": raw_name,
                                "launcher": "Riot Games",
                                "installDir": str(inst),
                                "exes": exes,
                            })
                    except OSError:
                        continue
    except OSError:
        pass
    return results


def _scan_custom_folder(custom_folder: str) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    p = Path(str(custom_folder or "").strip())
    if not p.exists() or not p.is_dir():
        return results
    try:
        for sub in p.iterdir():
            if sub.is_symlink() or not sub.is_dir():
                continue
            exes = _pick_best_exes_in_dir(sub, sub.name)
            if exes:
                results.append({
                    "title": sub.name,
                    "launcher": "Custom",
                    "installDir": str(sub),
                    "exes": exes,
                })
    except OSError:
        pass
    return results


def scan_pc_games(existing_games: List[Dict[str, Any]], custom_folder: str = "") -> Dict[str, Any]:
    """On-demand Multi-Launcher PC Game Scanner (0% background CPU/RAM)."""
    discovered: List[Dict[str, Any]] = []
    discovered.extend(_scan_steam())
    discovered.extend(_scan_epic())
    discovered.extend(_scan_registry_launchers())
    discovered.extend(_scan_xbox_and_riot())
    if custom_folder:
        discovered.extend(_scan_custom_folder(custom_folder))

    unique: List[Dict[str, Any]] = []
    seen = set()
    for d in discovered:
        key = (_norm_title(d["title"]), d["launcher"])
        if key not in seen:
            seen.add(key)
            unique.append(d)

    lib_norm = [(g, _norm_title(g.get("title", ""))) for g in existing_games]
    out_items = []
    for d in unique:
        dn = _norm_title(d["title"])
        best_game = None
        best_score = 0.0
        for g, gn in lib_norm:
            if not gn:
                continue
            if gn == dn:
                best_game = g
                best_score = 1.0
                break
            ratio = SequenceMatcher(None, dn, gn).ratio()
            if ratio > best_score and ratio >= 0.78:
                best_score = ratio
                best_game = g

        already_linked = False
        if best_game:
            cur_exes = {e.lower() for e in (best_game.get("exeNames") or [])}
            already_linked = any(e.lower() in cur_exes for e in d["exes"])

        out_items.append({
            "title": d["title"],
            "launcher": d["launcher"],
            "installDir": d["installDir"],
            "exes": d["exes"],
            "recommendedExe": d["exes"][0],
            "matchedGameId": best_game["id"] if best_game else "",
            "matchedGameTitle": best_game["title"] if best_game else "",
            "matchScore": round(best_score, 2),
            "alreadyLinked": already_linked,
        })

    out_items.sort(key=lambda x: (
        0 if (x["matchedGameId"] and not x["alreadyLinked"]) else (1 if not x["matchedGameId"] else 2),
        x["title"].lower(),
    ))

    logger.log("Scanner", f"Multi-launcher scan found {len(out_items)} installed games")
    return {"ok": True, "count": len(out_items), "items": out_items}
