"""
Self-contained verification suite for GameTracker PC (v7.9+).
Run locally or in GitHub Actions with:
    python -m unittest tests/test_gametracker_suite.py -v
"""

import ast
import hashlib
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

    def test_v80_json_merge_edge_cases(self):
        game = self.storage.upsert_game({
            "title": "The Witcher 3",
            "status": "Completed",
            "hours": 120.5,
            "rating": 10,
            "notes": "Masterpiece",
            "updatedAt": int(time.time() * 1000),
        })["game"]
        gid = game["id"]

        # 1) Missing updatedAt must NOT overwrite newer PC data
        self.storage.merge_web_json_payload({
            "games": [{"id": gid, "title": "The Witcher 3", "status": "Backlog", "hours": 5.0, "rating": 6, "notes": "Old"}]
        })
        g_now = next(g for g in self.storage.state["games"] if g["id"] == gid)
        self.assertEqual(g_now["status"], "Completed")
        self.assertEqual(g_now["rating"], 10)
        self.assertEqual(g_now["hours"], 120.5)

        # 2) ISO-8601 updatedAt & invalid customLaunchers & invalid GOTY keys
        res = self.storage.merge_web_json_payload({
            "games": [{"id": gid, "title": "The Witcher 3", "status": "Completed", "hours": 120.5, "updatedAt": "2026-12-30T10:00:00Z"}],
            "customLaunchers": "NotAList",
            "goty": {"not_a_year": [gid], "99999": [gid], "2015": [gid]},
            "gotyUpdatedAt": int(time.time() * 1000) + 999999,
        })
        self.assertTrue(res["ok"])
        self.assertEqual(self.storage.state["customLaunchers"], [])
        self.assertEqual(list(self.storage.state["goty"].keys()), ["2015"])

        res_int_cl = self.storage.merge_web_json_payload({"games": [{"title": "SafeCL"}], "customLaunchers": 12345})
        self.assertTrue(res_int_cl["ok"])

        # 3) Rename + reuse old title in same import must keep both games distinct
        self.storage.upsert_game({"id": "g_ren_1", "title": "OldName", "hours": 10.0, "updatedAt": 1000})
        self.storage.merge_web_json_payload({
            "games": [
                {"id": "g_ren_1", "title": "NewName", "hours": 10.0, "updatedAt": 2000},
                {"id": "g_ren_2", "title": "OldName", "hours": 2.0, "updatedAt": 2000},
            ]
        })
        by_id = {g["id"]: g for g in self.storage.state["games"]}
        self.assertIn("g_ren_1", by_id)
        self.assertIn("g_ren_2", by_id)
        self.assertEqual(by_id["g_ren_1"]["title"], "NewName")
        self.assertEqual(by_id["g_ren_2"]["title"], "OldName")

    def test_v80_csv_german_localization_and_frameless_controller(self):
        self.storage.update_app_prefs({"lang": "de"})
        self.storage.upsert_game({"title": "PoE", "status": "Active", "hours": 50.0, "is100Percent": True, "isEndless": True})
        csv_path = Path(self._td.name) / "out_de.csv"
        cres = self.storage.export_csv(csv_path)
        self.assertTrue(cres["ok"])
        csv_txt = csv_path.read_text(encoding="utf-8-sig")
        self.assertIn(";Ja;Ja;", csv_txt)

        from main import FramelessWindowController
        class DummyWin:
            def __init__(self):
                self.hidden = False
                self.min_called = 0
                self.max_called = 0
                self.rest_called = 0
                self.evals = []
            def show(self): self.hidden = False
            def hide(self): self.hidden = True
            def minimize(self): self.min_called += 1
            def maximize(self): self.max_called += 1
            def restore(self): self.rest_called += 1
            def evaluate_js(self, code): self.evals.append(code)

        quit_called = {"n": 0}
        ctrl = FramelessWindowController(self.storage, (100, 100, 1440, 900), True, lambda: quit_called.__setitem__("n", quit_called["n"] + 1))
        dw = DummyWin()
        ctrl.attach(dw)
        # v8.3 default: minimizeToTrayOnClose is False -> close() triggers quit instead of hiding
        ctrl.close()
        self.assertFalse(dw.hidden)
        self.assertEqual(quit_called["n"], 1)
        # When user explicitly enables minimizeToTrayOnClose -> close() hides to tray while keeping _maximized=True
        self.storage.update_desktop_settings({"minimizeToTrayOnClose": True})
        ctrl.close()
        self.assertTrue(dw.hidden)
        self.assertTrue(ctrl.get_state()["maximized"])
        ctrl.show_window()
        self.assertFalse(dw.hidden)
        self.assertTrue(ctrl.get_state()["maximized"])
        ctrl.toggle_maximize()
        self.assertFalse(ctrl.get_state()["maximized"])
        ctrl.cancel_timers()

    def test_v81_sidebar_icons_validation_and_persistence(self):
        ds = self.storage.update_desktop_settings({
            "sidebarIcons": {
                "library": "disc",
                "casino": "wheel",
                "goty": "crown",
                "invalid_slot": "hack",
                "backlog": "bad icon!@#",
            }
        })
        self.assertEqual(ds["sidebarIcons"], {"library": "disc", "casino": "wheel", "goty": "crown"})
        snap = self.storage.get_state_for_ui()
        self.assertEqual(snap["desktopSettings"]["sidebarIcons"], {"library": "disc", "casino": "wheel", "goty": "crown"})
        self.storage.reset_settings_only()
        self.assertEqual(self.storage.state["desktopSettings"]["sidebarIcons"], {})

    def test_v82_floating_glass_and_logo_controls_persistence(self):
        # Defaults
        ds0 = self.storage.state["desktopSettings"]
        self.assertEqual(ds0["bgGlassLayout"], "floating")
        self.assertEqual(ds0["bgLogoOpacity"], 12)
        self.assertEqual(ds0["bgLogoSize"], 85)
        self.assertEqual(ds0["bgLogoSpread"], 55)
        self.assertEqual(ds0["bgLogoGlow"], 55)

        # Clamping & validation
        ds = self.storage.update_desktop_settings({
            "bgGlassLayout": "flush",
            "bgLogoOpacity": 99,
            "bgLogoSize": 250,
            "bgLogoSpread": -10,
            "bgLogoGlow": 120,
        })
        self.assertEqual(ds["bgGlassLayout"], "flush")
        self.assertEqual(ds["bgLogoOpacity"], 40)
        self.assertEqual(ds["bgLogoSize"], 140)
        self.assertEqual(ds["bgLogoSpread"], 0)
        self.assertEqual(ds["bgLogoGlow"], 100)

        ds_bad = self.storage.update_desktop_settings({"bgGlassLayout": "invalid_mode", "bgLogoSize": 10})
        self.assertEqual(ds_bad["bgGlassLayout"], "floating")
        self.assertEqual(ds_bad["bgLogoSize"], 40)

    def test_v83_rado_default_tray_off_and_backend_demo_write_lock(self):
        # 1. Fresh defaults: Rado theme, Minimize to Tray on Close = False, Mako accent allowed
        self.assertEqual(self.storage.state["theme"], "rado")
        self.assertFalse(self.storage.state["desktopSettings"]["minimizeToTrayOnClose"])
        ds_mako = self.storage.update_desktop_settings({"accentOverride": "mako"})
        self.assertEqual(ds_mako["accentOverride"], "mako")

        self.storage.reset_settings_only()
        self.assertEqual(self.storage.state["theme"], "rado")
        self.assertFalse(self.storage.state["desktopSettings"]["minimizeToTrayOnClose"])

        # 2. Seed a real game and snapshot exact DB file SHA-256 hash
        from core.api import DesktopAPI
        from core.lan_sync import LanSyncServer
        from core.screenshots import ScreenshotWatcher

        self.storage.upsert_game({"id": "real_01", "title": "Real Saved Game", "status": "Active", "hours": 42.5})
        db_file = self.storage.db_path
        hash_before = hashlib.sha256(db_file.read_bytes()).hexdigest()

        sw = ScreenshotWatcher(self.storage, self.tracker)
        ls = LanSyncServer(self.storage)
        api = DesktopAPI(self.storage, self.tracker, sw, ls)

        # Enable RAM-only Demo write-protection lock
        r_on = api.set_demo_mode(True)
        self.assertTrue(r_on["ok"] and r_on["demoMode"])

        # Every mutating/disk API call must be rejected with demoBlocked=True
        for call in (
            lambda: api.upsert_game({"id": "hack_01", "title": "Should Not Save"}),
            lambda: api.patch_game("real_01", {"hours": 999}),
            lambda: api.delete_games(["real_01"]),
            lambda: api.batch_update_games(["real_01"], {"status": "Dropped"}),
            lambda: api.update_app_prefs({"theme": "oled"}),
            lambda: api.save_desktop_settings({"minimizeToTrayOnClose": True}),
            lambda: api.reset_database(),
            lambda: api.reset_settings_only(),
            lambda: api.add_manual_session("real_01", "2026-01-01T20:00:00", 60, "Demo"),
            lambda: api.trigger_manual_backup(),
            lambda: api.toggle_tracking(),
            lambda: api.start_manual_timer("real_01"),
            lambda: api.clear_cover_cache(),
            lambda: api.get_cover_dominant_color("real_01"),
        ):
            res = call()
            self.assertFalse(res.get("ok"), f"Expected demo block, got: {res}")
            self.assertTrue(res.get("demoBlocked"), f"Missing demoBlocked flag: {res}")

        self.assertEqual(api.get_media_list("all"), [])

        # Verify DB file on disk is 100% byte-for-byte untouched
        hash_after = hashlib.sha256(db_file.read_bytes()).hexdigest()
        self.assertEqual(hash_before, hash_after)
        self.assertEqual(len(self.storage.state["games"]), 1)
        self.assertEqual(self.storage.state["games"][0]["hours"], 42.5)

        # Disable Demo lock -> normal writes work again
        r_off = api.set_demo_mode(False)
        self.assertTrue(r_off["ok"] and not r_off["demoMode"])
        res_ok = api.patch_game("real_01", {"hours": 43.0})
        self.assertTrue(res_ok.get("ok"))


    def test_v834_storage_glass_bug_corrupt_root_and_media_zip_nan(self):
        # 1) bgGlassIntensity + bgGlassCards together must preserve bgGlassIntensity
        ds = self.storage.update_desktop_settings({"bgGlassIntensity": 75, "bgGlassCards": True})
        self.assertEqual(ds["bgGlassIntensity"], 75)
        self.assertTrue(ds["bgGlassCards"])
        ds_off = self.storage.update_desktop_settings({"bgGlassIntensity": 0, "bgGlassCards": True})
        self.assertEqual(ds_off["bgGlassIntensity"], 0)
        self.assertFalse(ds_off["bgGlassCards"])
        # Legacy bgGlassCards-only payload still works
        ds_leg = self.storage.update_desktop_settings({"bgGlassCards": True})
        self.assertEqual(ds_leg["bgGlassIntensity"], 40)

        # 2) Corrupt non-dict JSON root (e.g. "[]") must backup corrupt file and reset state cleanly
        self.storage.upsert_game({"id": "g_keep_check", "title": "Before Corrupt", "hours": 5.0})
        self.storage.db_path.write_text("[]", encoding="utf-8")
        self.storage.load()
        self.assertEqual(self.storage.state["games"], [])
        corrupt_copies = list(self.storage.data_dir.glob("gametracker_db.corrupt_*.json"))
        self.assertGreaterEqual(len(corrupt_copies), 1)

        # 3) export_media_zip sanitizes NaN and succeeds with allow_nan=False
        self.storage.upsert_game({"id": "g_nan", "title": "NaN Safe", "hours": 2.5})
        self.storage.state["games"][0]["_exactMinutes"] = float("nan")
        zpath = Path(self._td.name) / "media_bundle.zip"
        zres = self.storage.export_media_zip(zpath)
        self.assertTrue(zres["ok"])
        import zipfile as _zf
        with _zf.ZipFile(zpath, "r") as zf:
            parsed = json.loads(zf.read("gametracker_db.json").decode("utf-8"))
            self.assertEqual(parsed["games"][0]["_exactMinutes"], 0.0)

    def test_v834_csv_german_decimals_and_infinity_symbol(self):
        self.storage.update_app_prefs({"lang": "de"})
        self.storage.upsert_game({
            "title": "Decimal Test",
            "status": "Backlog",
            "hours": 0.0,
            "estimatedHours": 12.5,
            "copies": [{"platform": "Steam", "price": 29.99}],
        })
        csv_path = Path(self._td.name) / "out_de_dec.csv"
        cres = self.storage.export_csv(csv_path)
        self.assertTrue(cres["ok"])
        csv_txt = csv_path.read_text(encoding="utf-8-sig")
        self.assertIn(";0,00;12,5;;29,99;∞;", csv_txt)
        self.assertNotIn(";inf;", csv_txt)

    def test_v834_demo_mode_hardening_and_window_geometry_lock(self):
        from main import FramelessWindowController
        class DummyWin:
            x, y, width, height = 50, 50, 1280, 720
            def evaluate_js(self, code): pass

        ctrl = FramelessWindowController(self.storage, (100, 100, 1440, 900), False, lambda: None)
        ctrl.attach(DummyWin())
        api = DesktopAPI(self.storage, self.tracker, self.screenshots, self.lan_sync, hltb_batch=self.hltb, window_controller=ctrl)

        api.set_demo_mode(True)
        # open_game_media_folder must be blocked and NOT create a directory
        mres = api.open_game_media_folder("demo_g_01")
        self.assertFalse(mres["ok"])
        self.assertTrue(mres.get("demoBlocked"))
        self.assertFalse((self.storage.media_dir / "demo_g_01").exists())

        # stop_hltb_batch and stop_lan_sync remain callable to stop background jobs safely
        self.assertTrue(api.stop_hltb_batch()["ok"])
        self.assertTrue(api.stop_lan_sync()["ok"])

        # save_geometry_now must NOT write to DB during demo mode
        ws_before = dict(self.storage.state["desktopSettings"]["windowState"])
        ctrl.save_geometry_now()
        self.assertEqual(self.storage.state["desktopSettings"]["windowState"], ws_before)
        api.set_demo_mode(False)
        ctrl.cancel_timers()

    def test_v834_tracker_deleted_game_no_orphan_session_and_scanner_filters(self):
        # 1) Tracker must not create an orphaned session if game was deleted before finalization
        self.tracker.active_session = {
            "sessionId": "s_del_1",
            "gameId": "deleted_game_id",
            "gameTitle": "Deleted Game",
            "exeName": "deleted.exe",
            "startedAt": time.time() - 600,
            "lastTickMono": time.monotonic(),
            "lastSavedMono": time.monotonic(),
            "elapsedSec": 600.0,
            "savedMinutes": 0.0,
        }
        self.tracker._finalize_active_session_locked(create_backup=False, notify=False)
        self.assertEqual(self.storage.state["sessions"], [])

        # 2) Scanner must not exclude legitimate titles like Observer.exe
        from core.scanner import _pick_best_exes_in_dir
        gdir = Path(self._td.name) / "Observer"
        gdir.mkdir(parents=True, exist_ok=True)
        (gdir / "Observer.exe").write_bytes(b"MZ" + b"0" * 1024)
        (gdir / "DedicatedServer.exe").write_bytes(b"MZ" + b"0" * 1024)
        picked = _pick_best_exes_in_dir(gdir, "Observer")
        self.assertIn("Observer.exe", picked)
        self.assertNotIn("DedicatedServer.exe", picked)

    def test_v834_screenshot_move_preserves_source_if_game_missing(self):
        from PIL import Image
        src = Path(self._td.name) / "snip_test.png"
        Image.new("RGB", (32, 32), (46, 230, 166)).save(src, "PNG")
        self.storage.update_desktop_settings({"screenshotCopyMode": "move"})
        self.screenshots._copy_when_ready(src, {"gameId": "nonexistent_gid", "gameTitle": "Ghost", "sessionId": "s_1"})
        # Original file must still exist because DB add_game_media failed
        self.assertTrue(src.is_file())

    def test_v834_frontend_static_guards(self):
        core_js = (ROOT / "web" / "app_core.js").read_text(encoding="utf-8")
        an_js = (ROOT / "web" / "app_analytics.js").read_text(encoding="utf-8")
        i18n_js = (ROOT / "web" / "i18n.js").read_text(encoding="utf-8")
        self.assertIn("savingGameModal = true;", core_js)
        self.assertIn("main_extra: sp.hltbExtra || sp.hltb", core_js)
        self.assertIn("completionist: sp.hltbComp || sp.hltb", core_js)
        self.assertIn("savingSessionModal = true;", an_js)
        self.assertIn("Metadata batch stopped (offline)", an_js)
        self.assertNotIn("getElementById('sbDot')", an_js)
        self.assertNotIn("(0 % – 20 %)", i18n_js)
        self.assertIn("v8.4.0", (ROOT / "web" / "app.html").read_text(encoding="utf-8"))

    def test_v840_atomic_exports_backup_reason_ms_and_session_sanitization(self):
        self.storage.upsert_game({"id": "g_v840", "title": "V840 Game", "hours": 3.5, "copies": [{"platform": "Steam", "price": 15.0}]})
        # 1) Millisecond backup filename parses clean reason without ms prefix
        bdir = self.storage.get_backup_dir()
        ms_bk = bdir / "gametracker_backup_2026-12-30_12-00-00_508_pre_import.json"
        ms_bk.write_text(json.dumps(self.storage.state, allow_nan=False), encoding="utf-8")
        binfo = self.storage.get_backup_info(force=True)
        ms_entry = next((f for f in binfo["files"] if f["file"] == ms_bk.name), None)
        self.assertIsNotNone(ms_entry)
        self.assertEqual(ms_entry["reason"], "pre_import")

        # 2) restore_backup filters out corrupt non-dict session entries
        bad_bk = bdir / "gametracker_backup_2026-12-30_12-00-01_manual.json"
        bad_state = json.loads(json.dumps(self.storage.state))
        bad_state["sessions"] = [{"id": "s_ok", "gameId": "g_v840", "durationMin": 30}, "bad_string", 123, None]
        bad_bk.write_text(json.dumps(bad_state), encoding="utf-8")
        r_res = self.storage.restore_backup(bad_bk.name)
        self.assertTrue(r_res["ok"])
        self.assertEqual(len(self.storage.state["sessions"]), 1)
        self.assertEqual(self.storage.state["sessions"][0]["id"], "s_ok")

        # 3) Atomic CSV, HTML, Media-ZIP exports leave zero .tmp files behind
        csv_p = Path(self._td.name) / "v840.csv"
        html_p = Path(self._td.name) / "v840.html"
        zip_p = Path(self._td.name) / "v840.zip"
        self.assertTrue(self.storage.export_csv(csv_p)["ok"])
        self.assertTrue(self.storage.export_html_showcase(html_p)["ok"])
        self.assertTrue(self.storage.export_media_zip(zip_p)["ok"])
        self.assertEqual(list(Path(self._td.name).glob("*.tmp")), [])

    def test_v840_av_hardening_and_ui_fixes_static_checks(self):
        win_src = (ROOT / "core" / "win_utils.py").read_text(encoding="utf-8")
        self.assertNotIn("import subprocess", win_src)
        self.assertNotIn("AttachThreadInput", win_src)

        spec_src = (ROOT / "GameTracker.spec").read_text(encoding="utf-8")
        self.assertIn("upx=False", spec_src)
        self.assertNotIn("upx=True", spec_src)

        bat_src = (ROOT / "build_exe.bat").read_text(encoding="utf-8")
        self.assertIn("--noupx", bat_src)
        self.assertIn("--version-file", bat_src)
        self.assertIn("pyinstaller>=6.0,<7.0", bat_src)

        api_src = (ROOT / "core" / "api.py").read_text(encoding="utf-8")
        self.assertIn('APP_VERSION = "8.4.0', api_src)

        an_js = (ROOT / "web" / "app_analytics.js").read_text(encoding="utf-8")
        self.assertIn("let galleryLoadSeq = 0;", an_js)
        self.assertIn("_lastStatusBarSig = '';", an_js)
        self.assertIn("Created with GameTracker PC v8.4.0", an_js)

        cas_js = (ROOT / "web" / "app_casino.js").read_text(encoding="utf-8")
        self.assertIn("GT.resetCasinoSession = resetCasinoSession;", cas_js)

        core_js = (ROOT / "web" / "app_core.js").read_text(encoding="utf-8")
        self.assertIn("GT.resetCasinoSession()", core_js)
        self.assertIn("if (GT.activeTagFilter && !allTags.includes(GT.activeTagFilter))", core_js)

if __name__ == "__main__":
    unittest.main(verbosity=2)
