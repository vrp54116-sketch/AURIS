# AURIS 2.0 Signature — Platform Support Matrix

This matrix records the **honest, verified support state** of AURIS `2.0.0` as of release packaging (`2026-12-14`). It distinguishes verified behaviour from synthetic-DOM fixtures, static build checks, and unsupported platforms.

## 1. Application & Runtime Platforms

| Platform / Target | Artifact | Build & Static Checks | Runtime Verification | Signing & Distribution Status |
|---|---|---|---|---|
| **macOS Apple Silicon (`arm64`)** | `AURIS-2.0-macOS.dmg` (`22,409,191` B) | **Verified** (`aarch64-apple-darwin`, bundled `auris-hub` sidecar with migrations `001`–`010`, embedded `AURIS-Bridge.zip`, zero `.gguf` weights) | **Verified** (mounted DMG, clean isolated install, auto Hub + Ollama `0.40.22` + `auris-qwen` startup, live analysis, story gen, Insights, ZIP extraction/pairing, persistence across restart; native `WKWebView` GPU window click-through not UI-scripted) | Ad-hoc linker-signed only (`Signature=adhoc`, no sealed bundle signature, no Apple Developer ID, **not notarised**) |
| **macOS Intel (`x86_64`)** | — | Not built | **Unsupported** | — |
| **Desktop Google Chrome (MV3)** | `AURIS-Bridge.zip` (`298,809` B) / `AURIS-Bridge/` (`18` files) | **Verified** (`manifest.json` v`2.0.0` at root, `storage`/`alarms`/`activeTab`/`scripting`, strict `'self'` CSP, zero `.map`/private paths, exact parity with `AURIS.app` resource) | **Verified** in Playwright Chromium (`160.0.8195.19`) for offline popup, Sites tab, pairing, heartbeat, worker restart, pause, revocation, floating Replace, stale-draft protection, no auto-send. Native Chrome optional-host permission dialog requires visible human click (`stage09.mjs` failed headless at `#site`) | Unpacked Developer mode load (`njoigpbnempdikkbjkghnpmoegpffkcp`) |
| **Safari, Firefox, Edge, Arc, Brave** | — | Not targeted | **Untested / Unavailable** | — |
| **Android (`arm64-v8a`, SDK 24–36)** | `AURIS-2.0-Android.apk` (`14,002,600` B) | **Verified** (`in.auris.app` v`2.0.0`/`2000000`, `usesCleartextTraffic=false`, `adjustResize`, `ACTION_SEND` `text/plain`, `lib/arm64-v8a/libauris_app.so`, JNI symbols `AurisBridge`/`PinCheckingTrustManager`/`AurisSharedText` in `classes.dex`, `apksigner` v2/v3 verified) | **NOT TESTED** (`adb devices -l` = 0 devices, 0 emulator AVDs; same-LAN TLS client verified separately via Node TLS harness `stage11.mjs` 29/29 checks against frozen sidecar) | Signed with external local test keystore (`CN=Android Debug`), not Play Store signed |
| **Android Chrome** | — | N/A | **Unsupported** (desktop Chrome MV3 extension cannot install on mobile Chrome) | — |
| **Android native messaging interception** | — | Not implemented by design | **Unsupported** (manual/share-to-AURIS `ACTION_SEND` only; no Accessibility Service, SMS, or notification reading) | — |

---

## 2. Browser Messaging Platform Matrix

`Verified` = live Hub + real `auris-qwen` + unpacked extension tested end-to-end. `Synthetic DOM` = compiled `messaging.js` tested against intercepted synthetic DOM fixtures (`tests/messaging.mjs` / `tests/auris2_extension_verify.mjs`) without live third-party accounts. `Discovery only` = macOS LaunchServices / Android package check / active-tab origin label only.

| Platform | App / Origin Discovery | Optional Chrome Grant | Outgoing Composer Adapter | Floating Replace & Undo | Incoming Shield | Current Honest Status |
|---|---|---|---|---|---|---|
| **First-party Chat Lab** (`http://127.0.0.1:5174/chat-lab/`) | Verified | Implemented (requires user gesture in visible Chrome) | **Verified** (manual Check draft, Rewrite, safe/uncertain) | **Verified** (suggestion apply + `Meta+Z` undo) | **Verified** (manual opt-in, reversible 6px blur, Reveal) | **Supported (Synthetic Lab Environment)** |
| **WhatsApp Web** (`https://web.whatsapp.com`) | Discovery + origin label | Implemented (`optional_host_permissions`, unverified live) | **Synthetic DOM** (Lexical `#main footer [role=textbox]`) | **Synthetic DOM** (`insertText` + 12s undo, no auto-send) | **Unsupported** | Implemented outgoing adapter; **unverified on live account** |
| **Discord Web** (`https://discord.com`) | Discovery + origin label | Implemented (`optional_host_permissions`, unverified live) | **Synthetic DOM** (Slate `main form [role=textbox]` on channel/DM routes) | **Synthetic DOM** (`insertText` + 12s undo, no auto-send) | **Unsupported** | Implemented outgoing adapter; **unverified on live account** |
| **Instagram Direct** (`https://www.instagram.com`) | Discovery + origin label | Implemented (`optional_host_permissions`, unverified live) | **Synthetic DOM** (`Message` textarea/Lexical on `/direct/t/<id>/`) | **Synthetic DOM** (`insertText` + 12s undo, no auto-send) | **Unsupported** | Implemented outgoing adapter; **unverified on live account** |
| **Telegram Web** | Discovery only | None | None | None | Unsupported | **Unsupported** (discovery only) |
| **Messenger** | Discovery only | None | None | None | Unsupported | **Unsupported** (discovery only) |
| **Reddit** | Discovery only | None | None | None | Unsupported | **Unsupported** (discovery only) |
| **Gmail** | Discovery only | None | None | None | Unsupported | **Unsupported** (discovery only) |
| **Google Chat** | Discovery only | None | None | None | Unsupported | **Unsupported** (discovery only) |
