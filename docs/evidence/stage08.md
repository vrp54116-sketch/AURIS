# Stage 08 verification · 2026-12-12

AI-assisted implementation and automated browser/native checks on macOS (`arm64`) using Chrome for Testing `160.0.8195.19`, a disposable profile, synthetic student accounts, and an isolated temporary SQLite DB.

## Checks executed and observed results

| Check | Outcome | Evidence |
| --- | --- | --- |
| Desktop onboarding choice (`Continue without extension` vs `Connect Chrome`) | Standalone flow navigates to Today; Rewrite/Stories/Insights remain usable with no extension | [01-onboarding-choice.png](stage08/01-onboarding-choice.png) |
| macOS LaunchServices Chrome lookup (`com.google.Chrome`) | Detected installed `/Applications/Google Chrome.app` (`159.0.8154.58`) via `CoreServices` without scanning unrelated apps or profiles | [02-install-and-detect.png](stage08/02-install-and-detect.png) |
| Missing Chrome + manual fallback + untested/mobile labels | Simulated `not_found` via test `chrome_detector` shows `Desktop Chrome not detected`, manual confirmation/bundle picker, `Untested / Unavailable` for Safari/Firefox/Edge/Arc/Brave, and `Cannot install desktop extension` for mobile Chrome | [08-missing-chrome-manual.png](stage08/08-missing-chrome-manual.png) |
| Built ZIP checksum, root `manifest.json`, wrong folder, and missing ZIP | `AURIS-Bridge.zip` downloaded from local build matched SHA-256; extraction confirmed `manifest.json` at `AURIS-Bridge-0.1.0/manifest.json` and absent at parent folder; intercepted 404 showed actionable error with no fake download | `pnpm test:stage08` |
| Zip-slip, source-map rejection, and safe Rust extraction | Rust unit tests rejected `../escape.txt` and `.map` entries and extracted the real built ZIP cleanly | `cargo test --offline` (3 passed, 1 ignored) |
| Unpaired, pairing expiry, waiting approval, paired, paused, active, last seen/unknown, incompatible version, revoke (`GlassSlideToConfirm`), reconnect, Hub offline | All states verified end-to-end against real unpacked extension loaded from the extracted downloaded ZIP | [03-waiting-approval.png](stage08/03-waiting-approval.png), [07-incompatible-version.png](stage08/07-incompatible-version.png), [09-last-seen-unknown.png](stage08/09-last-seen-unknown.png) |
| Desired setting vs actual granted browser permission + app-to-extension sync + guided gesture | Enabling `Desired: Chat Lab` in app keeps actual permission `Not granted in browser` and displays browser approval prompt until user clicks `Allow access` in Chrome popup; disabling in app tears down popup access on refresh | [04-permissions-desired-vs-actual.png](stage08/04-permissions-desired-vs-actual.png), [05-active-and-granted.png](stage08/05-active-and-granted.png) |
| Student transparency ("What guardians can see") and change history | Displays live family link/sharing state, non-punitive assurance, and chronological pairing/permission/consent/disconnect audit trail | [06-transparency-and-history.png](stage08/06-transparency-and-history.png) |
| Full installation & pairing recording | Real Chromium video recording of flow | [install-and-pair.webm](stage08/install-and-pair.webm) |

## Remaining manual / packaging checks

- Native Tauri WKWebView window interaction (`Reveal in Finder`, `osascript` folder chooser, and `Select Google Chrome.app…` native dialogs) was verified at the Rust unit/compile level; full packaged DMG `.app` execution belongs to Stages 11/14.
- `pnpm test:lab` (Stage 07 Chat Lab with live Ollama `auris-qwen`) was not re-run in this pass; backend and bridge regression (`pnpm test:bridge`, `pnpm test:backend`, `pnpm exec playwright test`) passed after final code edits.
