import asyncio
import subprocess
import sys
import webbrowser
from pathlib import Path
from typing import Optional

from aiohttp import web

from server import (
    DEFAULT_CONFIG,
    TarotAppServer,
    bind_available_socket,
    load_config,
)
from win_utils import find_chromium_browser, get_profile_dir


def configure_console_utf8():
    for stream in (sys.stdout, sys.stderr):
        if stream is not None and hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def open_app_window(url: str) -> None:
    browser = find_chromium_browser()
    if browser:
        profile_dir = get_profile_dir("app_profile")
        subprocess.Popen(
            [
                browser,
                f"--app={url}",
                "--window-size=1440,900",
                f"--user-data-dir={profile_dir}",
                "--autoplay-policy=no-user-gesture-required",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    else:
        webbrowser.open(url)


async def run_app(port: int, port_file: Optional[str], launch_browser: bool) -> None:
    sock, actual_port = bind_available_socket("127.0.0.1", port)
    url = f"http://127.0.0.1:{actual_port}"

    if port_file:
        try:
            Path(port_file).write_text(str(actual_port), encoding="utf-8")
        except Exception:
            pass

    tarot_server = TarotAppServer(base_url=url)
    app = tarot_server.build_app()
    runner = web.AppRunner(app)
    await runner.setup()

    site = web.SockSite(runner, sock=sock)
    await site.start()

    print("=======================================================", flush=True)
    print("   ✦ 星月塔罗 · Starlight Tarot 已启动 / Started ✦", flush=True)
    print("=======================================================", flush=True)
    print(f"Local URL / 本地地址:        {url}", flush=True)
    print(f"Companion / 独立释义浮窗:    {url}/companion", flush=True)
    print("Shortcuts / 快捷键:          Ctrl+Alt Settings | Ctrl+R Shuffle | Ctrl+S Major Arcana | Ctrl+T+Click Note", flush=True)
    print("Tip / 提示:                  Close this window to stop the local server / 关闭本窗口即可退出服务", flush=True)
    print("-------------------------------------------------------", flush=True)

    if launch_browser:
        open_app_window(url)
        await asyncio.sleep(0.9)
        tarot_server.window_mgr.open_companion_window(url)
        asyncio.create_task(tarot_server._delayed_pin_companion())

    try:
        while True:
            await asyncio.sleep(3600)
    except (asyncio.CancelledError, KeyboardInterrupt):
        pass
    finally:
        tarot_server.window_mgr.close_companion_window()
        await runner.cleanup()


def main():
    configure_console_utf8()

    cfg = load_config()
    port = cfg.get("port", DEFAULT_CONFIG["port"])
    if not isinstance(port, int):
        port = 0

    port_file: Optional[str] = None
    launch_browser = True

    args = sys.argv[1:]
    for i, arg in enumerate(args):
        if arg == "--port" and i + 1 < len(args):
            try:
                port = int(args[i + 1])
            except ValueError:
                pass
        elif arg == "--port-file" and i + 1 < len(args):
            port_file = args[i + 1]
        elif arg == "--no-browser":
            launch_browser = False

    try:
        asyncio.run(run_app(port=port, port_file=port_file, launch_browser=launch_browser))
    except KeyboardInterrupt:
        pass
    except Exception as exc:
        print(f"\n[Error] Failed to start / 启动失败: {exc}", flush=True)
        if launch_browser:
            input("Press Enter to exit / 按回车键退出...")
        sys.exit(1)


if __name__ == "__main__":
    main()
