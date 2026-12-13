# Candidate verification

Executed locally on Linux, Python 3.13, aiohttp 3.13.3, Node 22:

- Python unittest: 8 tests passed (config, URL validation, payload summary, port fallback, pages/assets/default idle monitor, host/origin guards, WebSocket synchronization, HTTP monitor and size limit).
- Node deck test: passed (78 unique cards, 22 major and 56 minor, bilingual data and card files).
- Python compilation and JavaScript syntax checks: passed.
- Browser UI smoke test: not completed; Chromium navigation was blocked by administrator policy. Screenshots not included.
- Windows native functionality, OBS, PyInstaller Windows build, GitHub Actions and original EXE: not executed here. Follow the release checklist.

A limited static review found no obvious embedded API credentials in the project text files; this is not a full secret or dependency audit. The local-origin guard is defense in depth and not user authentication. The original media are retained in this full edition following maintainer authorization confirmation. The original EXE is not included in the source tree; Windows release builds are generated from source.
