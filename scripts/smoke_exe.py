"""Verify a built executable can serve both pages; does not launch GUI."""
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

exe=Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as tmp:
    portfile=Path(tmp)/'port.txt'
    proc=subprocess.Popen([str(exe),'--port','0','--port-file',str(portfile),'--no-browser'],cwd=tmp)
    try:
        deadline=time.monotonic()+90
        while time.monotonic()<deadline:
            if proc.poll() is not None: raise RuntimeError('Executable exited prematurely')
            try:
                port=int(portfile.read_text())
                for path in ('/','/companion','/api/config','/assets/cards/00-TheFool.webp'):
                    with urllib.request.urlopen(f'http://127.0.0.1:{port}{path}',timeout=2) as response:
                        assert response.status==200 and response.read()
                print('Executable smoke test passed'); break
            except (OSError,ValueError): time.sleep(.5)
        else: raise RuntimeError('Executable failed to serve pages within timeout')
    finally:
        proc.terminate()
        try: proc.wait(timeout=10)
        except subprocess.TimeoutExpired: proc.kill(); proc.wait()
