# Mac shell

Stage 04 provides two Mac-only Tauri commands for saving, restoring and
clearing a fixed Keychain item. Development and release use separate service
names. The browser keeps a bearer in memory only and loses it on reload.
The native WebView holds it in memory during use and validates a restored
session against /v1/me. The Hub enforces expiry and revocation independently.
No token goes to localStorage, preferences, URLs or logs.

On external volumes that generate AppleDouble files, point CARGO_TARGET_DIR
to a private directory on the system disk. Run cargo check and optionally
`cargo test -- --ignored` with an unlocked Mac Keychain for the dedicated
synthetic item round-trip. This does not exercise the packaged WKWebView.
Standalone bundling and auto-start are later stages. See backend/README.md
for the manual Hub and docs/ARCHITECTURE.md for the Stage 11 transport plan.
