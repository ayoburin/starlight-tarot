import asyncio
import hashlib
import json
import logging
import socket
import ssl
import sys
import time
import urllib.parse
from collections import deque
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

import aiohttp
from aiohttp import web

from win_utils import SystemAudioMeter, WindowManager

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("starlight-tarot")

if getattr(sys, "frozen", False):
    RESOURCE_DIR = Path(getattr(sys, "_MEIPASS", Path(sys.executable).resolve().parent))
    APP_DIR = Path(sys.executable).resolve().parent
else:
    RESOURCE_DIR = Path(__file__).resolve().parent
    APP_DIR = RESOURCE_DIR

WEB_DIR = RESOURCE_DIR / "web"
ASSETS_DIR = RESOURCE_DIR / "assets"
CONFIG_PATH = APP_DIR / "config.json"

DEFAULT_CONFIG: Dict[str, Any] = {
    "port": 0,
    "language": "zh",
    "monitor_url": "",
    "monitor_interval": 10,
}

SUPPORTED_MONITOR_SCHEMES = {"http", "https", "ws", "wss"}
MAX_MONITOR_BYTES = 1024 * 1024


@web.middleware
async def local_request_guard(request: web.Request, handler):
    """Reject cross-origin browser requests and DNS-rebinding hostnames.

    Native local clients without Origin remain supported; this is not authentication.
    """
    try:
        host = urllib.parse.urlsplit("//" + request.host)
        allowed = (host.hostname in {"127.0.0.1", "localhost"}
                   and not host.username and not host.password
                   and not host.path and not host.query and not host.fragment
                   and (host.port is None or 1 <= host.port <= 65535))
    except ValueError:
        allowed = False
    if not allowed:
        raise web.HTTPForbidden(text="Local Host required")
    origin = request.headers.get("Origin")
    if origin is not None and origin != f"{request.scheme}://{request.host}":
        raise web.HTTPForbidden(text="Cross-origin access denied")
    if request.path.startswith("/api/") or request.path == "/ws":
        if request.headers.get("Sec-Fetch-Site") == "cross-site":
            raise web.HTTPForbidden(text="Cross-site access denied")
    return await handler(request)


async def read_monitor_text(response: aiohttp.ClientResponse) -> str:
    body = bytearray()
    async for chunk in response.content.iter_chunked(65536):
        body.extend(chunk)
        if len(body) > MAX_MONITOR_BYTES:
            raise ValueError("Monitor response exceeds 1 MiB")
    try:
        return body.decode(response.charset or "utf-8", errors="replace")
    except LookupError:
        return body.decode("utf-8", errors="replace")


def create_ssl_context() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    try:
        import certifi

        ctx.load_verify_locations(cafile=certifi.where())
    except Exception:
        pass
    return ctx


def load_config() -> Dict[str, Any]:
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_PATH.exists():
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                saved = json.load(f)
            if isinstance(saved, dict):
                for key in DEFAULT_CONFIG:
                    if key in saved:
                        cfg[key] = saved[key]
        except Exception as exc:
            logger.warning("Failed to load config.json: %s", exc)
    return cfg


def save_config(cfg: Dict[str, Any]) -> None:
    clean = {key: cfg.get(key, default) for key, default in DEFAULT_CONFIG.items()}
    try:
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(clean, f, ensure_ascii=False, indent=2)
    except Exception as exc:
        logger.warning("Failed to save config.json: %s", exc)


def validate_monitor_url(url: str) -> tuple[str, str]:
    cleaned = (url or "").strip()
    if not cleaned:
        raise ValueError("URL cannot be empty")
    parsed = urllib.parse.urlparse(cleaned)
    scheme = (parsed.scheme or "").lower()
    if scheme not in SUPPORTED_MONITOR_SCHEMES or not parsed.netloc:
        raise ValueError("URL must start with http://, https://, ws://, or wss://")
    proto = "ws" if scheme in ("ws", "wss") else "http"
    return cleaned, proto


