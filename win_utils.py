import ctypes
from ctypes import wintypes
import os
import shutil
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Dict, Iterable, Optional, Tuple

MAIN_WINDOW_TITLES = (
    "星月塔罗 · Starlight Tarot",
    "Starlight Tarot · Interactive Divination",
)
COMPANION_WINDOW_TITLES = (
    "星月塔罗 · 牌义与星象释义浮窗",
    "Starlight Tarot · Lore & Astrology Companion",
)

IS_WINDOWS = sys.platform == "win32"

if IS_WINDOWS:
    user32 = ctypes.windll.user32
    try:
        # Per-Monitor DPI Aware V2 so monitor/window coordinates match physical screen pixels
        user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except Exception:
        try:
            user32.SetProcessDPIAware()
        except Exception:
            pass

    GWL_EXSTYLE = -20
    WS_EX_LAYERED = 0x00080000
    LWA_ALPHA = 0x00000002

    HWND_TOPMOST = ctypes.c_void_p(-1)
    HWND_NOTOPMOST = ctypes.c_void_p(-2)

    SWP_NOSIZE = 0x0001
    SWP_NOMOVE = 0x0002
    SWP_NOACTIVATE = 0x0010
    SWP_SHOWWINDOW = 0x0040

    WM_CLOSE = 0x0010

    WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)

    user32.EnumWindows.argtypes = [WNDENUMPROC, wintypes.LPARAM]
    user32.EnumWindows.restype = ctypes.c_bool
    user32.IsWindowVisible.argtypes = [wintypes.HWND]
    user32.IsWindowVisible.restype = ctypes.c_bool
    user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
    user32.GetWindowTextLengthW.restype = ctypes.c_int
    user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    user32.GetWindowTextW.restype = ctypes.c_int
    user32.SetWindowPos.argtypes = [
        wintypes.HWND,
        ctypes.c_void_p,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_int,
        wintypes.UINT,
    ]
    user32.SetWindowPos.restype = ctypes.c_bool
    user32.SetLayeredWindowAttributes.argtypes = [
        wintypes.HWND,
        wintypes.COLORREF,
        wintypes.BYTE,
        wintypes.DWORD,
    ]
    user32.SetLayeredWindowAttributes.restype = ctypes.c_bool
    user32.PostMessageW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    user32.PostMessageW.restype = ctypes.c_bool
    user32.GetSystemMetrics.argtypes = [ctypes.c_int]
    user32.GetSystemMetrics.restype = ctypes.c_int

    if hasattr(user32, "GetWindowLongPtrW"):
        _get_window_long = user32.GetWindowLongPtrW
        _set_window_long = user32.SetWindowLongPtrW
        _get_window_long.argtypes = [wintypes.HWND, ctypes.c_int]
        _get_window_long.restype = ctypes.c_ssize_t
        _set_window_long.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_ssize_t]
        _set_window_long.restype = ctypes.c_ssize_t
    else:
        _get_window_long = user32.GetWindowLongW
        _set_window_long = user32.SetWindowLongW


def find_chromium_browser() -> Optional[str]:
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    ]
    for path in candidates:
        if os.path.exists(path):
            return path
    for name in ("msedge", "chrome", "chromium", "chromium-browser", "google-chrome"):
        found = shutil.which(name)
        if found:
            return found
    return None


def get_profile_dir(name: str) -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        profile = Path(local_app_data) / "StarlightTarot" / name
    else:
        profile = Path.home() / f".starlight_tarot_{name}"
    profile.mkdir(parents=True, exist_ok=True)
    return profile


def find_window_by_titles(prefixes: Iterable[str]) -> Optional[int]:
    if not IS_WINDOWS:
        return None
    prefix_tuple = tuple(prefixes)
    found: Optional[int] = None

    def callback(hwnd, _lparam):
        nonlocal found
        if not user32.IsWindowVisible(hwnd):
            return True
        length = user32.GetWindowTextLengthW(hwnd)
        if length <= 0:
            return True
        buf = ctypes.create_unicode_buffer(length + 1)
        user32.GetWindowTextW(hwnd, buf, length + 1)
        title = buf.value
        for prefix in prefix_tuple:
            if title == prefix or title.startswith(prefix):
                found = int(hwnd)
                return False
        return True

    user32.EnumWindows(WNDENUMPROC(callback), 0)
    return found


def get_primary_screen_size() -> Tuple[int, int]:
    if not IS_WINDOWS:
        return (1920, 1080)
    return (int(user32.GetSystemMetrics(0)), int(user32.GetSystemMetrics(1)))


