# Contributing / 参与贡献

English and Chinese issues and pull requests are welcome. Start with a reproducible issue or a small, focused PR. For substantial changes to the card format, synchronization protocol, or creator workflow, discuss the design first.

## Development
Use Python 3.10+ and Node.js 22 (for tests only). From the repository root:

```sh
python -m pip install -r requirements.txt
python app_exe.py --port 8765 --no-browser
python -m unittest discover -s tests -v
node --test tests/deck.test.cjs
```

Open `http://127.0.0.1:8765/` and `/companion` in two tabs. Use Windows for native always-on-top, WASAPI, fullscreen and packaged EXE checks. Test both languages when modifying UI or card data. Prefer small commits and explain behavior changes; attach sanitized screenshots when relevant.

No secrets, personal data, local config, browser profiles, or unverified third-party assets in commits. Identify the origin and license of contributed media and text. By contributing you agree to license your original contributions under the project's MIT license. Review [security reporting](SECURITY.md) and [conduct](CODE_OF_CONDUCT.md).
