import json
import threading
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, Optional

from core.logger import logger
from core.storage import Storage, pick_hours_from_hltb_data


def _query_hltb(title: str, metric: str = "main_extra", timeout: float = 6.0) -> Optional[Dict[str, Any]]:
    """
    Queries HowLongToBeat via howlongtobeatpy (if installed) and returns ALL 3 lengths
    (main, main_extra, completionist) in hltbData so switching metrics later works 100% offline.
    Never raises; returns None on error.
    """
    q = str(title or "").strip()
    if not q:
        return None
    try:
        from howlongtobeatpy import HowLongToBeat

        ex = ThreadPoolExecutor(max_workers=1)
        fut = ex.submit(lambda: HowLongToBeat(input_minimum_similarity=0.45).search(q))
        try:
            results = fut.result(timeout=timeout)
        except FuturesTimeoutError:
            fut.cancel()
            logger.log("HLTB", f"HLTB query timed out after {timeout:.0f}s for '{q}'", "WARN")
            return {"_networkError": True}
        finally:
            ex.shutdown(wait=False, cancel_futures=True)
        if not results:
            return None

        q_low = q.lower()
        best = next((r for r in results if str(getattr(r, "game_name", "")).strip().lower() == q_low), None)
        if best is None:
            best = max(results, key=lambda r: float(getattr(r, "similarity", 0.0) or 0.0))

        main_story = round(float(getattr(best, "main_story", 0) or 0), 1)
        main_extra = round(float(getattr(best, "main_extra", 0) or 0), 1)
        comp = round(float(getattr(best, "completionist", 0) or 0), 1)

        if main_story <= 0 and main_extra <= 0 and comp <= 0:
            return None

        matched_title = str(getattr(best, "game_name", q))
        hltb_data = {
            "main": main_story if main_story > 0 else None,
            "main_extra": main_extra if main_extra > 0 else None,
            "completionist": comp if comp > 0 else None,
            "source": "HLTB",
            "matchedTitle": matched_title,
        }
        chosen, label = pick_hours_from_hltb_data(hltb_data, metric)
        if not chosen:
            return None
        return {
            "hours": chosen,
            "source": label,
            "matchedTitle": matched_title,
            "hltbData": hltb_data,
        }
    except ImportError:
        logger.log("HLTB", "howlongtobeatpy not installed -> falling back to RAWG", "WARN")
        return None
    except Exception as exc:
        logger.log("HLTB", f"HLTB query failed for '{q}': {exc}", "WARN")
        return {"_networkError": True}