def summarize_payload(raw_text: str) -> str:
    text = (raw_text or "").strip()
    if not text:
        return "(empty)"
    try:
        data = json.loads(text)
        if isinstance(data, dict):
            for key in ("summary", "message", "text", "content", "title", "status", "event"):
                val = data.get(key)
                if isinstance(val, (str, int, float)) and str(val).strip():
                    author = data.get("user") or data.get("author") or data.get("sender") or ""
                    prefix = f"{author}: " if isinstance(author, str) and author.strip() else ""
                    return f"{prefix}{str(val).strip()}"[:240]
            compact = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            return compact[:240]
        if isinstance(data, list):
            if data:
                first = data[0]
                if isinstance(first, dict):
                    return f"[{len(data)} items] " + summarize_payload(json.dumps(first, ensure_ascii=False))
            return f"[{len(data)} items]"
        return str(data)[:240]
    except Exception:
        return " ".join(text.split())[:240]


class CustomSourceMonitor:
    """Optional, user-controlled generic HTTP(S)/WS(S) source monitor.

    Stays completely idle unless the user explicitly provides a URL and triggers monitoring.
    """

    def __init__(self, on_event_callback, on_status_callback):
        self.on_event_callback = on_event_callback
        self.on_status_callback = on_status_callback

        self.url: str = ""
        self.protocol: str = ""
        self.interval: float = 10.0

        self._task: Optional[asyncio.Task] = None
        self._stop_event = asyncio.Event()
        self._ws: Optional[aiohttp.ClientWebSocketResponse] = None
        self._last_http_digest: str = ""
        self.history: deque = deque(maxlen=30)

        self.status: Dict[str, Any] = {
            "state": "idle",  # idle | connecting | connected | error
            "url": "",
            "protocol": "",
            "detail": "",
            "count": 0,
        }

    async def _emit_status(self, **updates):
        self.status.update(updates)
        await self.on_status_callback(dict(self.status))

    async def _record_event(self, raw_text: str, protocol: str) -> Dict[str, Any]:
        ev = {
            "id": f"evt_{int(time.time() * 1000)}",
            "time": time.strftime("%H:%M:%S"),
            "protocol": protocol,
            "summary": summarize_payload(raw_text),
        }
        self.history.appendleft(ev)
        self.status["count"] = int(self.status.get("count", 0)) + 1
        await self.on_event_callback(ev)
        return ev

    async def start(self, url: str, interval: float = 10.0) -> Dict[str, Any]:
        cleaned, proto = validate_monitor_url(url)
        await self.stop(reset_status=False)

        self.url = cleaned
        self.protocol = proto
        self.interval = max(2.0, min(60.0, float(interval)))
        self._last_http_digest = ""
        self._stop_event = asyncio.Event()

        await self._emit_status(
            state="connecting",
            url=self.url,
            protocol=self.protocol,
            detail="",
        )
        self._task = asyncio.create_task(self._run_loop())
        return dict(self.status)

    async def stop(self, reset_status: bool = True) -> Dict[str, Any]:
        self._stop_event.set()
        if self._ws is not None and not self._ws.closed:
            try:
                await self._ws.close()
            except Exception:
                pass
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        self._ws = None
        if reset_status:
            await self._emit_status(
                state="idle",
                url="",
                protocol="",
                detail="",
            )
        return dict(self.status)

    async def fetch_once(self, url: str) -> Dict[str, Any]:
        cleaned, proto = validate_monitor_url(url)
        if proto != "http":
            raise ValueError("Fetch Once is only available for HTTP/HTTPS URLs")
        connector = aiohttp.TCPConnector(ssl=create_ssl_context())
        timeout = aiohttp.ClientTimeout(total=12)
        async with aiohttp.ClientSession(connector=connector, timeout=timeout, trust_env=True) as session:
            async with session.get(cleaned) as resp:
                body = await read_monitor_text(resp)
                if resp.status >= 400:
                    raise RuntimeError(f"HTTP {resp.status}")
                ev = await self._record_event(body, "http")
                return ev

    async def _run_loop(self):
        if self.protocol == "ws":
            await self._run_ws_loop()
        else:
            await self._run_http_loop()

    async def _run_ws_loop(self):
        backoff = 2
        while not self._stop_event.is_set():
            try:
                await self._emit_status(
                    state="connecting",
                    url=self.url,
                    protocol="ws",
                    detail="",
                )
                connector = aiohttp.TCPConnector(ssl=create_ssl_context())
                timeout = aiohttp.ClientTimeout(total=None, sock_connect=15)
                async with aiohttp.ClientSession(connector=connector, timeout=timeout, trust_env=True) as session:
                    async with session.ws_connect(self.url, heartbeat=25, max_msg_size=MAX_MONITOR_BYTES) as ws:
                        self._ws = ws
                        backoff = 2
                        await self._emit_status(
                            state="connected",
                            url=self.url,
                            protocol="ws",
                            detail="WebSocket connected",
                        )
                        async for msg in ws:
                            if self._stop_event.is_set():
                                break
                            if msg.type == aiohttp.WSMsgType.TEXT:
                                await self._record_event(msg.data, "ws")
                            elif msg.type == aiohttp.WSMsgType.BINARY:
                                await self._record_event(f"<binary {len(msg.data)} bytes>", "ws")
                            elif msg.type in (
                                aiohttp.WSMsgType.CLOSE,
                                aiohttp.WSMsgType.CLOSED,
                                aiohttp.WSMsgType.ERROR,
                            ):
                                break
                        self._ws = None
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning("Custom WS monitor error: %s", exc)
                await self._emit_status(
                    state="error",
                    url=self.url,
                    protocol="ws",
                    detail=f"{exc} (retry in {backoff}s)",
                )
            if self._stop_event.is_set():
                break
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=backoff)
            except asyncio.TimeoutError:
                backoff = min(backoff * 2, 30)

    async def _run_http_loop(self):
        connector = aiohttp.TCPConnector(ssl=create_ssl_context())
        timeout = aiohttp.ClientTimeout(total=12)
        async with aiohttp.ClientSession(connector=connector, timeout=timeout, trust_env=True) as session:
            while not self._stop_event.is_set():
                try:
                    async with session.get(self.url) as resp:
                        body = await read_monitor_text(resp)
                        if resp.status >= 400:
                            raise RuntimeError(f"HTTP {resp.status}")
                        digest = hashlib.sha256(body.encode("utf-8", errors="replace")).hexdigest()
                        await self._emit_status(
                            state="connected",
                            url=self.url,
                            protocol="http",
                            detail=f"HTTP {resp.status} · {int(self.interval)}s",
                        )
                        if digest != self._last_http_digest:
                            self._last_http_digest = digest
                            await self._record_event(body, "http")
                except asyncio.CancelledError:
                    break
                except Exception as exc:
                    logger.warning("Custom HTTP monitor error: %s", exc)
                    await self._emit_status(
                        state="error",
                        url=self.url,
                        protocol="http",
                        detail=str(exc),
                    )
                try:
                    await asyncio.wait_for(self._stop_event.wait(), timeout=self.interval)
                except asyncio.TimeoutError:
                    continue


