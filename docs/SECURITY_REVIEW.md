# Integration and security review · 13 December 2026

**Partial, release blocked.** The Mac Hub and the Chrome for Testing adapter have live evidence. Android remains unverified on device. Treat distribution, family use and competition submission as unapproved. See [model results and failures](EVALUATION.md). Stage 11 remains partial.

## Scope and setup

Initial working tree clean at e80fefe. Apple M4 arm64, macOS 27.2.1 (26B131), external FAT32 workspace with a trailing space, temporary APFS storage. Node 24.22.1, pnpm 12.18.0, Playwright 1.66.0, Chromium 160.0.8195.19, Python 3.15.2 and frozen build environment 3.12.16, PyInstaller 6.16.0, Ollama 0.40.22. JDK 25.0.5, Android SDK 36, NDK 28.2.13676358. Used installed dependencies and lockfiles, clean temporary account stores, new browser profiles, fresh native targets and isolated sidecar builds. No network reinstall or clean-room dependency-resolution claim.

Commands below run at the workspace root. Use only test accounts, stop other test servers, and keep the local model installed. The TLS test temporarily binds the first private interface on this Mac. Run it on a trusted network only. Browser suites share ports and must run sequentially. Screenshot output now goes to ignored test-results to preserve prior evidence.

## Findings and corrections

- Mac pairing control formerly accepted unauthenticated calls. Device listing and revocation crossed account boundaries. Controls now require a session bound to the correct origin. The Mac proxy supplies the Tauri origin. Start, claim, pending, confirm, list and revoke respect account ownership. A second claim is refused. The one-time pickup checks expiry even after confirmation.
- Schema 8 retained plaintext device tokens in pairing rows. Migration 009 invalidates old phone sessions and pending codes. **Existing phones must pair again.** The Hub issues tokens at pickup and persists their digests. The test database contained no issued token bytes. This cannot erase previous backups or establish forensic erasure. The migration was exercised in disposable stores only.
- The old TLS harness compared a second connection after sending HTTP. The new harness obtains a public certificate without credentials, compares the Mac fingerprint, uses that certificate as the trust anchor, and checks hostname and pin on each actual handshake. A wrong-pin logout fails before HTTP and the same credential still works. This is a Node client test. Android certification remains open.
- Phone review found a self-signed leaf rejected by system roots, request settings applied after connection, JNI signature mismatches, double decoding of vault data and a broken login profile lookup. Corrected those paths. Require explicit fingerprint comparison, restrict the endpoint to auris.local port 48732 and retain hostname verification, expiry, signature and exact pin checks. Android native execution is unproven. Two JS tests cover endpoint restrictions, decrypted data, offline responses, bad pins and revocation via mocked IPC.
- The phone analysis route opened a second SQLite write transaction and imported a nested function. It now releases the lock before inference and uses the shared recorder. Both listeners run on one event loop for shared model tasks. Session or device authority is checked again after long analysis and story calls. LAN input errors omit submitted fields. Credential throttling includes phone login and claims. Hub startup restricts LAN addresses to explicit private IPv4 ranges. Ordinary desktop launch now requests loopback startup. Launch at login remains opt-in. Recent closed sockets no longer cause false port collisions on restart.
- Accepting a Chrome rewrite cleared its result before posting the signed event. Save the category before editing and post only after a successful replacement. Both desired and granted access must be on. Choices now sign the check sequence, and replayed sequences are refused. Old unpacked extensions must be reloaded from the new archive. The protocol still uses version 0.1.0. Racing choices across tabs may be dropped under monotonic sequencing. Counts represent user choices, never proof of delivery.
- Removed story topic console logging. Bare choice IDs and duplicate labels now fail validation. Semantic problems remain, including unsafe reassurance and inconsistent consequences. The holdout was not used for prompt tuning.

## Commands and measurements