def _query_rawg_playtime(title: str, rawg_key: str, timeout: float = 6.0) -> Optional[Dict[str, Any]]:
    """Fallback lookup using official RAWG API 'playtime' field (average hours)."""
    q = str(title or "").strip()
    key = str(rawg_key or "").strip()
    if not q or not key:
        return None
    try:
        url = (
            "https://api.rawg.io/api/games?"
            + urllib.parse.urlencode({"key": key, "search": q, "page_size": 5})
        )
        req = urllib.request.Request(url, headers={"User-Agent": "GameTrackerPC/8.3"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read(2 * 1024 * 1024).decode("utf-8", errors="ignore"))
        hits = data.get("results") or []
        if not hits:
            return None
        q_low = q.lower()
        best = next((h for h in hits if str(h.get("name", "")).strip().lower() == q_low), hits[0])
        pt = round(float(best.get("playtime") or 0), 1)
        if pt <= 0:
            return None
        matched_title = str(best.get("name") or q)
        return {
            "hours": pt,
            "source": "RAWG",
            "matchedTitle": matched_title,
            "hltbData": {
                "rawg": pt,
                "source": "RAWG",
                "matchedTitle": matched_title,
            },
        }
    except Exception as exc:
        logger.log("HLTB", f"RAWG fallback failed for '{q}': {exc}", "WARN")
        return {"_networkError": True}


def fetch_estimated_hours(title: str, rawg_key: str = "", metric: str = "main_extra") -> Dict[str, Any]:
    """Hybrid Option C lookup: HowLongToBeat (all 3 values cached) -> RAWG fallback."""
    res = _query_hltb(title, metric=metric)
    hltb_net_err = isinstance(res, dict) and bool(res.get("_networkError"))
    if res and not hltb_net_err:
        return {"ok": True, **res}

    res_rawg = _query_rawg_playtime(title, rawg_key)
    rawg_net_err = isinstance(res_rawg, dict) and bool(res_rawg.get("_networkError"))
    if res_rawg and not rawg_net_err:
        return {"ok": True, **res_rawg}

    net_err = hltb_net_err and (rawg_net_err or not str(rawg_key or "").strip())
    return {
        "ok": False,
        "hours": None,
        "source": "",
        "hltbData": None,
        "networkError": net_err,
        "error": "Network unreachable" if net_err else "No estimate found",
    }


class HltbBatchRunner:
    """
    Retroactive 1-click batch filler for missing estimatedHours or missing 3-value hltbData.
    - Never overwrites manually entered estimates (estimatedManual=True).
    - Uses polite rate-limit pacing (~400ms) and supports clean cancellation.
    """

    def __init__(
        self,
        storage: Storage,
        on_done: Optional[Callable[[], None]] = None,
    ) -> None:
        self.storage = storage
        self.on_done = on_done
        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._status: Dict[str, Any] = {
            "running": False,
            "total": 0,
            "processed": 0,
            "updated": 0,
            "hltbHits": 0,
            "rawgHits": 0,
            "currentTitle": "",
            "finished": False,
            "offlineAborted": False,
        }

    def get_status(self) -> Dict[str, Any]:
        with self._lock:
            return dict(self._status)

    def start(self) -> Dict[str, Any]:
        with self._lock:
            if self._status["running"]:
                return {"ok": False, "error": "Batch already running", "status": dict(self._status)}
            with self.storage._lock:
                targets = [
                    {"id": g["id"], "title": g.get("title", "")}
                    for g in self.storage.state.get("games", [])
                    if g.get("title")
                    and not g.get("estimatedManual")
                    and (not g.get("estimatedHours") or not g.get("hltbData"))
                ]
            if not targets:
                self._status = {
                    "running": False,
                    "total": 0,
                    "processed": 0,
                    "updated": 0,
                    "hltbHits": 0,
                    "rawgHits": 0,
                    "currentTitle": "",
                    "finished": True,
                    "offlineAborted": False,
                }
                return {"ok": True, "alreadyComplete": True, "status": dict(self._status)}

            self._stop_event.clear()
            self._status = {
                "running": True,
                "total": len(targets),
                "processed": 0,
                "updated": 0,
                "hltbHits": 0,
                "rawgHits": 0,
                "currentTitle": targets[0]["title"],
                "finished": False,
                "offlineAborted": False,
            }
            self._thread = threading.Thread(
                target=self._run_worker,
                args=(targets,),
                name="HltbBatch",
                daemon=True,
            )
            self._thread.start()
            logger.log("HLTB", f"Started retroactive HLTB/RAWG batch for {len(targets)} games")
            return {"ok": True, "status": dict(self._status)}

    def stop(self) -> Dict[str, Any]:
        self._stop_event.set()
        return {"ok": True, "status": self.get_status()}

    def _run_worker(self, targets: list) -> None:
        with self.storage._lock:
            rawg_key = str(self.storage.state.get("rawgKey") or "").strip()
            metric = str(self.storage.state.get("desktopSettings", {}).get("hltbMetric") or "main_extra")
        pending_unsaved = 0
        consec_net_err = 0
        offline_aborted = False
        try:
            for item in targets:
                if self._stop_event.is_set():
                    break
                gid = item["id"]
                title = item["title"]
                with self._lock:
                    self._status["currentTitle"] = title

                res = fetch_estimated_hours(title, rawg_key=rawg_key, metric=metric)
                if res.get("ok") and res.get("hours"):
                    consec_net_err = 0
                    src = str(res.get("source") or "")
                    updated = self.storage.set_hltb_result_if_missing(
                        gid,
                        float(res["hours"]),
                        res.get("hltbData"),
                        defer_save=True,
                    )
                    if updated:
                        pending_unsaved += 1
                        with self._lock:
                            self._status["updated"] += 1
                            if src.startswith("HLTB"):
                                self._status["hltbHits"] += 1
                            else:
                                self._status["rawgHits"] += 1
                        if pending_unsaved >= 15:
                            self.storage.save()
                            pending_unsaved = 0
                elif res.get("networkError"):
                    consec_net_err += 1
                else:
                    consec_net_err = 0

                with self._lock:
                    self._status["processed"] += 1

                if consec_net_err >= 4:
                    offline_aborted = True
                    logger.log("HLTB", "Aborted HLTB batch after 4 consecutive network errors (offline)", "WARN")
                    break

                if self._stop_event.wait(0.4):
                    break
        finally:
            if pending_unsaved > 0:
                try:
                    self.storage.save()
                except Exception:
                    pass
            with self._lock:
                self._status["running"] = False
                self._status["finished"] = True
                self._status["offlineAborted"] = offline_aborted
                self._status["currentTitle"] = ""
            logger.log(
                "HLTB",
                f"Batch finished: updated {self._status['updated']}/{self._status['total']} "
                f"(HLTB: {self._status['hltbHits']}, RAWG: {self._status['rawgHits']})",
            )
            if self.on_done:
                self.on_done()