class TarotAppServer:
    def __init__(self, base_url: str = ""):
        self.config = load_config()
        self.base_url = base_url
        self.language_explicit: bool = CONFIG_PATH.exists()
        self.language: str = "en" if self.config.get("language") == "en" else "zh"
        self.clients: Set[web.WebSocketResponse] = set()
        self.latest_cards_state: List[Dict[str, Any]] = []
        self.window_mgr = WindowManager()
        self.audio_meter = SystemAudioMeter()
        self._topmost_task: Optional[asyncio.Task] = None
        self._audio_task: Optional[asyncio.Task] = None

        self.monitor = CustomSourceMonitor(
            on_event_callback=self.broadcast_monitor_event,
            on_status_callback=self.broadcast_monitor_status,
        )

    async def broadcast(self, event: Dict[str, Any], exclude: Optional[web.WebSocketResponse] = None):
        if not self.clients:
            return
        payload = json.dumps(event, ensure_ascii=False)
        dead = []
        for ws in list(self.clients):
            if exclude is not None and ws is exclude:
                continue
            try:
                await ws.send_str(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)

    async def broadcast_monitor_event(self, ev: Dict[str, Any]):
        await self.broadcast({"type": "monitor_event", "data": ev})

    async def broadcast_monitor_status(self, status_data: Dict[str, Any]):
        await self.broadcast({"type": "monitor_status", "data": status_data})

    async def broadcast_window_state(self):
        await self.broadcast({"type": "window_state", "data": self.window_mgr.get_state()})

    async def handle_index(self, _request: web.Request) -> web.StreamResponse:
        return web.FileResponse(WEB_DIR / "index.html")

    async def handle_companion(self, _request: web.Request) -> web.StreamResponse:
        return web.FileResponse(WEB_DIR / "companion.html")

    async def handle_favicon(self, _request: web.Request) -> web.StreamResponse:
        icon_png = ASSETS_DIR / "icon.png"
        if icon_png.exists():
            return web.FileResponse(icon_png)
        return web.FileResponse(ASSETS_DIR / "app.ico")

    async def _delayed_pin_companion(self):
        for delay in (0.15, 0.5, 1.2):
            await asyncio.sleep(delay)
            if self.window_mgr.refresh_companion_window():
                await self.broadcast_window_state()
                break

    async def _keep_companion_topmost_loop(self):
        while True:
            await asyncio.sleep(2.0)
            try:
                if self.window_mgr.companion_topmost and self.window_mgr.is_companion_open():
                    self.window_mgr.refresh_companion_window()
            except Exception:
                pass

    async def _audio_broadcast_loop(self):
        sent_zero = True
        while True:
            await asyncio.sleep(0.033)
            if not self.clients:
                continue
            p, l, r = self.audio_meter.get_levels()
            if p > 0.002:
                sent_zero = False
                await self.broadcast(
                    {
                        "type": "audio",
                        "p": round(p, 4),
                        "l": round(l, 4),
                        "r": round(r, 4),
                    }
                )
            elif not sent_zero:
                sent_zero = True
                await self.broadcast({"type": "audio", "p": 0.0, "l": 0.0, "r": 0.0})

    async def handle_ws(self, request: web.Request) -> web.WebSocketResponse:
        ws = web.WebSocketResponse(heartbeat=25, max_msg_size=MAX_MONITOR_BYTES)
        await ws.prepare(request)
        self.clients.add(ws)
        for init_evt in (
            {"type": "cards_update", "data": self.latest_cards_state},
            {"type": "window_state", "data": self.window_mgr.get_state()},
            {"type": "monitor_status", "data": self.monitor.status},
            {"type": "language_init", "lang": self.language, "explicit": self.language_explicit},
        ):
            await ws.send_str(json.dumps(init_evt, ensure_ascii=False))
        try:
            async for msg in ws:
                if msg.type == aiohttp.WSMsgType.TEXT:
                    try:
                        data = json.loads(msg.data)
                        msg_type = data.get("type")
                        if msg_type == "ping":
                            await ws.send_str('{"type":"pong"}')
                        elif msg_type == "cards_update":
                            cards = data.get("cards")
                            if isinstance(cards, list) and len(cards) <= 78:
                                self.latest_cards_state = cards
                                await self.broadcast(
                                    {"type": "cards_update", "data": cards}, exclude=ws
                                )
                        elif msg_type == "language_change":
                            lang = data.get("lang")
                            if lang in ("zh", "en"):
                                self.language = lang
                                self.language_explicit = True
                                self.config["language"] = lang
                                save_config(self.config)
                                await self.broadcast(
                                    {"type": "language_change", "lang": lang}, exclude=ws
                                )
                        elif msg_type == "companion_ready":
                            asyncio.create_task(self._delayed_pin_companion())
                    except Exception:
                        pass
        finally:
            self.clients.discard(ws)
        return ws

    async def handle_window_state(self, _request: web.Request) -> web.Response:
        return web.json_response(self.window_mgr.get_state())

    async def handle_window_borderless(self, request: web.Request) -> web.Response:
        body = await request.json()
        enabled = bool(body.get("enabled", False))
        res = self.window_mgr.set_main_borderless(enabled)
        asyncio.create_task(self._delayed_pin_companion())
        await self.broadcast_window_state()
        return web.json_response(res)

    async def handle_window_companion(self, request: web.Request) -> web.Response:
        body = await request.json()
        action = str(body.get("action") or "open").lower()
        base_url = self.base_url or f"{request.scheme}://{request.host}"
        if action == "toggle":
            action = "close" if self.window_mgr.is_companion_open() else "open"
        if action == "close":
            res = self.window_mgr.close_companion_window()
        else:
            res = self.window_mgr.open_companion_window(base_url)
            if res.get("ok"):
                asyncio.create_task(self._delayed_pin_companion())
        await self.broadcast_window_state()
        return web.json_response({**res, "state": self.window_mgr.get_state()})

    async def handle_window_companion_topmost(self, request: web.Request) -> web.Response:
        body = await request.json()
        topmost = bool(body.get("topmost", True))
        res = self.window_mgr.set_companion_topmost(topmost)
        await self.broadcast_window_state()
        return web.json_response(res)

    async def handle_window_companion_opacity(self, request: web.Request) -> web.Response:
        body = await request.json()
        try:
            opacity = float(body.get("opacity", 0.96))
        except (TypeError, ValueError):
            opacity = 0.96
        res = self.window_mgr.set_companion_opacity(opacity)
        await self.broadcast_window_state()
        return web.json_response(res)

    async def handle_get_config(self, _request: web.Request) -> web.Response:
        return web.json_response(
            {
                "language": self.language,
                "monitor_url": self.config.get("monitor_url", ""),
                "monitor_interval": self.config.get("monitor_interval", 10),
                "monitor_status": self.monitor.status,
                "monitor_history": list(self.monitor.history),
            }
        )

    async def handle_post_config(self, request: web.Request) -> web.Response:
        body = await request.json()
        if body.get("language") in ("zh", "en"):
            self.language = body["language"]
            self.language_explicit = True
            self.config["language"] = self.language
            await self.broadcast({"type": "language_change", "lang": self.language})
        if "monitor_url" in body and isinstance(body["monitor_url"], str):
            self.config["monitor_url"] = body["monitor_url"].strip()
        if "monitor_interval" in body:
            try:
                self.config["monitor_interval"] = max(2, min(60, int(body["monitor_interval"])))
            except (TypeError, ValueError):
                pass
        save_config(self.config)
        return web.json_response({"ok": True, "language": self.language})

    async def handle_monitor_start(self, request: web.Request) -> web.Response:
        body = await request.json()
        url = str(body.get("url") or "").strip()
        try:
            interval = float(body.get("interval", self.config.get("monitor_interval", 10)))
        except (TypeError, ValueError):
            interval = 10.0

        try:
            status = await self.monitor.start(url=url, interval=interval)
        except Exception as exc:
            return web.json_response({"ok": False, "error": str(exc)}, status=400)

        self.config["monitor_url"] = self.monitor.url
        self.config["monitor_interval"] = int(round(self.monitor.interval))
        save_config(self.config)
        return web.json_response({"ok": True, "status": status})

    async def handle_monitor_stop(self, request: web.Request) -> web.Response:
        clear_url = False
        try:
            body = await request.json()
            clear_url = bool(body.get("clear_url", False))
        except Exception:
            pass
        status = await self.monitor.stop(reset_status=True)
        if clear_url:
            self.config["monitor_url"] = ""
            save_config(self.config)
        return web.json_response({"ok": True, "status": status})

    async def handle_monitor_fetch(self, request: web.Request) -> web.Response:
        body = await request.json()
        url = str(body.get("url") or "").strip()
        try:
            ev = await self.monitor.fetch_once(url)
            return web.json_response({"ok": True, "event": ev, "status": self.monitor.status})
        except Exception as exc:
            return web.json_response({"ok": False, "error": str(exc)}, status=400)

    async def on_startup(self, _app: web.Application):
        self.audio_meter.start()
        self._topmost_task = asyncio.create_task(self._keep_companion_topmost_loop())
        self._audio_task = asyncio.create_task(self._audio_broadcast_loop())

    async def on_cleanup(self, _app: web.Application):
        for task in (self._topmost_task, self._audio_task):
            if task is not None:
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass
        self.audio_meter.stop()
        await self.monitor.stop(reset_status=False)
        for ws in list(self.clients):
            await ws.close()

    def build_app(self) -> web.Application:
        app = web.Application(middlewares=[local_request_guard], client_max_size=MAX_MONITOR_BYTES)
        app.on_startup.append(self.on_startup)
        app.on_cleanup.append(self.on_cleanup)

        app.router.add_get("/", self.handle_index)
        app.router.add_get("/companion", self.handle_companion)
        app.router.add_get("/favicon.ico", self.handle_favicon)
        app.router.add_get("/ws", self.handle_ws)
        app.router.add_get("/api/config", self.handle_get_config)
        app.router.add_post("/api/config", self.handle_post_config)
        app.router.add_post("/api/monitor/start", self.handle_monitor_start)
        app.router.add_post("/api/monitor/stop", self.handle_monitor_stop)
        app.router.add_post("/api/monitor/fetch", self.handle_monitor_fetch)
        app.router.add_get("/api/window/state", self.handle_window_state)
        app.router.add_post("/api/window/borderless", self.handle_window_borderless)
        app.router.add_post("/api/window/companion", self.handle_window_companion)
        app.router.add_post("/api/window/companion_topmost", self.handle_window_companion_topmost)
        app.router.add_post("/api/window/companion_opacity", self.handle_window_companion_opacity)
        app.router.add_static("/web/", path=str(WEB_DIR), name="web")
        app.router.add_static("/assets/", path=str(ASSETS_DIR), name="assets")
        return app


