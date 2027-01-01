import ctypes
import io
import os
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from ctypes import wintypes
from pathlib import Path
from typing import Callable, Dict, Optional, Tuple

from core.logger import logger

try:
    import winreg
except ImportError:
    winreg = None

AUTOSTART_REG_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
AUTOSTART_VALUE_NAME = "GameTrackerPC"
SINGLE_INSTANCE_MUTEX = r"Local\GameTrackerPC_SingleInstance_v6"


class GUID(ctypes.Structure):
    _fields_ = [
        ("Data1", wintypes.DWORD),
        ("Data2", wintypes.WORD),
        ("Data3", wintypes.WORD),
        ("Data4", wintypes.BYTE * 8),
    ]


# Official Windows Known Folder ID for Screenshots: {B7BEDE81-DF94-4682-A7D8-57A52620B86F}
FOLDERID_Screenshots = GUID(
    0xB7BEDE81,
    0xDF94,
    0x4682,
    (wintypes.BYTE * 8)(0xA7, 0xD8, 0x57, 0xA5, 0x26, 0x20, 0xB8, 0x6F),
)


def get_app_root_dir() -> Path:
    """
    Returns the true folder where GameTracker.exe lives (when frozen by PyInstaller)
    or the project root folder (when running from source). Never returns _MEIPASS.
    """
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent.parent


def get_standard_app_data_dir() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "GameTracker"
    return Path.home() / ".gametracker"


def get_portable_data_dir() -> Path:
    return get_app_root_dir() / "GameTrackerData"


def get_windows_screenshots_dir() -> Optional[Path]:
    """Language-independent lookup of the Windows 11 Screenshots folder."""
    if sys.platform == "win32":
        try:
            shell32 = ctypes.windll.shell32
            ole32 = ctypes.windll.ole32
            shell32.SHGetKnownFolderPath.argtypes = [
                ctypes.POINTER(GUID),
                wintypes.DWORD,
                wintypes.HANDLE,
                ctypes.POINTER(ctypes.c_void_p),
            ]
            shell32.SHGetKnownFolderPath.restype = ctypes.c_long
            ole32.CoTaskMemFree.argtypes = [ctypes.c_void_p]
            ole32.CoTaskMemFree.restype = None
            p_path = ctypes.c_void_p()
            hr = shell32.SHGetKnownFolderPath(
                ctypes.byref(FOLDERID_Screenshots),
                0,
                None,
                ctypes.byref(p_path),
            )
            try:
                if hr == 0 and p_path.value:
                    folder = Path(ctypes.wstring_at(p_path.value))
                    if folder.exists():
                        return folder
            finally:
                if p_path.value:
                    ole32.CoTaskMemFree(p_path)
        except Exception as exc:
            logger.log("WinUtils", f"SHGetKnownFolderPath failed: {exc}", "WARN")

    home = Path.home()
    for candidate in (
        home / "Pictures" / "Screenshots",
        home / "OneDrive" / "Pictures" / "Screenshots",
        home / "Bilder" / "Screenshots",
        home / "OneDrive" / "Bilder" / "Screenshots",
    ):
        if candidate.exists():
            return candidate
    return None


def open_in_explorer(path: Path) -> None:
    target = str(path)
    try:
        if hasattr(os, "startfile"):
            os.startfile(target)
        else:
            subprocess.Popen(["explorer", target])
    except Exception:
        try:
            subprocess.Popen(["explorer", target])
        except Exception as exc:
            logger.log("WinUtils", f"Could not open explorer for {target}: {exc}", "WARN")


def open_external_url(url: str) -> bool:
    u = str(url or "").strip()
    if not (u.startswith("http://") or u.startswith("https://")):
        return False
    try:
        webbrowser.open(u)
        return True
    except Exception as exc:
        logger.log("WinUtils", f"Failed to open URL {u}: {exc}", "WARN")
        return False


