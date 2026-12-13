# Repository guide for contributors and coding agents

- Local-first Python aiohttp server and vanilla browser JavaScript. Windows-specific APIs are in `win_utils.py`; keep cross-platform headless behavior working.
- Run `python -m unittest discover -s tests -v` and `node --test tests/deck.test.cjs`. Syntax-check changed JavaScript with `node --check`.
- Preserve 78 distinct bilingual cards and synchronized main/companion state. Test Windows window behavior and OBS separately when relevant.
- Keep monitor disabled until explicit user action; never widen network binding or remove Host/Origin guards without review. Do not log or commit secrets.
- Do not replace or add media without recording provenance and license. Keep generated demo assets reproducible.
- Never fabricate test results, releases, usage, contributor activity or adoption metrics. Document actual verification and remaining limitations.