class WindowManager:
    def __init__(self):
        self.borderless_enabled: bool = False
        self.companion_topmost: bool = True
        self.companion_opacity: float = 0.96
        self._companion_proc: Optional[subprocess.Popen] = None

    def is_companion_open(self) -> bool:
        return find_window_by_titles(COMPANION_WINDOW_TITLES) is not None

    def set_main_borderless(self, enabled: bool) -> Dict:
        """Record borderless fullscreen state and keep companion above main window."""
        self.borderless_enabled = bool(enabled)
        if not IS_WINDOWS:
            return {"ok": True, "mode": "browser", "borderless": self.borderless_enabled}

        hwnd = find_window_by_titles(MAIN_WINDOW_TITLES)
        if hwnd:
            user32.SetWindowPos(
                hwnd,
                HWND_NOTOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            )

        self.refresh_companion_window()
        return {"ok": True, "mode": "browser_with_zorder", "borderless": self.borderless_enabled}

    def open_companion_window(self, base_url: str) -> Dict:
        existing = find_window_by_titles(COMPANION_WINDOW_TITLES)
        if existing:
            self.refresh_companion_window()
            return {"ok": True, "already_open": True}

        browser = find_chromium_browser()
        if not browser:
            return {"ok": False, "error": "Chromium browser (Edge/Chrome) not detected"}

        sw, sh = get_primary_screen_size()
        win_w = 430
        win_h = min(760, max(540, sh - 120))
        pos_x = max(20, sw - win_w - 28)
        pos_y = max(36, (sh - win_h) // 2)

        profile = get_profile_dir("companion_profile")
        url = f"{base_url.rstrip('/')}/companion"
        self._companion_proc = subprocess.Popen(
            [
                browser,
                f"--app={url}",
                f"--window-size={win_w},{win_h}",
                f"--window-position={pos_x},{pos_y}",
                f"--user-data-dir={profile}",
                "--new-window",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return {"ok": True, "already_open": False}

    def close_companion_window(self) -> Dict:
        hwnd = find_window_by_titles(COMPANION_WINDOW_TITLES)
        if hwnd and IS_WINDOWS:
            user32.PostMessageW(hwnd, WM_CLOSE, 0, 0)
            return {"ok": True, "closed": True}
        return {"ok": True, "closed": False}

    def set_companion_topmost(self, topmost: bool) -> Dict:
        self.companion_topmost = bool(topmost)
        applied = self.refresh_companion_window()
        return {"ok": True, "topmost": self.companion_topmost, "applied": applied}

    def set_companion_opacity(self, opacity: float) -> Dict:
        self.companion_opacity = max(0.45, min(1.0, float(opacity)))
        applied = self.refresh_companion_window()
        return {"ok": True, "opacity": self.companion_opacity, "applied": applied}

    def refresh_companion_window(self) -> bool:
        if not IS_WINDOWS:
            return False
        hwnd = find_window_by_titles(COMPANION_WINDOW_TITLES)
        if not hwnd:
            return False

        z_target = HWND_TOPMOST if self.companion_topmost else HWND_NOTOPMOST
        user32.SetWindowPos(
            hwnd,
            z_target,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )

        ex_style = _get_window_long(hwnd, GWL_EXSTYLE)
        if not (ex_style & WS_EX_LAYERED):
            _set_window_long(hwnd, GWL_EXSTYLE, ex_style | WS_EX_LAYERED)
        alpha = max(115, min(255, int(round(self.companion_opacity * 255))))
        user32.SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA)
        return True

    def get_state(self) -> Dict:
        return {
            "borderless": self.borderless_enabled,
            "companion_open": self.is_companion_open(),
            "companion_topmost": self.companion_topmost,
            "companion_opacity": self.companion_opacity,
            "is_windows": IS_WINDOWS,
        }


class SystemAudioMeter:
    """Zero-dependency Windows WASAPI default playback peak meter via COM ctypes."""

    def __init__(self):
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._lock = threading.Lock()
        self._peak: float = 0.0
        self._left: float = 0.0
        self._right: float = 0.0

    def start(self):
        if not IS_WINDOWS or self._thread is not None:
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._poll_loop, daemon=True)
        self._thread.start()

    def stop(self):
        self._stop_event.set()
        if self._thread is not None:
            self._thread.join(timeout=1.0)
            self._thread = None

    def get_levels(self) -> Tuple[float, float, float]:
        with self._lock:
            return (self._peak, self._left, self._right)

    def _poll_loop(self):
        ole32 = ctypes.windll.ole32
        COINIT_MULTITHREADED = 0x0
        CLSCTX_ALL = 23

        class GUID(ctypes.Structure):
            _fields_ = [
                ("Data1", wintypes.DWORD),
                ("Data2", wintypes.WORD),
                ("Data3", wintypes.WORD),
                ("Data4", ctypes.c_ubyte * 8),
            ]

            @classmethod
            def from_str(cls, s: str):
                return cls.from_buffer_copy(uuid.UUID(s).bytes_le)

        CLSID_MMDeviceEnumerator = GUID.from_str("BCDE0395-E52F-467C-8E3D-C4579291692E")
        IID_IMMDeviceEnumerator = GUID.from_str("A95664D2-9614-4F35-A746-DE8DB63617E6")
        IID_IAudioMeterInformation = GUID.from_str("C02216F6-8C67-4B5B-9D00-D008E73E0064")

        def vtbl_fn(ptr, idx, restype, *argtypes):
            vtbl = ctypes.cast(ptr, ctypes.POINTER(ctypes.POINTER(ctypes.c_void_p))).contents
            return ctypes.WINFUNCTYPE(restype, ctypes.c_void_p, *argtypes)(vtbl[idx])

        def release_com(ptr):
            if ptr and ptr.value:
                try:
                    vtbl_fn(ptr, 2, ctypes.c_ulong)(ptr)
                except Exception:
                    pass
                ptr.value = None

        ole32.CoInitializeEx(None, COINIT_MULTITHREADED)
        enum_ptr = ctypes.c_void_p()
        dev_ptr = ctypes.c_void_p()
        meter_ptr = ctypes.c_void_p()
        ch_count = 0
        last_refresh = 0.0

        def acquire_meter() -> bool:
            nonlocal enum_ptr, dev_ptr, meter_ptr, ch_count, last_refresh
            release_com(meter_ptr)
            release_com(dev_ptr)
            if not enum_ptr.value:
                hr = ole32.CoCreateInstance(
                    ctypes.byref(CLSID_MMDeviceEnumerator),
                    None,
                    CLSCTX_ALL,
                    ctypes.byref(IID_IMMDeviceEnumerator),
                    ctypes.byref(enum_ptr),
                )
                if hr != 0 or not enum_ptr.value:
                    return False

            get_default = vtbl_fn(
                enum_ptr, 4, ctypes.c_long, ctypes.c_int, ctypes.c_int, ctypes.POINTER(ctypes.c_void_p)
            )
            hr = get_default(enum_ptr, 0, 0, ctypes.byref(dev_ptr))
            if hr != 0 or not dev_ptr.value:
                return False

            activate = vtbl_fn(
                dev_ptr,
                3,
                ctypes.c_long,
                ctypes.POINTER(GUID),
                wintypes.DWORD,
                ctypes.c_void_p,
                ctypes.POINTER(ctypes.c_void_p),
            )
            hr = activate(
                dev_ptr,
                ctypes.byref(IID_IAudioMeterInformation),
                CLSCTX_ALL,
                None,
                ctypes.byref(meter_ptr),
            )
            if hr != 0 or not meter_ptr.value:
                return False

            cnt = wintypes.UINT(0)
            try:
                get_cnt = vtbl_fn(meter_ptr, 4, ctypes.c_long, ctypes.POINTER(wintypes.UINT))
                if get_cnt(meter_ptr, ctypes.byref(cnt)) == 0:
                    ch_count = min(8, int(cnt.value))
            except Exception:
                ch_count = 0

            last_refresh = time.monotonic()
            return True

        try:
            peak_val = ctypes.c_float(0.0)
            while not self._stop_event.is_set():
                now = time.monotonic()
                if not meter_ptr.value or (now - last_refresh) > 6.0:
                    if not acquire_meter():
                        with self._lock:
                            self._peak = self._left = self._right = 0.0
                        self._stop_event.wait(1.0)
                        continue

                try:
                    get_peak = vtbl_fn(
                        meter_ptr, 3, ctypes.c_long, ctypes.POINTER(ctypes.c_float)
                    )
                    hr = get_peak(meter_ptr, ctypes.byref(peak_val))
                    if hr != 0:
                        release_com(meter_ptr)
                        continue
                    p = max(0.0, min(1.0, float(peak_val.value)))
                    left = p
                    right = p
                    if ch_count >= 2:
                        arr = (ctypes.c_float * ch_count)()
                        get_ch = vtbl_fn(
                            meter_ptr,
                            5,
                            ctypes.c_long,
                            wintypes.UINT,
                            ctypes.POINTER(ctypes.c_float),
                        )
                        if get_ch(meter_ptr, ch_count, arr) == 0:
                            left = max(0.0, min(1.0, float(arr[0])))
                            right = max(0.0, min(1.0, float(arr[1])))
                    with self._lock:
                        self._peak = p
                        self._left = left
                        self._right = right
                except Exception:
                    release_com(meter_ptr)

                self._stop_event.wait(0.032)
        finally:
            release_com(meter_ptr)
            release_com(dev_ptr)
            release_com(enum_ptr)
            try:
                ole32.CoUninitialize()
            except Exception:
                pass
