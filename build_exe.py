"""Build a standalone Windows executable for Starlight Tarot using PyInstaller."""

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main():
    sep = ";" if os.name == "nt" else ":"
    icon_path = ROOT / "assets" / "app.ico"

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--name",
        "StarlightTarot",
        "--add-data",
        f"{ROOT / 'web'}{sep}web",
        "--add-data",
        f"{ROOT / 'assets'}{sep}assets",
        "--hidden-import",
        "aiohttp",
        "--hidden-import",
        "win_utils",
        "--hidden-import",
        "server",
    ]
    if icon_path.exists():
        cmd.extend(["--icon", str(icon_path)])

    try:
        import certifi  # noqa: F401

        cmd.extend(["--hidden-import", "certifi", "--collect-data", "certifi"])
    except ImportError:
        pass

    cmd.append(str(ROOT / "app_exe.py"))

    print("Running:", " ".join(cmd))
    subprocess.run(cmd, cwd=str(ROOT), check=True)
    exe_name = "StarlightTarot.exe" if os.name == "nt" else "StarlightTarot"
    out = ROOT / "dist" / exe_name
    print(f"\nBuild complete: {out}")


if __name__ == "__main__":
    main()
