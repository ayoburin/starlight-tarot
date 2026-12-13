# ✦ Starlight Tarot (星月塔罗)

[English](README.md) | [简体中文](README_ZH.md)

> **Full source edition:** includes the original card artwork, icons and sounds.

A local-first interactive tabletop for streamers, content creators, and tarot enthusiasts: a physics-driven 78-card Rider-Waite-Smith tarot divination tabletop with holographic foil shimmer, real-time bilingual (English / 中文) switching, an independent always-on-top Lore & Astrology Companion window, audio-reactive celestial circle visuals, and tabletop annotations.

---

## ✨ Key Features

- **Full 78-Card Rider-Waite-Smith Deck**: Smooth bottom fan spread with cryptographic randomness (`crypto.getRandomValues`) for shuffling and upright/reversed orientation.
- **Tactile Card Physics & Holographic Shimmer**: 3D tilt, specular foil glare, mouse-wheel angle tilting, left-click reveal with golden burst, and right-click flip face-down.
- **Full Bilingual Support (中文 / English)**: Instant switching from the top-right toolbar, settings drawer, or companion window—synchronized live across windows, including all 78 cards' titles, keywords, encyclopedia imagery descriptions, upright/reversed interpretations, elemental dignities, and astrological aspects.
- **Independent Lore & Astrology Companion Window**: Dedicated floating window (`/companion`) with real-time card sync, always-on-top toggle, adjustable opacity and font scale, peek mode for unflipped cards, and automatic elemental/zodiac/planetary spread analysis.
- **Top-Right Quick UI & Settings Drawer**: Clean top-right controls for Language, Companion Window, and Settings (also accessible anytime via `Ctrl+Alt`), featuring Borderless Fullscreen mode, Major Arcana–only toggle (22 cards), card/font scaling, volume controls, and local/OBS browser source URL copy.
- **Audio-Reactive Celestial Altar**: Background stardust and rotating celestial circle react organically to local sound effects and Windows system audio playback (via zero-dependency WASAPI peak metering).
- **Tabletop Freeform Annotations**: Hold `Ctrl+T` + Left-Click anywhere on the table to place movable, resizable golden ink notes (`+`/`-` to resize, `Del` to remove).
- **Optional Custom Source Monitor**: Completely blank and inactive by default (no monitor requests until explicitly activated). If desired, users can optionally enter any custom `http(s)://` JSON/text or `ws(s)://` WebSocket URL and manually start/stop monitoring.

---

## 🚀 Quick Start

### Option 1: Standalone Windows Executable (No Python Required)
1. Download `StarlightTarot.exe` from [GitHub Releases](https://github.com/ayoburin/starlight-tarot/releases) and verify its SHA-256 against `SHA256SUMS.txt`.
2. Double-click `StarlightTarot.exe` to start the local server and launch both the main tarot tabletop and the Lore & Astrology Companion window automatically.
3. Close the console window when finished to stop the local service cleanly.

### Option 2: Run from Source (Python 3.10+)
```bash
git clone https://github.com/ayoburin/starlight-tarot.git
cd starlight-tarot
pip install -r requirements.txt
python launch.py
```
On Windows, you can also double-click `Start_Starlight_Tarot.bat`, or run directly in single-process mode:
```bash
python app_exe.py
```
To run headless (for example, opening manually in your browser or adding as a Browser Source):
```bash
python app_exe.py --port 8765 --no-browser
```

---

## ⌨️ Controls & Shortcuts

| Action | Control |
| --- | --- |
| Open / Close Settings | Top-right **Settings** button or `Ctrl + Alt` |
| Switch Language (中文 / EN) | Top-right **EN / 中** button, Settings Drawer, or Companion header |
| Draw a Card | Drag any card upward from the bottom fan |
| Reveal / Flip Back | **Left-click** to reveal; **Right-click** to flip face-down |
| Return Card to Deck | Drag card back to the bottom edge of the screen |
| Tilt Card Angle | Scroll **Mouse Wheel** over a table card (`Shift` + Wheel for 15°, Middle-click to reset) |
| Shuffle Deck | `Ctrl + R` |
| Toggle Major Arcana (22) / Full Deck (78) | `Ctrl + S` |
| Tabletop Text Annotation | `Ctrl + T` + Left-Click anywhere; click to edit, drag to move, `+`/`-` resize, `Del` delete |

---

## 📡 Optional Custom Source Monitor

By default, `monitor_url` is empty and **the application monitor makes no external requests until manually activated**.
If you wish to monitor your own custom local or remote feed:
1. Open **Settings** → **Custom Source Monitor (Optional)**.
2. Enter any `http://`, `https://`, `ws://`, or `wss://` endpoint URL.
3. Click **Start Monitor** (or **Fetch Once** for a single HTTP request).
4. Incoming payloads are summarized inside the drawer feed and optionally surfaced as a subtle top toast. Click **Stop** anytime to disconnect.

---

## 📦 Building the Standalone `.exe`

```bash
pip install -r requirements-build.txt
python build_exe.py
```
The compiled single-file executable will be output to `dist/StarlightTarot.exe`.

---

## 📁 Project Structure

```text
starlight-tarot/
├── app_exe.py               # Single-process entry point (used by PyInstaller exe)
├── launch.py                # Source launcher script
├── server.py                # aiohttp local HTTP/WebSocket server & optional custom monitor
├── win_utils.py             # Windows window Z-order, opacity & WASAPI audio meter utilities
├── build_exe.py             # PyInstaller one-file build script
├── Start_Starlight_Tarot.bat
├── config.example.json      # Clean default configuration template
├── requirements.txt
├── requirements-build.txt
├── web/
│   ├── index.html           # Main tarot altar stage & settings drawer
│   ├── companion.html       # Independent Lore & Astrology floating window
│   ├── i18n.js              # Bilingual (ZH / EN) translation engine
│   ├── tarot-data.js        # 78-card bilingual names & upright/reversed keywords
│   ├── tarot-lore.js        # Chinese lore & bilingual astrology/element spread analyzer
│   ├── tarot-lore-en.js     # Full 78-card English Rider-Waite-Smith lore
│   ├── cards-engine.js      # Card fan layout, drag/tilt/flip physics
│   ├── annotations-engine.js# Freeform tabletop text annotations
│   ├── audio-engine.js      # Web Audio SFX & local peak analyzer
│   ├── app.js               # Main UI controller & audio-reactive celestial canvas
│   ├── companion.js         # Companion live-sync renderer
│   ├── style.css
│   └── companion.css
└── assets/
    ├── app.ico
    ├── icon.png
    ├── audio/               # Card shuffle, deal, and annotation sound effects
    └── cards/               # 78 original card faces + card back
```

---

## 📄 License & Credits

- **Source Code**: Licensed under the [MIT License](LICENSE).
- **Bundled media**: the maintainer confirms that the original card art and other supplied media are authorized for redistribution. Third-party media retain their respective rights and terms; the MIT license applies to project source code. See [third-party notices](THIRD_PARTY_NOTICES.md).


## Development and community

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

Run `python -m unittest discover -s tests -v` and `node --test tests/deck.test.cjs`. Native window controls, system audio, OBS and full executable interaction require Windows verification. Keep the service on loopback, not a public network. Tarot is intended for entertainment, creativity and reflection, not professional advice.

[Release checklist](docs/RELEASING.md) · [Verification](docs/VERIFICATION.md)
