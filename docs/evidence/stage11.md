# Stage 11 evidence — Tauri shell, Hub sidecar, secure LAN Android client

> Status: **IN PROGRESS — do not treat this file as a passed gate until
> the Android runtime and packaged-macOS checks below are recorded.**
> Accounts in every automated check are labelled synthetic fixtures on an
> ephemeral Hub data directory. No real family account, message text, or
> device credential is recorded here.

## What was built (code present)

- **Tauri 2 shell, least-privilege:** `apps/auris-app/src-tauri/capabilities/default.json`
  grants only `core:default` to the main window (no fs/shell/http/dialog
  plugins). Native commands are registered in `src/app.rs` (shared
  desktop/Android builder); `src/lib.rs` exports the mobile entry point
  and `src/main.rs` is the thin desktop entry.
- **Frozen Hub sidecar:** `scripts/build-sidecar.mjs` builds
  `backend/hub_sidecar.py` with PyInstaller (pinned in
  `backend/requirements-sidecar.txt`) into
  `apps/auris-app/src-tauri/binaries/auris-hub-aarch64-apple-darwin`
  (trimmed triple required by Tauri `externalBin`), bundling
  `app/migrations/*.sql` as data. Build runs in the system temp dir and
  copies out; the macOS binary is ad-hoc re-signed after the copy
  because copying onto this external SSD otherwise invalidates the
  signature (launch exit 137, "Code Signature Invalid"). It is a local
  unsigned build artifact — no Developer ID / notarization claim. The
  `binaries/` directory is git-ignored and rebuilt with `pnpm sidecar`.
- **Hub lifecycle (`src/hub.rs`):** sidecar spawn/stop with readiness
  polling, port-collision surfacing for 48731/48732, Ollama probe/start
  on loopback `127.0.0.1:11434` only (never bundled/downloaded/
  installed silently), menu-bar tray status, consent-only
  Launch-at-Login via a user LaunchAgent (`in.auris.app.hub`), and LAN
  control commands that proxy the loopback Hub with the Keychain bearer
  held in Rust only.
- **Opted-in LAN listener (`backend/app/lan.py`, `backend/hub.py`):**
  loopback `127.0.0.1:48731` always. Only when the Mac user enables LAN
  does a second TLS listener bind ONE chosen private IPv4 address on
  port 48732 (host `auris.local:48732`); never `0.0.0.0`, no UPnP, no
  plaintext. Per-install self-signed cert in the 0700 Hub dir
  (key 0600); SHA-256 DER fingerprint is the pin the phone verifies.
- **Pairing:** Mac creates a 5-minute single-use challenge → phone claims
  with username/password via the `X-Auris-Pairing` header over pinned
  TLS → Mac confirms the named account → phone makes a one-time pickup
  (`GET /v1/lan/pair/status`). Plain LAN login without pairing is
  refused; repeat login requires the existing device credential and
  rotates it. Device credentials are per-device 43-char tokens,
  digest-only in the DB (`lan_devices`, migration `008.sql`), 8h sliding
  expiry, revocable, scoped server-side to owner (student/parent).
- **LAN allowlist:** `/v1/lan/me`, `/v1/lan/logout`,
  `/v1/lan/pair/claim`, `/v1/lan/pair/status`, `/v1/lan/login`,
  `/v1/model`, `/v1/analyze`, `/v1/stories*`, `/v1/insights`,
  `/v1/family`, `/v1/family/help`, family summary/lessons. Bridge,
  register, login, account-deletion, and LAN-control routes are rejected
  on the LAN listener (`/sharing` and `/confirm` family mutations too).
- **Android client:** same responsive React UI (`PhonePanel.tsx`,
  `phone.ts`); native Kotlin bridge (`AurisBridge.kt`) via JNI
  (`android_bridge.rs`) provides an Android Keystore AES-GCM vault and a
  pin-checking TLS client (default chain validation + hostname verifier
  + explicit SHA-256 pin check before any body/credentials are sent);
  `usesCleartextTraffic=false`; optional `ACTION_SEND` text/plain share
  intake only. No Accessibility/SMS/notification/installed-app access,
  no hidden collection, no external APIs.

## Verification observed (2026-12-13)