| Command | Observed result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | Passed in 6.415 and 7.222 s. Workspace lint targets include TypeScript checks. |
| `pnpm test` | 13 passed in 8.905 s. Contracts 1, UI 2, Chat Lab 1, bridge 4, app 5. |
| `pnpm build` | Passed in 15.158 s including contracts, UI, MV3, ZIP, app and lab. Vite warned about large chunks. |
| `pnpm --filter @auris/bridge run lint`, `pnpm --filter @auris/bridge run typecheck`, `pnpm --filter @auris/bridge run test`, `pnpm bridge:zip` | After replay fix passed in 4.404, 3.199, 2.042 and 2.148 s. Four bridge tests. ZIP SHA-256 49016a5aed3bf01edd8867c360fba628cd80a2b3903c9c3c0fdb749eb34a9257. |
| `pnpm test:backend` | Final 60 passed in 25.51 s (26.19 s wall). Starlette TestClient deprecation warning. Earlier storage and certificate permission tests failed when temporary files fell back to FAT32 during disk pressure. Reran on APFS without weakening assertions. |
| `(cd backend && .venv/bin/python -m tests.restart)` | First failed at startup after other suites. After socket preflight correction, 3 starts and stops in 2.994 s, persisted login, logout survives restart and silent child output. No OS reboot. |
| `(cd backend && .venv/bin/python -m tests.live_privacy)` | 9.557 s. Real model registration and chat via HTTPX loopback. Random marker absent from event response, two Hub files and seven captured log lines. Connection refusal at a reserved, non-listening loopback port returned 503 offline. No shutdown of the user's Ollama service. |
| `AURIS_TEST_MODEL=1 pnpm exec playwright test --workers=2` | First 9/11 in 199.042 s. Manual inference timed out during concurrent generation and left the draft unchanged. Gallery exceeded 90 s under load. |
| `AURIS_TEST_MODEL=1 pnpm exec playwright test --workers=1 --grep 'manual check\|captures light'` | Both passed in 67.193 s when run separately from generation. |
| `node tests/bridge.mjs` | 12.920 s. Real worker stop via CDP, new worker lifetime, newer heartbeat, pause, revoke, reused code rejection and offline state. |
| `node tests/stage10.mjs` | 48.457 s, including 31.618 s student-selected generation. |
| `AURIS_TEST_SUGGESTED=1 node tests/stage10.mjs` | 32.887 s, including 22.892 s suggested generation. Asserted generated theme, first label, displayed consequence, chapter progression, explicit save, limited guardian counts and deletion. |
| `node tests/stage09.mjs` | First failed on missing acceptance. Next timed out finding dismissal after refilling. After using native undo and checking the unchanged draft, passed in 14.844 s. Three live checks, one accepted and one dismissed choice plus four explicitly seeded events to exercise suppression. Verified student and guardian summaries, unrelated role denial, help withdrawal, link revocation and event purge. |

The Playwright account flow creates student and guardian profiles, checks routing, both confirmations, sharing, revocation and sign-out. Lab checks use actual local rewrites, Undo, safe and uncertain states, hidden incoming content, opt-in blur and reveal, stale drafts, consent withdrawal mid-check, no later checks and Hub loss. Stage 08 downloads the actual ZIP, verifies its digest, extracts and loads it into Chromium. Permission is the product's Chat Lab opt-in. The manifest statically registers a loopback script restricted to the lab path. No claim of a real Chrome optional-host permission dialog or Discord coverage.

## Native and dependency reproduction

```sh
mkdir -p .cache/s12
UV_OFFLINE=1 AURIS_BUILD_TMP="$(mktemp -d)" pnpm sidecar
pnpm test:stage11
(export CARGO_PROFILE_DEV_DEBUG=0 CARGO_INCREMENTAL=0 CARGO_TARGET_DIR="$PWD/.cache/s12/mac"
 cd apps/auris-app/src-tauri && cargo test --locked --offline && cargo build --locked --offline)
adb devices
bash docs/evidence/12/android-build.sh
pnpm -r licenses list --json >.cache/s12/licenses
uv pip check --offline --python backend/.venv/bin/python
uv pip check --offline --python backend/.venv-sidecar/bin/python
(cd apps/auris-app/src-tauri && cargo metadata --locked --offline --format-version 1 --filter-platform aarch64-apple-darwin >../../../.cache/s12/cargo.json && cargo metadata --locked --offline --format-version 1 --filter-platform aarch64-linux-android >../../../.cache/s12/cargo-android.json)
backend/.venv/bin/python tests/offline-audit.py
```