def get_local_lan_ip() -> str:
    """Detects primary local LAN IPv4 address for WLAN QR transfer (no external traffic)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("192.168.1.1", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
        finally:
            s.close()
    except Exception:
        pass
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and not ip.startswith("169.254."):
                return ip
    except Exception:
        pass
    return "127.0.0.1"


def _get_autostart_command() -> str:
    if getattr(sys, "frozen", False):
        return f'"{sys.executable}"'
    main_py = Path(__file__).resolve().parent.parent / "main.py"
    py_exe = Path(sys.executable)
    pythonw = py_exe.with_name("pythonw.exe")
    runner = pythonw if pythonw.exists() else py_exe
    return f'"{runner}" "{main_py}"'


def get_autostart_enabled() -> bool:
    if winreg is None:
        return False
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, AUTOSTART_REG_PATH, 0, winreg.KEY_READ) as key:
            val, _ = winreg.QueryValueEx(key, AUTOSTART_VALUE_NAME)
            return bool(str(val).strip())
    except FileNotFoundError:
        return False
    except Exception:
        return False


def set_autostart_enabled(enabled: bool) -> bool:
    if winreg is None:
        return False
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, AUTOSTART_REG_PATH, 0, winreg.KEY_SET_VALUE) as key:
            if enabled:
                winreg.SetValueEx(key, AUTOSTART_VALUE_NAME, 0, winreg.REG_SZ, _get_autostart_command())
            else:
                try:
                    winreg.DeleteValue(key, AUTOSTART_VALUE_NAME)
                except FileNotFoundError:
                    pass
        return True
    except Exception as exc:
        logger.log("WinUtils", f"Autostart update failed: {exc}", "WARN")
        return False


def get_virtual_screen_bounds() -> Tuple[int, int, int, int]:
    """Returns (left, top, width, height) of the Windows virtual desktop (all monitors)."""
    if sys.platform == "win32":
        try:
            u32 = ctypes.windll.user32
            left = int(u32.GetSystemMetrics(76))    # SM_XVIRTUALSCREEN
            top = int(u32.GetSystemMetrics(77))     # SM_YVIRTUALSCREEN
            width = int(u32.GetSystemMetrics(78))   # SM_CXVIRTUALSCREEN
            height = int(u32.GetSystemMetrics(79))  # SM_CYVIRTUALSCREEN
            if width > 0 and height > 0:
                return (left, top, width, height)
        except Exception:
            pass
    return (0, 0, 1920, 1080)


def validate_window_geometry(
    x: Optional[int],
    y: Optional[int],
    width: int,
    height: int,
) -> Tuple[Optional[int], Optional[int], int, int]:
    """Ensures saved window coordinates remain visible if a secondary monitor was disconnected."""
    vleft, vtop, vwidth, vheight = get_virtual_screen_bounds()
    w = max(1020, min(int(width or 1440), max(1020, vwidth)))
    h = max(680, min(int(height or 900), max(680, vheight)))
    if x is None or y is None:
        return (None, None, w, h)
    ix, iy = int(x), int(y)
    if ix <= -10000 or iy <= -10000:
        return (None, None, w, h)
    if ix + 120 < vleft or ix > vleft + vwidth - 120:
        return (None, None, w, h)
    if iy < vtop - 20 or iy > vtop + vheight - 80:
        return (None, None, w, h)
    return (ix, iy, w, h)


def get_win32_window_flags(title: str) -> Dict[str, bool]:
    """
    Checks whether our own top-level Windows window is visible, minimized (iconic),
    or maximized (zoomed) so we never save invalid tray/minimized geometry.
    """
    flags = {"found": False, "visible": True, "minimized": False, "maximized": False}
    if sys.platform != "win32":
        return flags
    try:
        user32 = ctypes.windll.user32
        EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
        user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        user32.GetWindowThreadProcessId.restype = wintypes.DWORD
        user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
        user32.GetWindowTextLengthW.restype = ctypes.c_int
        user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
        user32.GetWindowTextW.restype = ctypes.c_int
        user32.IsWindowVisible.argtypes = [wintypes.HWND]
        user32.IsWindowVisible.restype = wintypes.BOOL
        user32.IsIconic.argtypes = [wintypes.HWND]
        user32.IsIconic.restype = wintypes.BOOL
        user32.IsZoomed.argtypes = [wintypes.HWND]
        user32.IsZoomed.restype = wintypes.BOOL
        user32.EnumWindows.argtypes = [EnumWindowsProc, wintypes.LPARAM]
        user32.EnumWindows.restype = wintypes.BOOL
        my_pid = os.getpid()

        def callback(hwnd, lparam):
            pid = wintypes.DWORD()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if pid.value != my_pid:
                return True
            length = user32.GetWindowTextLengthW(hwnd)
            if length <= 0:
                return True
            buf = ctypes.create_unicode_buffer(length + 1)
            user32.GetWindowTextW(hwnd, buf, length + 1)
            if title in buf.value:
                flags["found"] = True
                flags["visible"] = bool(user32.IsWindowVisible(hwnd))
                flags["minimized"] = bool(user32.IsIconic(hwnd))
                flags["maximized"] = bool(user32.IsZoomed(hwnd))
                return False
            return True

        user32.EnumWindows(EnumWindowsProc(callback), 0)
    except Exception:
        pass
    return flags


def find_own_hwnd(title: str) -> Optional[int]:
    """Finds the Win32 HWND of our own process's top-level window matching title."""
    if sys.platform != "win32":
        return None
    try:
        user32 = ctypes.windll.user32
        EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
        user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        user32.GetWindowThreadProcessId.restype = wintypes.DWORD
        user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
        user32.GetWindowTextLengthW.restype = ctypes.c_int
        user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
        user32.GetWindowTextW.restype = ctypes.c_int
        user32.EnumWindows.argtypes = [EnumWindowsProc, wintypes.LPARAM]
        user32.EnumWindows.restype = wintypes.BOOL

        my_pid = os.getpid()
        found: Dict[str, Optional[int]] = {"hwnd": None}

        def callback(hwnd, lparam):
            pid = wintypes.DWORD()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if pid.value != my_pid:
                return True
            length = user32.GetWindowTextLengthW(hwnd)
            if length <= 0:
                return True
            buf = ctypes.create_unicode_buffer(length + 1)
            user32.GetWindowTextW(hwnd, buf, length + 1)
            if title in buf.value:
                found["hwnd"] = int(hwnd)
                return False
            return True

        user32.EnumWindows(EnumWindowsProc(callback), 0)
        return found["hwnd"]
    except Exception:
        return None


