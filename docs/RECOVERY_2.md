# AURIS 2.0 foundation review · 13 December 2026

**Gate partial.** Independent development authorized under D-013. Competition eligibility remains pending organizer clarification. This work was AI-assisted by Codex. No external submission, real-site testing, installer generation, new model or production demo credentials.

## Failure and recovery

The installed 0.1.0 bundle had executable arm64 shell and Hub files in Contents/MacOS. Its Hub log ended at Store initialization with “Hub schema newer than application”. A read-only SQLite check returned user_version 9 and quick_check ok. PyInstaller archive inspection found only 001–008 in the installed binary. The checkout already included 009. Launch was attempted, then the backend exited before serving accounts or starting async Ollama initialization. The UI discarded the startup error. The Chrome symptom is consistent with this unavailable endpoint. Real-site support had separately never been enabled.

The fix is a matching freeze, never a schema downgrade. The build compares every embedded numbered SQL file with the source before replacing the sidecar build input. A future schema still fails closed with exit 78. Existing migration 009 invalidates legacy v8 phone credentials when upgrading from v8. Pair those phones again. No production database, key, weight or installed app was replaced.

## Run the review

Use the separate local 2.0 app. Quit other Hub owners first. The normal review app shares the existing per-user Hub directory and Keychain service. It is ad-hoc signed for local testing only. Opening the old installed app still encounters the mismatch. No Terminal, Python environment or development server is needed for packaged startup. Use Connections → Diagnostics for start, stop, restart, login and background preferences. Closing defaults to exit. Background mode keeps authorized connections alive in the menu bar. Quit stops the owned Hub. Standalone development uses pnpm hub:start and pnpm hub:stop. Stopping a supervised process externally triggers recovery.

The shell checks its managed child, a successful loopback runtime response, service identity and readable schema 9 before native account requests. Sidecar launch is serialized and guarded by port preflight and the owner lock. Recovery retries three times, resetting after a stable minute. Runtime reports database status and the analyzer's current state. Authenticated model status rechecks residency. Ollama preparation remains asynchronous and uses only auris-qwen. Frozen builds allow the native origin plus the pinned extension on its worker endpoints. Development browser origins are confined to the source server. Host and origin checks supplement scoped credentials. They cannot establish identity against a compromised local OS.

Use the [Bridge guide](../apps/auris-bridge/README.md) to load 2.0.0. The extension ID is unchanged. Old extension versions must update. Confirm matching codes, enable Master protection and Chat Lab for the device, refresh the popup, then grant Chrome access and reload the exact synthetic Lab page. The signed heartbeat reconciles settings. Active Lab tabs check every three seconds. Idle workers use a one-minute alarm. Hub authorization changes apply immediately, including checks during inference and before event storage. UI teardown waits for the worker to receive the change. Pause retains host access. Revoke removes it.

WhatsApp, Discord, Instagram, Telegram, Messenger, Reddit, Gmail and Google Chat are candidates only. Known bundle IDs use LaunchServices. Android uses eight named package queries. A missing match is inconclusive for alternative builds or web apps. Chrome identifies the current website locally on an explicit click. No login inference, site history, cookie access or real-site content adapter. Only Chat Lab has a working protection switch. Real website origins never receive a script. Native message interception is outside scope.

## Evidence and limits

- Local checkpoint codex/pre-auris-2-recovery at 04d15ad. FAT filesystem AppleDouble pack-index warnings occurred. No Git objects were removed. APFS Cargo target used after an SSD metadata file broke Tauri permission generation.
- Offline sidecar freeze verified 001–009. SHA-256 1589c59b000f25ba08b8fb46b45ae371c8b785f394e713d30dfc34f8f163a5e1 matched the separate arm64 review bundle. Embedded extension ZIP matched the app asset. Strict deep codesign verification passed after local ad-hoc signing.
- pnpm build, lint, typecheck and test passed (15 Vitest). Backend 61 passed with a Starlette deprecation warning. Native library 5 passed including scoped LaunchServices enumeration. Dedicated Keychain fixture passed separately. No claim of positive detection for every bundle.
- Playwright 10 passed, one optional model test skipped. Chromium bridge test verified pairing, default pause, signed refresh, worker restart, revocation, code reuse rejection and offline behavior. A headless grant attempt failed. The visible permission test then passed real grant, app pause, resume, host revocation, teardown and reload. No permission bypass. The full legacy Lab inference suite was not completed. No cross-platform concurrency claim with just one authorized adapter.
- tests/native_recovery.py launched an app-only Tauri build twice using a temporary HOME, isolated smoke-vault feature and in.auris.app.smoke identifier, minimal PATH and existing Ollama models. It verified native-origin CORS preflight, denial of Vite origin, registration while Ollama was starting, logout and invalidation, login, wrong-role rejection, authentic Qwen classification (insult), supervised recovery after an independent Hub exit, session and profile persistence across relaunch. This exercised HTTP with the native Origin. Interactive WKWebView registration, menu and close behavior, login-item sign-in, force-crash and duplicate-launch scenarios remain unverified. No real user record was used.
- pnpm test:stage11 passed 29 sidecar and pinned TLS checks. Android arm64 cargo check and offline Gradle compileArm64ReleaseKotlin passed. adb devices showed no authorized handset or emulator. Android runtime pairing and package discovery remain unverified.
- Previous evaluation, review and competition gates remain open. No DMG or APK was generated. Existing releases are historical.

## Reproduction

Build with pnpm build and UV_OFFLINE=1 pnpm sidecar. Use an APFS CARGO_TARGET_DIR and run cargo test --locked --offline from apps/auris-app/src-tauri. For an isolated smoke bundle run the following from the root with free test ports. The last command requires the Python test client. The packaged app itself has no Python development dependency.

```sh
export CARGO_TARGET_DIR="$(mktemp -d)"
pnpm --filter @auris/app exec tauri build --bundles app --target aarch64-apple-darwin --features smoke-vault --ci --config '{"identifier":"in.auris.app.smoke"}'
backend/.venv/bin/python tests/native_recovery.py "$CARGO_TARGET_DIR/aarch64-apple-darwin/release/bundle/macos/AURIS.app"
```

Use pnpm test:bridge and pnpm test:permissions separately. The latter opens a disposable visible Chromium profile and requires a human permission decision.
