import base64
import io
import json
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable, Dict, Optional
from urllib.parse import parse_qs, urlparse

from core.logger import logger
from core.storage import Storage
from core.win_utils import get_local_lan_ip


def _build_qr_data_uri(url: str) -> str:
    """Generates a crisp QR code SVG data URI using the qrcode library."""
    try:
        import qrcode
        import qrcode.image.svg

        qr = qrcode.QRCode(
            version=None,
            error_correction=qrcode.constants.ERROR_CORRECT_M,
            box_size=8,
            border=2,
        )
        qr.add_data(url)
        qr.make(fit=True)
        img = qr.make_image(image_factory=qrcode.image.svg.SvgPathImage)
        buf = io.BytesIO()
        img.save(buf)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/svg+xml;base64,{b64}"
    except Exception as exc:
        logger.log("LANSync", f"QR SVG generation unavailable ({exc})", "WARN")
        return ""


class LanSyncServer:
    """Temporary local-network HTTP bridge for PC <-> iPhone JSON transfer via QR code."""

    def __init__(
        self,
        storage: Storage,
        on_import_done: Optional[Callable[[Dict[str, Any]], None]] = None,
    ) -> None:
        self.storage = storage
        self.on_import_done = on_import_done
        self._lock = threading.Lock()
        self._server: Optional[ThreadingHTTPServer] = None
        self._thread: Optional[threading.Thread] = None
        self._timer: Optional[threading.Timer] = None
        self._token: str = ""
        self._url: str = ""
        self._expires_at: float = 0.0
        self._exclude_key: bool = True

    def start(self, exclude_key: bool = True, timeout_sec: int = 600) -> Dict[str, Any]:
        with self._lock:
            self._stop_locked()
            self._exclude_key = bool(exclude_key)
            self._token = secrets.token_urlsafe(12)
            storage_ref = self.storage
            token_ref = self._token
            exclude_ref = self._exclude_key
            on_import_ref = self.on_import_done
            expires_ref = time.time() + timeout_sec

            class SyncHandler(BaseHTTPRequestHandler):
                timeout = 15

                def log_message(self, format, *args):
                    pass

                def _check_token(self) -> bool:
                    if time.time() > expires_ref:
                        return False
                    qs = parse_qs(urlparse(self.path).query)
                    provided = str(qs.get("t", [""])[0])
                    return bool(token_ref) and secrets.compare_digest(provided, token_ref)

                def _send_html(self, code: int, body: str) -> None:
                    raw = body.encode("utf-8")
                    self.send_response(code)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("X-Content-Type-Options", "nosniff")
                    self.send_header("Content-Length", str(len(raw)))
                    self.end_headers()
                    self.wfile.write(raw)

                def _send_json(self, code: int, obj: Any) -> None:
                    raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
                    self.send_response(code)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("X-Content-Type-Options", "nosniff")
                    self.send_header("Content-Length", str(len(raw)))
                    self.end_headers()
                    self.wfile.write(raw)

                def do_GET(self):
                    parsed = urlparse(self.path)
                    if not self._check_token():
                        self._send_html(403, "<h3>Invalid or expired sync link.</h3>")
                        return

                    if parsed.path == "/download":
                        payload = storage_ref.build_web_export_payload(exclude_key=exclude_ref)
                        storage_ref.mark_web_export_now()
                        raw = json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8")
                        fname = f"gametracker_web_{time.strftime('%Y-%m-%d')}.json"
                        self.send_response(200)
                        self.send_header("Content-Type", "application/json; charset=utf-8")
                        self.send_header("Content-Disposition", f'attachment; filename="{fname}"')
                        self.send_header("Cache-Control", "no-store")
                        self.send_header("X-Content-Type-Options", "nosniff")
                        self.send_header("Content-Length", str(len(raw)))
                        self.end_headers()
                        self.wfile.write(raw)
                        logger.log("LANSync", "iPhone/Browser downloaded Web-JSON")
                        return

                    with storage_ref._lock:
                        games_cnt = len(storage_ref.state.get("games", []))
                        is_de = storage_ref.state.get("lang", "en") == "de"
                    l_title = "GameTracker WLAN-Sync" if is_de else "GameTracker Wi-Fi Sync"
                    l_sub = f"Direkte Verbindung zu deinem PC im lokalen Heimnetz ({games_cnt} Spiele bereit)." if is_de else f"Direct local network connection to your PC ({games_cnt} games ready)."
                    l_s1 = "1. PC → iPhone (Web-JSON laden)" if is_de else "1. PC → iPhone (Download Web-JSON)"
                    l_dl = "⬇️ Web-JSON herunterladen" if is_de else "⬇️ Download Web-JSON"
                    l_s2 = "2. iPhone → PC (JSON zurücksenden)" if is_de else "2. iPhone → PC (Upload & Merge JSON)"
                    l_up = "⬆️ An PC senden & mergen" if is_de else "⬆️ Send to PC & Merge"
                    js_pick = "Bitte zuerst eine JSON-Datei auswählen." if is_de else "Please select a JSON file first."
                    js_send = "Sende an PC..." if is_de else "Sending to PC..."
                    js_ok_a = "✅ Erfolgreich gemergt (+" if is_de else "✅ Merged successfully (+"
                    js_ok_b = " neu, " if is_de else " added, "
                    js_ok_c = " aktualisiert)!" if is_de else " updated)!"
                    js_err = "Fehler" if is_de else "Error"
                    js_conn = "❌ Verbindung fehlgeschlagen: " if is_de else "❌ Connection failed: "
                    page = f"""<!doctype html>
<html lang="{'de' if is_de else 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{l_title}</title>
<style>
  body{{margin:0;padding:24px 16px;background:#0f1218;color:#e8edf5;font-family:-apple-system,system-ui,sans-serif;}}
  .card{{max-width:440px;margin:0 auto;background:#171c26;border:1px solid #2a3344;border-radius:16px;padding:22px;display:flex;flex-direction:column;gap:16px;}}
  h1{{margin:0;font-size:1.3rem;}}
  p{{margin:0;color:#9aa6b8;font-size:.9rem;line-height:1.45;}}
  .btn{{display:block;width:100%;text-align:center;text-decoration:none;padding:13px 16px;border-radius:11px;font-weight:700;font-size:1rem;border:none;cursor:pointer;box-sizing:border-box;}}
  .btn-dl{{background:#4f8cff;color:#0b0d12;}}
  .btn-up{{background:#22c55e;color:#07100a;margin-top:8px;}}
  input[type=file]{{width:100%;padding:10px;background:#1f2633;border:1px solid #2a3344;border-radius:10px;color:#e8edf5;box-sizing:border-box;}}
  #msg{{font-size:.9rem;font-weight:600;min-height:1.2em;}}
</style></head><body><div class="card">
  <h1>🎮 {l_title}</h1>
  <p>{l_sub}</p>
  <div>
    <p style="margin-bottom:8px;color:#e8edf5;font-weight:700;">{l_s1}</p>
    <a class="btn btn-dl" href="/download?t={token_ref}">{l_dl}</a>
  </div>
  <hr style="border:0;border-top:1px solid #2a3344;width:100%;">
  <div>
    <p style="margin-bottom:8px;color:#e8edf5;font-weight:700;">{l_s2}</p>
    <input type="file" id="f" accept=".json,application/json">
    <button class="btn btn-up" onclick="uploadJson()">{l_up}</button>
  </div>
  <div id="msg"></div>
</div>
<script>
async function uploadJson(){{
  const inp=document.getElementById('f');
  const msg=document.getElementById('msg');
  if(!inp.files.length){{msg.textContent={json.dumps(js_pick)};return;}}
  msg.textContent={json.dumps(js_send)};
  try{{
    const txt=await inp.files[0].text();
    const res=await fetch('/upload?t={token_ref}',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:txt}});
    const data=await res.json();
    if(data.ok) msg.textContent={json.dumps(js_ok_a)}+data.added+{json.dumps(js_ok_b)}+data.updated+{json.dumps(js_ok_c)};
    else msg.textContent='❌ '+(data.error||{json.dumps(js_err)});
  }}catch(e){{msg.textContent={json.dumps(js_conn)}+e.message;}}
}}
</script></body></html>"""
                    self._send_html(200, page)

                def do_POST(self):
                    parsed = urlparse(self.path)
                    if not self._check_token() or parsed.path != "/upload":
                        self._send_json(403, {"ok": False, "error": "Invalid token"})
                        return
                    try:
                        length = int(self.headers.get("Content-Length", "0"))
                        if length <= 0 or length > 25 * 1024 * 1024:
                            self._send_json(400, {"ok": False, "error": "Invalid file size"})
                            return
                        raw = self.rfile.read(length).decode("utf-8-sig")
                        data = json.loads(raw)
                        res = storage_ref.merge_web_json_payload(data)
                        if res.get("ok") and on_import_ref:
                            on_import_ref(res)
                        self._send_json(200, res)
                    except Exception as exc:
                        self._send_json(400, {"ok": False, "error": str(exc)})

            try:
                srv = ThreadingHTTPServer(("0.0.0.0", 0), SyncHandler)
                srv.daemon_threads = True
                port = srv.server_address[1]
                ip = get_local_lan_ip()
                self._server = srv
                self._url = f"http://{ip}:{port}/?t={self._token}"
                self._expires_at = expires_ref
                self._thread = threading.Thread(target=srv.serve_forever, name="LanSyncHTTP", daemon=True)
                self._thread.start()

                self._timer = threading.Timer(timeout_sec, self.stop)
                self._timer.daemon = True
                self._timer.start()

                qr_uri = _build_qr_data_uri(self._url)
                logger.log("LANSync", f"Started WLAN QR Sync on {ip}:{port}")
                return {
                    "ok": True,
                    "active": True,
                    "url": self._url,
                    "ip": ip,
                    "port": port,
                    "qrDataUri": qr_uri,
                    "expiresInSec": timeout_sec,
                }
            except Exception as exc:
                logger.log("LANSync", f"Could not start LAN Sync: {exc}", "ERROR")
                return {"ok": False, "error": str(exc)}

    def _stop_locked(self) -> None:
        if self._timer:
            try:
                self._timer.cancel()
            except Exception:
                pass
            self._timer = None
        if self._server:
            try:
                self._server.shutdown()
                self._server.server_close()
            except Exception:
                pass
            self._server = None
        self._url = ""
        self._token = ""
        self._expires_at = 0.0

    def stop(self) -> Dict[str, Any]:
        with self._lock:
            was_active = self._server is not None
            self._stop_locked()
            if was_active:
                logger.log("LANSync", "Stopped WLAN QR Sync server")
            return {"ok": True, "active": False}

    def get_status(self) -> Dict[str, Any]:
        with self._lock:
            active = self._server is not None
            rem = max(0, int(self._expires_at - time.time())) if active else 0
            return {"active": active, "url": self._url, "expiresInSec": rem}