- macOS debug native test 77.24 s, build 15.09 s. Four tests passed and one Keychain round-trip ignored in each of the library and binary targets (same tests twice). Compiler warnings remain. The system volume had about 1.1 GiB available at entry. The first Android rebuild exhausted it. Moved this run's large new compiler intermediates to the external SSD. FAT32 then produced unreadable AppleDouble permission files. On this volume after Cargo creates its output directories, run `bash docs/evidence/12/permissions.sh` to redirect generated permission folders to APFS and repeat the native commands. The recorded scripts assume the existing Stage 11 generated project, cached SDK and Gradle installation.
- Android arm64 Rust compiled and Gradle assembled 63 tasks in 31 s (43.379 s including Cargo and preparation). Isolated debug APK SHA-256 30da59a478d940ae52b69ac40884b1c6293393e4ff1a4c0cf7fc95f9a283700c. This is build evidence only. The earlier combined `bash gradlew --offline :app:assembleArm64Debug :app:testArm64DebugUnitTest` failed resolving uncached junit 4.13.2. No Android unit tests ran. No device listed. Both native builds were subsequently refreshed as recorded below. No updated release DMG or signed production APK was produced.
- Python compatibility checks passed for 23 development and 24 sidecar distributions. All supplied license metadata. Cargo metadata counted 241 Mac and 257 Android packages including the local package, which lacks a license field. JS inventory covered 572 name/version entries including development tools. Review MPL-2.0, CC-BY, font and dual-license notice requirements before shipping. The GGUF provenance and redistribution rights are unresolved. Python requirement ranges are unpinned. Android transitive notices and full license compliance remain open.
- No external advisory API used. No installed cargo-audit or pip-audit or verified offline advisory snapshot. Compatibility and metadata checks do not clear dependency vulnerabilities. Obtain a dated local advisory dataset for JS, Python, Cargo and Gradle and resolve findings before release.

## Final reruns after the signed-choice fix

| Command | Wall time | Evidence |
|---|---:|---|
| `UV_OFFLINE=1 AURIS_BUILD_TMP="$(mktemp -d)" pnpm sidecar` | 12.030 s | New freeze. SHA-256 1ed17634d9b92a350e930de07a33c0cc93fcb996bf13a95e28ee48483b598176 also matched the Mac debug copy. |
| `pnpm --filter @auris/app run build` | 6.147 s | New ZIP in app dist. |
| `node tests/stage09.mjs` | 14.281 s | Passed including both signed outcomes before any seeded additions, deletion and external request assertion. |
| `AURIS_TEST_LAB=1 node tests/bridge.mjs` | 20.556 s | Passed rewrite, incoming, editing and mid-check withdrawal checks. |
| `pnpm test:stage11` | 16.305 s | 29 checks passed including wrong pin, role, revocation, live phone-protocol analysis followed by loopback analysis, no canary in sidecar output or database. |
| `node tests/stage08.mjs` | 52.044 s | Nine numbered sections plus stale heartbeat passed. |
| `bash docs/evidence/12/android-build.sh` | 19.281 s | 63 Gradle tasks executed. Refreshed debug APK SHA-256 698fef09e1ab2c843b2e9a476fcbd8700e8f3e811bf54fc62a2fc043e7ea4ca2. |
| Mac Cargo commands above | 8.570 and 5.084 s | Tests and build passed again with the same four tests and one ignored per target. |

For the Android check, set `work` to the temporary directory printed by the script. Verified the arm64 library and archive with these commands.