- `pnpm test:stage11` — **PASSED (26 checks)** against the real frozen
  sidecar with `AURIS_LAN_ADDR` set to a private address: loopback
  `/health`; TLS fingerprint presented == hub-reported pin; challenge
  issue → pinned-TLS claim → Mac pending (named account) → Mac confirm →
  one-time token pickup; second pickup refused (`expired`); device
  credential authenticates `/v1/lan/me`; wrong token 401; no token 401;
  `/v1/model` readable without Ollama exposure; parent device denied
  student insights (403); linked parent reads family summary (200);
  student device denied guardian summary (403); LAN register /
  pair-start / account-delete denied (404); wrong-pin fingerprint !=
  presented cert; Mac revoke → token rejected immediately (401); clean
  SIGTERM stop. *(The harness enforces the pin check client-side in
  Node; the production pin enforcement is the native Kotlin client's.)*
- Bug found and fixed by that harness: LAN control helpers opened a
  second `BEGIN IMMEDIATE` transaction inside the request-scoped one
  (`GET /v1/lan/devices` → generic 500). Helpers now accept the
  request-scoped connection; standalone (store-only) use unchanged.
- `pnpm test:backend` — **53 passed** (9 LAN tests in
  `backend/tests/test_lan.py`).
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` — passed.
- `cargo test --offline` (host target) — **4 passed, 1 ignored**
  (Keychain round-trip, opt-in synthetic item).

## Android APK build (observed, 2026-12-13) — built, NOT runtime-tested

- The standard build (`tauri android build`) fails on this workspace
  volume: `/Volumes/SSD` is **MS-DOS FAT32**, so every file Gradle
  writes spawns an AppleDouble `._*` sibling that breaks resource
  parsing (`._drawable is not a directory`) and the `:buildSrc`
  class transform. Deleting `._*` before the build is not enough
  because the build itself recreates them.
- Workaround used (build-machine only, no shipped-code change): the
  generated `gen/android/` project was copied to the internal APFS temp
  dir, the already-built Rust `.so` symlinked into `jniLibs/arm64-v8a`,
  the plugin's `rustBuild*` tasks disabled there, and
  `:app:assembleArm64Debug` run directly. **BUILD SUCCESSFUL.**
- Artifact: `releases/AURIS-android-arm64-debug.apk` (30 MB, arm64-v8a
  only, debug-signed `CN=Android Debug`). SHA-256
  `165b9493f778e912096397e0f08bc08fda56f7523b0df7132bb8140acf599227`.
- Verified in the packaged APK: `lib/arm64-v8a/libauris_app.so`
  bundled; dex contains `AurisBridge`, `PinCheckingTrustManager`,
  `fetchPinned`, `AES/GCM/NoPadding`; manifest
  `usesCleartextTraffic=false` (also in the debug build type);
  permissions limited to `INTERNET` + `ACCESS_LOCAL_NETWORK` (+ the
  app's own dynamic-receiver permission); `ACTION_SEND` intent filter
  present. Package `in.auris.app`, minSdk 24, target/compile SDK 36.

## Not yet verified — gate remains PARTIAL until these are recorded

- **Android runtime:** no Android device or emulator is available on
  this Mac (`adb devices` empty; no AVD/system images installed). The
  APK above must still be installed on a real phone or emulator
  (labelled which) for an actual pinned-TLS pairing, role-separation,
  revocation, wrong-fingerprint, invalid-token, offline/stale, and
  share-intent test through the phone UI. Until then the honest gate is
  **PARTIAL with an explicit local-only limitation** — the Mac side is
  fully usable LAN-off, and the LAN protocol/pairing/pinning semantics
  are verified against the real Hub by the Node harness above, but the
  phone's own UI/native bridge have only been compile-verified.
- **Packaged macOS app (observed 2026-12-13):** `tauri build --target
  aarch64-apple-darwin` succeeded. Bundle contains the main binary,
  the `auris-hub` external binary in `Contents/MacOS/`, and the bridge
  ZIP + manifest under `Contents/Resources/resources/`. DMG:
  `releases/AURIS_0.1.0_aarch64.dmg` (21 MB, SHA-256
  `1507eb34…3dc1`). The app is **unsigned** (no Developer ID /
  notarization; `codesign --verify` reports the local ad-hoc signing
  state honestly).
  - Launched the packaged `.app/Contents/MacOS/auris-app` directly: the
    window process starts and stays up; by design it does **not**
    auto-start the hub on a plain launch — the user starts it from the
    Hub panel (`hub_start`), so port 48731 correctly stays closed until
    started. (No WKWebView UI interaction was driven headlessly.)
  - Launched with `--autostart-hub` (the consent-only Launch-at-Login
    path): the bundled sidecar child starts and `GET /health` returns
    `{"status":"ok",...}` — i.e. sidecar-from-bundle discovery via
    `current_exe` works; tray setup ran without error (visual tray
    state not screenshotted). Clean shutdown after the test;
    port 48731 free afterwards.
  - Still not recorded: interactive WKWebView panel use in the packaged
    app (Start/Stop buttons, pairing QR display, LaunchAgent
    `launchctl` load/unload clicking), and first-run Gatekeeper
    behaviour for the unsigned DMG on another Mac.
- Model note: with no Ollama loaded, `/v1/model` honestly reports
  `offline` ("Cannot verify the loaded model.") — never simulated.
