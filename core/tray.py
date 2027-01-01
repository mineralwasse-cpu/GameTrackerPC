import threading
from pathlib import Path
from typing import Callable, Optional

from PIL import Image, ImageDraw
import pystray

from core.logger import logger

try:
    from winotify import Notification
except Exception:
    Notification = None


def _build_default_icon() -> Image.Image:
    img = Image.new("RGBA", (64, 64), (15, 18, 24, 255))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((4, 4, 60, 60), radius=14, fill=(23, 28, 38, 255), outline=(79, 140, 255, 255), width=4)
    draw.ellipse((18, 22, 30, 34), fill=(79, 140, 255, 255))
    draw.ellipse((34, 22, 46, 34), fill=(46, 204, 113, 255))
    draw.rounded_rectangle((20, 40, 44, 48), radius=4, fill=(245, 197, 66, 255))
    return img


def send_windows_notification(title: str, message: str) -> None:
    if Notification is None:
        return
    try:
        toast = Notification(app_id="GameTracker PC", title=title, msg=message)
        toast.show()
    except Exception as exc:
        logger.log("Tray", f"Notification failed: {exc}", "WARN")


class TrayManager:
    def __init__(
        self,
        icon_path: Optional[Path],
        on_show: Callable[[], None],
        on_toggle_pause: Callable[[], bool],
        on_open_data: Callable[[], None],
        on_quit: Callable[[], None],
        is_paused_fn: Callable[[], bool],
        get_lang_fn: Callable[[], str] = lambda: "en",
        get_tooltip_fn: Optional[Callable[[], str]] = None,
    ) -> None:
        self.icon_path = icon_path
        self.on_show = on_show
        self.on_toggle_pause = on_toggle_pause
        self.on_open_data = on_open_data
        self.on_quit = on_quit
        self.is_paused_fn = is_paused_fn
        self.get_lang_fn = get_lang_fn
        self.get_tooltip_fn = get_tooltip_fn
        self._icon: Optional[pystray.Icon] = None
        self._thread: Optional[threading.Thread] = None

    def _is_de(self) -> bool:
        try:
            return self.get_lang_fn() == "de"
        except Exception:
            return False

    def _load_image(self) -> Image.Image:
        if self.icon_path and self.icon_path.exists():
            try:
                with Image.open(self.icon_path) as im:
                    return im.convert("RGBA").resize((64, 64), getattr(Image, "Resampling", Image).LANCZOS)
            except Exception:
                pass
        return _build_default_icon()

    def start(self) -> None:
        menu = pystray.Menu(
            pystray.MenuItem(
                lambda item: "GameTracker öffnen" if self._is_de() else "Open GameTracker",
                lambda icon, item: self.on_show(),
                default=True,
            ),
            pystray.MenuItem(
                lambda item: (
                    ("Tracking fortsetzen" if self.is_paused_fn() else "Tracking pausieren")
                    if self._is_de()
                    else ("Resume Tracking" if self.is_paused_fn() else "Pause Tracking")
                ),
                lambda icon, item: (self.on_toggle_pause(), self.refresh()),
            ),
            pystray.MenuItem(
                lambda item: "Daten-Ordner öffnen" if self._is_de() else "Open Data Folder",
                lambda icon, item: self.on_open_data(),
            ),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem(
                lambda item: "Beenden" if self._is_de() else "Quit",
                lambda icon, item: self.on_quit(),
            ),
        )
        self._icon = pystray.Icon("GameTrackerPC", self._load_image(), self._build_tooltip(), menu)
        self._thread = threading.Thread(target=self._icon.run, name="SystemTray", daemon=True)
        self._thread.start()

    def _build_tooltip(self) -> str:
        if self.get_tooltip_fn:
            try:
                tip = str(self.get_tooltip_fn() or "").strip()
                if tip:
                    return tip[:120]
            except Exception:
                pass
        return "GameTracker PC"

    def refresh(self) -> None:
        if self._icon:
            try:
                self._icon.title = self._build_tooltip()
                self._icon.update_menu()
            except Exception:
                pass

    def stop(self) -> None:
        if self._icon:
            try:
                self._icon.stop()
            except Exception:
                pass