```sh
apk="$work/app/build/outputs/apk/arm64/debug/app-arm64-debug.apk"
shasum -a 256 "$apk"
unzip -l "$apk" | grep -E 'libauris_app|AURIS-Bridge'
unzip -p "$apk" assets/resources/AURIS-Bridge.zip | shasum -a 256
shasum -a 256 .cache/s12/mac/debug/auris-hub
```

## Evidence boundaries

`AURIS_TEST_MODEL=1 pnpm exec playwright test --workers=1` passed 11/11 in 164.42 s. This covers the site and gallery. The real extension uses the separate harnesses below. The isolated story run and the first timeout together show that a simultaneous long generation can leave a draft unclassified.

The [offline inventory](evidence/12/offline-audit.txt) found SHA-512 metadata on 708 pnpm resolution lines and checksums for 407 Cargo registry packages. These are presence checks. The scanner searched 78 distribution files including maps and all 11 ZIP entries for known test hooks, selected credential and debug markers and the 100 holdout strings. It compared ZIP bytes in app and native resources and inspected the frozen archive listing for test modules and migration 009. No matches for the selected test markers. This is a bounded check, with no assurance against unknown bypasses, binary-only code or debug features in native development builds. The local Chat Lab adapter is intentional. The synthetic site is separate. Do not ship debug APKs as production.

Backend tests cover host and origin denial, extension-only routes, bearer audience isolation, consent, JSON and size limits, login throttling, revoked sessions, link scoping, summary suppression, malformed or unsafe model responses, timeouts and prompt instructions. Browser CSRF coverage uses origin, JSON, and bearer checks. No exhaustive cross-browser claim. Authenticated student-approved story text and explicit help requests are intentionally persisted. Checked drafts and incoming examples are transient. Test logs, synthetic evidence and fixtures are separate from product storage.

The stage09 browser request assertion saw no non-loopback HTTP(S) or WS(S) request in the tested context. The model HTTPX hook observed only loopback. MV3 extension page CSP limits connection to the Hub. These checks do not cover OS traffic, Chromium internals, all extension worker requests, Ollama's own logs, caches, backups, swap or device logs. No packet-level or forensic verification. No external APIs were used for evaluation.

## Unrun manual checks and release blockers

1. On a spare Mac use a freshly packaged build with a disposable account. Check first-run Gatekeeper and the Keychain round-trip. Launch normally and confirm automatic Hub readiness, tray stop/start, port collision handling, session restoration and correct Diagnostics controls. Reboot with login startup disabled and again after explicit opt-in. Confirm no unexpected LAN listener or silent installation. Repeat with Ollama quit, unavailable and then restored. A process restart and a refused socket are the only automated equivalents here.
2. On a clean Chrome profile extract the rebuilt app's ZIP, load the directory containing manifest.json, compare the code, authorize the lab and remove access during a check. Confirm no new checks after reload. Use the worker inspector to confirm suspension recovery. Chrome for Testing automation does not verify Chrome Stable dialogs. Discord and other sites remain untested.
3. On a real Android device or labelled emulator use a fresh build and an isolated trusted LAN. Confirm auris.local resolves to the Mac. In Connections → Diagnostics on the Mac opt in to one private address. Before using any credentials, change one fingerprint digit in a synthetic pairing and confirm refusal with no claim at the Mac. Pair correctly with a synthetic student, confirm the same account on the Mac, rotate login, relaunch, check Keystore restoration, then revoke from the Mac and verify denial. Repeat as a guardian and check role boundaries. Disable Wi-Fi during a check, require stale/offline feedback and no upload or retry without consent. Test explicit share intake and inspect app storage and logs for a synthetic canary. No device or mDNS verification occurred in this run.
4. In an isolated lab repeat the privacy check with network allowlisting and process-level traffic observation, inspect Hub, browser, native and Ollama data for a fresh random marker, and review dependency advisories and notices offline. Complete the independent language and story review in EVALUATION.md. Leave both technical gates open until these checks and safety failures are resolved.
