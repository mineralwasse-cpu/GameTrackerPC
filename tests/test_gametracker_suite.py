"""
Self-contained verification suite for GameTracker PC (v7.9+).
Run locally or in GitHub Actions with:
    python -m unittest tests/test_gametracker_suite.py -v
"""

import ast
import json
import math
import os
import re
import sys
import tempfile
import time
import threading
import types
import unittest
import warnings
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Provide lightweight stubs when optional Windows/GUI dependencies are absent (e.g. Linux CI).
for _mod in ("webview", "psutil", "pystray", "winotify", "watchdog", "watchdog.events", "watchdog.observers"):
    if _mod not in sys.modules:
        _m = types.ModuleType(_mod)
        if _mod == "watchdog.events":
            _m.FileSystemEventHandler = object
        elif _mod == "watchdog.observers":
            _m.Observer = object
        elif _mod == "psutil":
            _m.process_iter = lambda attrs=None: []
            _m.NoSuchProcess = _m.AccessDenied = _m.ZombieProcess = Exception
        elif _mod == "pystray":
            _m.Icon = object
            _m.Menu = type("Menu", (), {"SEPARATOR": None})
            _m.MenuItem = object
        sys.modules[_mod] = _m

from core.api import DesktopAPI
from core.hltb import HltbBatchRunner
from core.lan_sync import LanSyncServer
from core.screenshots import ScreenshotWatcher
from core.storage import Storage, _clean_exe_name, _parse_num, normalize_release_info
from core.tracker import ProcessTracker


class StaticIntegrityTests(unittest.TestCase):
    def test_python_files_compile_cleanly(self):
        warnings.simplefilter("error", SyntaxWarning)
        py_files = sorted(ROOT.rglob("*.py"))
        self.assertGreaterEqual(len(py_files), 12)
        for pf in py_files:
            src = pf.read_text(encoding="utf-8")
            compile(src, str(pf), "exec")
            tree = ast.parse(src, filename=str(pf))
            for node in ast.walk(tree):
                if isinstance(node, ast.ExceptHandler):
                    self.assertIsNotNone(node.type, f"Bare except in {pf}:{node.lineno}")

    def test_i18n_en_de_parity(self):
        i18n_src = (ROOT / "web" / "i18n.js").read_text(encoding="utf-8")
        en_block = i18n_src.split("en: {", 1)[1].split("\n    },\n\n    de: {", 1)[0]
        de_block = i18n_src.split("de: {", 1)[1].split("\n    }\n  };", 1)[0]
        en_keys = re.findall(r"^\s*([A-Za-z0-9_]+)\s*:", en_block, flags=re.M)
        de_keys = re.findall(r"^\s*([A-Za-z0-9_]+)\s*:", de_block, flags=re.M)
        self.assertEqual(len(en_keys), len(set(en_keys)), "Duplicate EN i18n keys")
        self.assertEqual(len(de_keys), len(set(de_keys)), "Duplicate DE i18n keys")
        self.assertEqual(set(en_keys), set(de_keys), "EN/DE i18n key mismatch")

    def test_css_braces_and_no_casino_banids_typo(self):
        css = (ROOT / "web" / "styles.css").read_text(encoding="utf-8")
        css_nc = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
        self.assertEqual(css_nc.count("{"), css_nc.count("}"))
        cas = (ROOT / "web" / "app_casino.js").read_text(encoding="utf-8")
        self.assertNotIn("banIds", cas)


class RuntimeAndMultiExeTests(unittest.TestCase):
    def setUp(self):
        self._td = tempfile.TemporaryDirectory()
        self._orig_localapp = os.environ.get("LOCALAPPDATA")
        os.environ["LOCALAPPDATA"] = self._td.name
        self.storage = Storage()
        self.tracker = ProcessTracker(self.storage)
        self.screenshots = ScreenshotWatcher(self.storage, self.tracker)
        self.lan_sync = LanSyncServer(self.storage)
        self.hltb = HltbBatchRunner(self.storage)
        self.api = DesktopAPI(self.storage, self.tracker, self.screenshots, self.lan_sync, hltb_batch=self.hltb)

    def tearDown(self):
        self.lan_sync.stop()
        self.screenshots.stop()
        if self._orig_localapp is None:
            os.environ.pop("LOCALAPPDATA", None)
        else:
            os.environ["LOCALAPPDATA"] = self._orig_localapp
        self._td.cleanup()

    def test_parse_num_and_calendar_validation(self):
        for bad in ("nan", "NaN", "inf", "Infinity", "-inf", float("inf"), float("-inf"), float("nan")):
            val = _parse_num(bad)
            self.assertEqual(val, 0.0)
            self.assertTrue(math.isfinite(val))
        self.assertEqual(normalize_release_info("2026-02-31", None), ("", 2026))
        self.assertEqual(normalize_release_info("2024-02-29", None), ("2024-02-29", 2024))

    def test_multi_exe_handoff_and_path_sanitization(self):
        self.assertEqual(_clean_exe_name(r'"C:\Games\World of Warcraft\_classic_\WowClassic.exe"'), "WowClassic.exe")
        game = self.storage.upsert_game({
            "title": "World of Warcraft",
            "status": "Backlog",
            "hours": 100.0,
            "exeNames": [r"C:\Games\WoW\_retail_\Wow.exe", "WowClassic"],
        })["game"]
        gid = game["id"]
        self.assertEqual(game["exeNames"], ["Wow.exe", "WowClassic.exe"])

        next_exe, title = self.tracker._resolve_active_game_exe(gid, "Wow.exe", {"wowclassic.exe"})
        self.assertEqual(next_exe, "WowClassic.exe")
        self.assertEqual(title, "World of Warcraft")

        self.storage.update_desktop_settings({"ignoredProcesses": ["WowClassic.exe"]})
        stopped_exe, _ = self.tracker._resolve_active_game_exe(gid, "WowClassic.exe", {"wowclassic.exe"})
        self.assertIsNone(stopped_exe)

    def test_web_json_merge_protects_pc_tracker_hours_and_dedups_goty(self):
        game = self.storage.upsert_game({"title": "Elden Ring", "status": "Active", "hours": 10.0})["game"]
        gid = game["id"]
        self.storage.apply_tracker_minutes(gid, 300.0, "2026-12-30")
        self.storage.save()

        res = self.storage.merge_web_json_payload({
            "games": [{"id": gid, "title": "Elden Ring", "hours": 10.0, "rating": 10, "updatedAt": int(time.time() * 1000) + 60000}],
            "goty": {"2026": [gid, gid, None, None, None]},
        })
        self.assertTrue(res["ok"])
        merged = next(g for g in self.storage.state["games"] if g["id"] == gid)
        self.assertEqual(merged["hours"], 15.0)
        self.assertEqual(self.storage.state["goty"]["2026"].count(gid), 1)

    def test_concurrent_snapshot_and_updates(self):
        game = self.storage.upsert_game({"title": "Stress Game", "status": "Active", "hours": 1.0, "exeNames": ["stress.exe"]})["game"]
        gid = game["id"]
        errors = []

        def reader():
            try:
                for _ in range(25):
                    json.dumps(self.storage.get_state_for_ui(), allow_nan=False)
                    self.api.get_tracker_status()
            except Exception as exc:
                errors.append(exc)

        def writer():
            try:
                for k in range(25):
                    self.storage.apply_tracker_minutes(gid, 1.0, "2026-12-30")
                    self.storage.patch_game(gid, {"rating": (k % 10) + 1})
            except Exception as exc:
                errors.append(exc)

        threads = [threading.Thread(target=reader), threading.Thread(target=writer)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(errors, [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