def get_cursor_pos() -> Optional[Tuple[int, int]]:
    """Returns current cursor (x, y) in native Win32 virtual screen coordinates."""
    if sys.platform != "win32":
        return None
    try:
        user32 = ctypes.windll.user32
        pt = wintypes.POINT()
        user32.GetCursorPos.argtypes = [ctypes.POINTER(wintypes.POINT)]
        user32.GetCursorPos.restype = wintypes.BOOL
        if user32.GetCursorPos(ctypes.byref(pt)):
            return (int(pt.x), int(pt.y))
    except Exception:
        pass
    return None


def get_window_rect(hwnd: int) -> Optional[Tuple[int, int, int, int]]:
    """Returns (x, y, width, height) of a Win32 HWND."""
    if sys.platform != "win32" or not hwnd:
        return None
    try:
        user32 = ctypes.windll.user32
        rect = wintypes.RECT()
        user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
        user32.GetWindowRect.restype = wintypes.BOOL
        if user32.GetWindowRect(wintypes.HWND(hwnd), ctypes.byref(rect)):
            return (int(rect.left), int(rect.top), int(rect.right - rect.left), int(rect.bottom - rect.top))
    except Exception:
        pass
    return None


def set_window_rect(hwnd: int, x: int, y: int, width: int, height: int) -> bool:
    """Moves and resizes a Win32 HWND atomically without flicker or Z-order disruption."""
    if sys.platform != "win32" or not hwnd:
        return False
    try:
        user32 = ctypes.windll.user32
        user32.SetWindowPos.argtypes = [
            wintypes.HWND,
            wintypes.HWND,
            ctypes.c_int,
            ctypes.c_int,
            ctypes.c_int,
            ctypes.c_int,
            wintypes.UINT,
        ]
        user32.SetWindowPos.restype = wintypes.BOOL
        SWP_NOZORDER = 0x0004
        SWP_NOACTIVATE = 0x0010
        return bool(
            user32.SetWindowPos(
                wintypes.HWND(hwnd),
                wintypes.HWND(0),
                int(x),
                int(y),
                max(300, int(width)),
                max(200, int(height)),
                SWP_NOZORDER | SWP_NOACTIVATE,
            )
        )
    except Exception:
        return False


class _MONITORINFO(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.DWORD),
        ("rcMonitor", wintypes.RECT),
        ("rcWork", wintypes.RECT),
        ("dwFlags", wintypes.DWORD),
    ]