def bind_available_socket(host: str = "127.0.0.1", preferred_port: int = 0) -> tuple[socket.socket, int]:
    """Bind a TCP socket to preferred_port if free, otherwise let OS pick an unused port."""
    candidates = [preferred_port] if preferred_port and preferred_port > 0 else []
    candidates.append(0)

    last_err: Optional[OSError] = None
    for candidate in candidates:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            sock.bind((host, candidate))
            actual_port = sock.getsockname()[1]
            if candidate == 0 and preferred_port and preferred_port > 0:
                logger.info(
                    "Port %d is in use; selected free port %d",
                    preferred_port,
                    actual_port,
                )
            return sock, actual_port
        except OSError as exc:
            last_err = exc
            sock.close()
    raise RuntimeError(f"Failed to bind any available port: {last_err}")


def main():
    port = DEFAULT_CONFIG["port"]
    cfg = load_config()
    if isinstance(cfg.get("port"), int):
        port = cfg["port"]

    port_file: Optional[str] = None
    args = sys.argv[1:]
    for i, arg in enumerate(args):
        if arg == "--port" and i + 1 < len(args):
            try:
                port = int(args[i + 1])
            except ValueError:
                pass
        elif arg == "--port-file" and i + 1 < len(args):
            port_file = args[i + 1]

    sock, actual_port = bind_available_socket("127.0.0.1", port)
    if port_file:
        try:
            Path(port_file).write_text(str(actual_port), encoding="utf-8")
        except Exception as exc:
            logger.warning("Failed to write port file: %s", exc)

    server = TarotAppServer(base_url=f"http://127.0.0.1:{actual_port}")
    app = server.build_app()
    logger.info("Starting Starlight Tarot Server on http://127.0.0.1:%d", actual_port)
    web.run_app(app, sock=sock, print=None)


if __name__ == "__main__":
    main()
