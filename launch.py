import os
import subprocess
import sys
import tempfile
import time
import urllib.request
import webbrowser
from pathlib import Path
from typing import Optional

from win_utils import find_chromium_browser, get_profile_dir

BASE_DIR = Path(__file__).resolve().parent


def wait_for_port_and_server(
    port_file: Path, server_proc: subprocess.Popen, timeout_sec: float = 12.0
) -> Optional[int]:
    deadline = time.time() + timeout_sec
    port: Optional[int] = None

    while time.time() < deadline:
        if server_proc.poll() is not None:
            return None

        if port is None and port_file.exists():
            try:
                text = port_file.read_text(encoding="utf-8").strip()
                if text.isdigit():
                    port = int(text)
            except Exception:
                pass

        if port is not None:
            try:
                with urllib.request.urlopen(
                    f"http://127.0.0.1:{port}/api/config", timeout=1.0
                ) as resp:
                    if resp.status == 200:
                        return port
            except Exception:
                pass

        time.sleep(0.12)
    return None


def main():
    print("=======================================================")
    print("   ✦ 星月塔罗 · Starlight Tarot 启动中 / Starting ✦")
    print("=======================================================")

    fd, port_file_str = tempfile.mkstemp(prefix="starlight_tarot_port_", suffix=".txt")
    os.close(fd)
    port_file = Path(port_file_str)
    try:
        port_file.unlink(missing_ok=True)
    except Exception:
        pass

    server_proc = subprocess.Popen(
        [sys.executable, str(BASE_DIR / "server.py"), "--port-file", str(port_file)],
        cwd=str(BASE_DIR),
    )

    try:
        port = wait_for_port_and_server(port_file, server_proc)
        if port is None:
            print("Local server failed to start or timed out. Check logs above.")
            server_proc.terminate()
            return

        url = f"http://127.0.0.1:{port}"
        print(f"Local URL / 本地地址:        {url}")
        print(f"Companion / 独立释义浮窗:    {url}/companion")
        print("Shortcuts / 快捷键:          Ctrl+Alt Settings | Ctrl+R Shuffle | Ctrl+S Major Arcana")
        print("Close this console window to stop the server / 关闭本窗口即可退出服务。")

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
                ]
            )
            time.sleep(0.9)
            try:
                req = urllib.request.Request(
                    f"{url}/api/window/companion",
                    data=b'{"action":"open"}',
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                urllib.request.urlopen(req, timeout=2.0).read()
            except Exception:
                pass
        else:
            webbrowser.open(url)

        server_proc.wait()
    except KeyboardInterrupt:
        pass
    finally:
        try:
            port_file.unlink(missing_ok=True)
        except Exception:
            pass
        if server_proc.poll() is None:
            server_proc.terminate()
            try:
                server_proc.wait(timeout=3)
            except Exception:
                server_proc.kill()


if __name__ == "__main__":
    main()