def _query_monitor_work_area_handle(hmon: int) -> Optional[Tuple[int, int, int, int]]:
    try:
        user32 = ctypes.windll.user32
        user32.GetMonitorInfoW.argtypes = [wintypes.HMONITOR, ctypes.POINTER(_MONITORINFO)]
        user32.GetMonitorInfoW.restype = wintypes.BOOL
        mi = _MONITORINFO()
        mi.cbSize = ctypes.sizeof(_MONITORINFO)
        if hmon and user32.GetMonitorInfoW(wintypes.HMONITOR(hmon), ctypes.byref(mi)):
            r = mi.rcWork
            return (int(r.left), int(r.top), max(600, int(r.right - r.left)), max(400, int(r.bottom - r.top)))
    except Exception:
        pass
    return None


def get_monitor_work_area(hwnd: int) -> Tuple[int, int, int, int]:
    """Returns (left, top, width, height) of the monitor work area (excluding Windows taskbar) containing hwnd."""
    if sys.platform == "win32" and hwnd:
        try:
            user32 = ctypes.windll.user32
            user32.MonitorFromWindow.argtypes = [wintypes.HWND, wintypes.DWORD]
            user32.MonitorFromWindow.restype = wintypes.HMONITOR
            MONITOR_DEFAULTTONEAREST = 2
            hmon = user32.MonitorFromWindow(wintypes.HWND(hwnd), MONITOR_DEFAULTTONEAREST)
            wa = _query_monitor_work_area_handle(hmon)
            if wa:
                return wa
        except Exception:
            pass
    return get_virtual_screen_bounds()


def get_monitor_work_area_for_point(x: int, y: int) -> Tuple[int, int, int, int]:
    """Returns work area (left, top, width, height) of the monitor containing screen point (x, y)."""
    if sys.platform == "win32":
        try:
            user32 = ctypes.windll.user32
            user32.MonitorFromPoint.argtypes = [wintypes.POINT, wintypes.DWORD]
            user32.MonitorFromPoint.restype = wintypes.HMONITOR
            MONITOR_DEFAULTTONEAREST = 2
            hmon = user32.MonitorFromPoint(wintypes.POINT(int(x), int(y)), MONITOR_DEFAULTTONEAREST)
            wa = _query_monitor_work_area_handle(hmon)
            if wa:
                return wa
        except Exception:
            pass
    return get_virtual_screen_bounds()


def set_window_rounded_corners(hwnd: int, rounded: bool = True) -> None:
    """Applies Windows 11 native DWM rounded corners + dark frame to a frameless window (safe no-op on Win10)."""
    if sys.platform != "win32" or not hwnd:
        return
    try:
        dwmapi = ctypes.windll.dwmapi
        dwmapi.DwmSetWindowAttribute.argtypes = [
            wintypes.HWND,
            wintypes.DWORD,
            ctypes.c_void_p,
            wintypes.DWORD,
        ]
        dwmapi.DwmSetWindowAttribute.restype = ctypes.c_long
        DWMWA_USE_IMMERSIVE_DARK_MODE = 20
        DWMWA_WINDOW_CORNER_PREFERENCE = 33
        dark = ctypes.c_int(1)
        dwmapi.DwmSetWindowAttribute(wintypes.HWND(hwnd), DWMWA_USE_IMMERSIVE_DARK_MODE, ctypes.byref(dark), ctypes.sizeof(dark))
        pref = ctypes.c_int(2 if rounded else 1)  # 2 = DWMWCP_ROUND, 1 = DWMWCP_DONOTROUND
        dwmapi.DwmSetWindowAttribute(wintypes.HWND(hwnd), DWMWA_WINDOW_CORNER_PREFERENCE, ctypes.byref(pref), ctypes.sizeof(pref))
    except Exception:
        pass


