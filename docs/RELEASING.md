# Release checklist / 发布清单

1. The maintainer has confirmed authorization for the bundled original media. Retain required attribution and license texts, confirm redistribution rights for future additions, and build new release binaries from source. Review Git status and history for secrets and user data.
2. Run `python -m unittest discover -s tests -v` and `node --test tests/deck.test.cjs`. Wait for CI on Windows/Linux to pass.
3. On Windows, launch the app and verify card drag/reveal/reverse/return, 22/78 deck switching, both languages, companion sync/peek/opacity/always-on-top, audio meter and sound effects, annotations, fullscreen, monitor start/stop, OBS browser source, and clean shutdown. Capture real screenshots with no private data. Do not fabricate screenshots or test results.
4. Build with `python -m pip install -r requirements-build.txt` and `python build_exe.py`; smoke test with `python scripts/smoke_exe.py dist/StarlightTarot.exe`. Confirm that the EXE works on a clean Windows machine without Python.
5. When ready, update the changelog, commit the release and create a tag: `git tag v1.0.0` then `git push origin v1.0.0`. The release workflow builds the EXE, verifies headless startup, generates SHA256 and creates a draft GitHub release. Alternatively, run the Windows release workflow on main with a new version such as `v1.0.0` to prepare a draft from that commit. GitHub creates the tag when the draft is published. Neither workflow publishes the release automatically.
6. Review the draft release, license notices, checksum, release description, Windows manual results and downloaded file; publish only after review. For a build from unverified assets, stop and resolve rights first.

## Screenshots
Capture the main tabletop with at least three revealed cards and the companion with both card lore and spread analysis. Use the actual public build; place PNGs under `docs/screenshots/` and link them from the two READMEs. Current candidate has no screenshots: browser navigation was blocked by the execution environment policy.