def bring_window_to_front(title: str) -> bool:
    """Reliably restores and brings our own Windows top-level window to the foreground."""
    if sys.platform != "win32":
        return False
    try:
        hwnd = find_own_hwnd(title)
        if not hwnd:
            return False
        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        user32.IsIconic.argtypes = [wintypes.HWND]
        user32.IsIconic.restype = wintypes.BOOL
        user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
        user32.ShowWindow.restype = wintypes.BOOL
        user32.SetForegroundWindow.argtypes = [wintypes.HWND]
        user32.SetForegroundWindow.restype = wintypes.BOOL
        user32.BringWindowToTop.argtypes = [wintypes.HWND]
        user32.BringWindowToTop.restype = wintypes.BOOL
        user32.GetForegroundWindow.argtypes = []
        user32.GetForegroundWindow.restype = wintypes.HWND
        user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        user32.GetWindowThreadProcessId.restype = wintypes.DWORD
        user32.AttachThreadInput.argtypes = [wintypes.DWORD, wintypes.DWORD, wintypes.BOOL]
        user32.AttachThreadInput.restype = wintypes.BOOL
        kernel32.GetCurrentThreadId.argtypes = []
        kernel32.GetCurrentThreadId.restype = wintypes.DWORD

        SW_RESTORE = 9
        SW_SHOW = 5
        h_win = wintypes.HWND(hwnd)
        user32.ShowWindow(h_win, SW_RESTORE if user32.IsIconic(h_win) else SW_SHOW)
        if not user32.SetForegroundWindow(h_win):
            fg = user32.GetForegroundWindow()
            fg_tid = user32.GetWindowThreadProcessId(fg, None) if fg else 0
            cur_tid = kernel32.GetCurrentThreadId()
            attached = False
            if fg_tid and fg_tid != cur_tid:
                attached = bool(user32.AttachThreadInput(fg_tid, cur_tid, True))
            try:
                user32.BringWindowToTop(h_win)
                user32.SetForegroundWindow(h_win)
            finally:
                if attached:
                    user32.AttachThreadInput(fg_tid, cur_tid, False)
        return True
    except Exception:
        pass
    return False


def get_visible_window_titles_by_pid() -> Dict[int, str]:
    """Read-only Win32 EnumWindows mapping PID -> visible window title."""
    pid_titles: Dict[int, str] = {}
    if sys.platform != "win32":
        return pid_titles
    try:
        user32 = ctypes.windll.user32
        EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
        user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        user32.GetWindowThreadProcessId.restype = wintypes.DWORD
        user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
        user32.GetWindowTextLengthW.restype = ctypes.c_int
        user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
        user32.GetWindowTextW.restype = ctypes.c_int
        user32.IsWindowVisible.argtypes = [wintypes.HWND]
        user32.IsWindowVisible.restype = wintypes.BOOL
        user32.EnumWindows.argtypes = [EnumWindowsProc, wintypes.LPARAM]
        user32.EnumWindows.restype = wintypes.BOOL

        def callback(hwnd, lparam):
            if not user32.IsWindowVisible(hwnd):
                return True
            length = user32.GetWindowTextLengthW(hwnd)
            if length <= 0:
                return True
            buf = ctypes.create_unicode_buffer(length + 1)
            user32.GetWindowTextW(hwnd, buf, length + 1)
            title = buf.value.strip()
            if not title:
                return True
            pid = wintypes.DWORD()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if pid.value and pid.value not in pid_titles:
                pid_titles[pid.value] = title
            return True

        user32.EnumWindows(EnumWindowsProc(callback), 0)
    except Exception as exc:
        logger.log("WinUtils", f"EnumWindows failed: {exc}", "WARN")
    return pid_titles


def copy_image_to_clipboard(image_path: Path) -> Tuple[bool, str]:
    """Copies an image file as CF_DIB bitmap to the Windows clipboard."""
    if not image_path.exists() or not image_path.is_file():
        return (False, "File not found")
    if sys.platform != "win32":
        return (False, "Clipboard image copy is only available on Windows")

    try:
        from PIL import Image

        with Image.open(image_path) as img:
            rgb = img.convert("RGB")
            output = io.BytesIO()
            rgb.save(output, "BMP")
            dib_data = output.getvalue()[14:]

        CF_DIB = 8
        GMEM_MOVEABLE = 0x0002

        kernel32 = ctypes.windll.kernel32
        user32 = ctypes.windll.user32

        kernel32.GlobalAlloc.argtypes = [wintypes.UINT, ctypes.c_size_t]
        kernel32.GlobalAlloc.restype = wintypes.HGLOBAL
        kernel32.GlobalLock.argtypes = [wintypes.HGLOBAL]
        kernel32.GlobalLock.restype = wintypes.LPVOID
        kernel32.GlobalUnlock.argtypes = [wintypes.HGLOBAL]
        kernel32.GlobalFree.argtypes = [wintypes.HGLOBAL]
        user32.OpenClipboard.argtypes = [wintypes.HWND]
        user32.OpenClipboard.restype = wintypes.BOOL
        user32.EmptyClipboard.argtypes = []
        user32.EmptyClipboard.restype = wintypes.BOOL
        user32.CloseClipboard.argtypes = []
        user32.CloseClipboard.restype = wintypes.BOOL
        user32.SetClipboardData.argtypes = [wintypes.UINT, wintypes.HANDLE]
        user32.SetClipboardData.restype = wintypes.HANDLE

        h_global = kernel32.GlobalAlloc(GMEM_MOVEABLE, len(dib_data))
        if not h_global:
            return (False, "GlobalAlloc failed")

        ptr = kernel32.GlobalLock(h_global)
        if not ptr:
            kernel32.GlobalFree(h_global)
            return (False, "GlobalLock failed")
        ctypes.memmove(ptr, dib_data, len(dib_data))
        kernel32.GlobalUnlock(h_global)

        opened = False
        for attempt in range(6):
            if user32.OpenClipboard(0):
                opened = True
                break
            time.sleep(0.05 * (attempt + 1))
        if not opened:
            kernel32.GlobalFree(h_global)
            return (False, "Clipboard is currently busy")

        try:
            user32.EmptyClipboard()
            res = user32.SetClipboardData(CF_DIB, h_global)
            if not res:
                kernel32.GlobalFree(h_global)
                return (False, "SetClipboardData failed")
        finally:
            user32.CloseClipboard()
        return (True, "OK")
    except Exception as exc:
        logger.log("WinUtils", f"Clipboard copy failed: {exc}", "WARN")
        return (False, str(exc))


class SingleInstanceManager:
    """Prevents duplicate GameTracker instances using a Windows Named Mutex + loopback wake-up port."""

    def __init__(self, on_wake: Optional[Callable[[], None]] = None) -> None:
        self.on_wake = on_wake
        self._mutex_handle = None
        self._sock: Optional[socket.socket] = None
        self._stop = threading.Event()
        self._port_file = get_standard_app_data_dir() / "instance.port"

    def acquire_or_wake(self) -> bool:
        if sys.platform == "win32":
            try:
                kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
                kernel32.CreateMutexW.argtypes = [wintypes.LPVOID, wintypes.BOOL, wintypes.LPCWSTR]
                kernel32.CreateMutexW.restype = wintypes.HANDLE
                kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
                kernel32.CloseHandle.restype = wintypes.BOOL
                ERROR_ALREADY_EXISTS = 183
                handle = kernel32.CreateMutexW(None, False, SINGLE_INSTANCE_MUTEX)
                last_err = ctypes.get_last_error()
                if handle and last_err == ERROR_ALREADY_EXISTS:
                    kernel32.CloseHandle(handle)
                    self._signal_existing_instance()
                    return False
                self._mutex_handle = handle
            except Exception as exc:
                logger.log("SingleInstance", f"Mutex check failed: {exc}", "WARN")

        self._start_wake_listener()
        return True

    def _signal_existing_instance(self) -> None:
        try:
            if not self._port_file.exists():
                return
            port = int(self._port_file.read_text(encoding="utf-8").strip())
            with socket.create_connection(("127.0.0.1", port), timeout=1.5) as s:
                s.sendall(b"WAKE\n")
        except Exception as exc:
            logger.log("SingleInstance", f"Wake signal failed: {exc}", "WARN")

    def _start_wake_listener(self) -> None:
        try:
            self._port_file.parent.mkdir(parents=True, exist_ok=True)
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind(("127.0.0.1", 0))
            sock.listen(5)
            port = sock.getsockname()[1]
            self._port_file.write_text(str(port), encoding="utf-8")
            self._sock = sock
            t = threading.Thread(target=self._listen_loop, name="SingleInstanceWake", daemon=True)
            t.start()
        except Exception as exc:
            logger.log("SingleInstance", f"Could not start wake listener: {exc}", "WARN")

    def _listen_loop(self) -> None:
        while not self._stop.is_set() and self._sock:
            try:
                conn, _ = self._sock.accept()
                with conn:
                    conn.settimeout(2.0)
                    data = conn.recv(64)
                    if b"WAKE" in data and self.on_wake:
                        logger.log("SingleInstance", "Second instance detected -> bringing window to front")
                        self.on_wake()
            except socket.timeout:
                continue
            except OSError:
                break
            except Exception:
                continue

    def release(self) -> None:
        self._stop.set()
        if self._sock:
            try:
                self._sock.close()
            except Exception:
                pass
            self._sock = None
        try:
            if self._port_file.exists():
                self._port_file.unlink()
        except Exception:
            pass
        if self._mutex_handle and sys.platform == "win32":
            try:
                kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
                kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
                kernel32.CloseHandle.restype = wintypes.BOOL
                kernel32.CloseHandle(self._mutex_handle)
            except Exception:
                pass
            self._mutex_handle = None
