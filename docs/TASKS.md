# Tasks

## AURIS 2.0 Signature · Final Release Engineering & Verification (`2026-12-14`)
- [x] Verify AURIS 2.0 source & fix `apps/auris-app/src-tauri/src/hub.rs` (`schema == 10`) and `tests/native_recovery.py` (`schema == 10`) to match migration `010.sql`.
- [x] Run full verification suites (`lint`, `typecheck`, `test`, `test:backend` 62 passed, `build`, `test:messaging`, `test:bridge`, `test:stage08`, `test:stage10`, `motion`, `test:stage13`, `playwright` 10+2 live-Qwen passed, `test:stage11` 29 passed, `cargo test` 5+1 ignored per target, `tests.restart`, `tests.live_privacy`, `tests/auris2_extension_verify.mjs`, and 20-case live multilingual AI check). Record `tests/stage09.mjs` headless optional-host permission limitation.
- [x] Build, verify, and assemble `releases/AURIS-2.0-Signature/` (`AURIS-Bridge.zip` + `AURIS-Bridge/`, `AURIS-2.0-macOS.dmg` with clean mount/install/auto-startup/pairing/restart persistence verified, `AURIS-2.0-Android.apk` v2.0.0 compiled/aligned/apksigner-verified, `SETUP.md`, `PLATFORM_SUPPORT.md`, `DEMO_GUIDE.md`, `FINAL_REPORT.md`, `THIRD_PARTY_NOTICES.md`, `release-manifest.json`, `CHECKSUMS.sha256`).
- [x] Move verified obsolete v0.1.0 installers & superseded extension release copies to macOS Trash (without emptying Trash).
- [ ] Run `AURIS-2.0-Android.apk` on a physical `arm64-v8a` Android handset on the same trusted LAN and complete live consenting tests on WhatsApp Web / Discord Web / Instagram Direct when accounts/devices are available.

## AURIS 2.0 · Stories, Full-Page Reader & Visual Insights gate passed
- [x] Implement schema v10 (`010.sql`), 8-topic consented recommendation engine with starter fallback, progressive `auris-qwen` Plan+Ch1/Ch2/Ch3 branching, `StoryCoverArt` SVGs, full-page Portal `StoryReader`, persistent story library, SVG Visual Insights, Insights→Stories recommendation flow, and Guardian Family Space shared charts/progress. See [evaluation report](evidence/stories-insights-2.0.md).
- [x] Run final release packaging (`pnpm release`) and macOS DMG + Chrome MV3 verification (`releases/AURIS-2.0-Signature/`); Android device runtime remains open (0 devices attached).

## Browser trials · partial
- [x] Add site-specific outgoing adapters, popup, local model validation, consented Insights and synthetic regression coverage.
- [ ] Verify native Chrome grants, host framework edits, reload and safety with age-eligible consenting test accounts. Review false positives and Gujarati rewrite coverage. See [matrix](BROWSER_PROTECTION.md).

## AURIS 2.0 · foundation gate partial

- [x] Diagnose installed schema mismatch, rebuild and verify packaged recovery, authentication, async local inference, scoped discovery and Chrome controls. See [results](RECOVERY_2.md).
- [ ] Exercise native WKWebView, menu, close, login-item and crash/duplicate scenarios, full Lab checks and authorized Android runtime. Real-site adapters remain unsupported.

## Stage 14 · 13 December 2026 · Reproducible Release Packaging & Verification (PARTIAL — Android Device Runtime Unverified)

- [x] Pin `backend/requirements-sidecar.txt`, eliminate hardcoded temp paths and FAT32 `._*` migration artifacts in `scripts/build-sidecar.mjs`, fix `hub.rs` LaunchAgent target (`Contents/MacOS/auris-app`), and add JNI `-keep` rules in `apps/auris-app/src-tauri/gen/android/app/proguard-rules.pro`.
- [x] Build & verify Chrome MV3 extension before Mac packaging (`wxt zip` + `scripts/bundle-bridge.mjs` -> `releases/AURIS-Bridge.zip` + `releases/AURIS-Bridge/`, `manifest.json` at root, `storage`/`alarms` permissions, strict self-CSP, zero remote scripts/maps/fixtures, real Playwright Chromium unpacked load verified, byte-for-byte parity with `AURIS.app` embedded resource).
- [x] Build pinned `aarch64-apple-darwin` Hub sidecar (`pnpm sidecar`) and unsigned/ad-hoc macOS `arm64` DMG via `CI=true tauri build --bundles dmg --target aarch64-apple-darwin` (`releases/AURIS-macOS-arm64.dmg`); verify DMG mount, clean install outside repo, clean launch auto-starting Hub + Ollama + `auris-qwen` (`POST /v1/analyze` live inference), and onboarding/ZIP download parity.
- [x] Build `arm64-v8a` Android release APK via `tauri android build --apk --target aarch64 --split-per-abi` (APFS stage avoiding FAT32 `._*`), align (`zipalign`), sign with external local test keystore (`~/.android/debug.keystore`), and verify `apksigner`, `aapt2` (`usesCleartextTraffic=false`, `adjustResize`, `ACTION_SEND`), and `dexdump` (`AurisBridge`, `AurisSharedText`) (`releases/AURIS-Android-arm64.apk`).
- [x] Produce `releases/SETUP.md`, `releases/THIRD_PARTY_NOTICES.md`, `releases/release-manifest.json`, `releases/SHA256SUMS` (`shasum -a 256 -c SHA256SUMS` passed), and reproducible `scripts/release.mjs` (`pnpm release`).
- [ ] Verify `releases/AURIS-Android-arm64.apk` runtime on an actual `arm64-v8a` Android device or labelled emulator (0 devices attached; compile/manifest/dex/signature verified only), complete interactive native macOS `WKWebView` UI inspection, and resolve open Stage 11/12/13 gates before competition/distribution sign-off.

## Stage 13 · 13 December 2026 · Visual QA, Responsive, Performance & Accessibility Pass (PENDING TEAM LIGHT/DARK APPROVAL)

- [x] Verify verbatim upstream component parity (`diff -rq -x '._*' references/liquid-glass/src/components/liquid-glass packages/ui/src/components/liquid-glass` = 0 diffs) and production CSS token parity (`--ease-drawer`/`--ease-css` preserved in `:root`; `tokens-comparison.json`: 0 diffs in light & dark).
- [x] Fix responsive, visual, accessibility & branding defects: `AurisSwitch` accessible CSS fallback without WebGL2 (`packages/ui/src/brand/AurisSwitch.tsx`), `.auris-chart` explicit height + numeric/period labels, `GlassDateReel intro={false}` off-fold fix, `.auris main ol` scope so `GlassToaster` shows no decimal numeral, `Create story` `GlassActionButton` contrast across idle/pending/error states, compact/landscape IME `.dock` unfixing + Android `adjustResize` + safe-area padding, `HubPanel` LAN slider text fix, `FamilyPanel` invalid nested button fix, `backend/app/security.py` `OPTIONS` CORS preflight fix on `/v1/family/*/summary` and `/v1/stories/suggest`, and original AURIS Android mipmap + Chrome MV3 extension icons.
- [x] Run automated Stage 13 suite (`pnpm test:stage13`: 40 route audits, 56 screenshots in `docs/evidence/13/`, 0 overflows, 0 console/page errors, WebGL2 singleton context check `<= 4`, idle GPU draws `0`, ResizeObserver balance, theme Sweep timing, real local `auris-qwen` Rewrite `1334 ms` + Story generation `16698 ms` + error recovery, offline error state light/dark) and re-run core checks (`pnpm lint`, `pnpm typecheck`, `pnpm test` 13 passed, `pnpm test:backend` 60 passed, `pnpm build`, `pnpm exec playwright test` 10 passed / 1 skipped, `pnpm test:stage09` passed). Documented comparison & platform separation in [stage13.md](evidence/13/stage13.md) and [DESIGN](DESIGN.md).
- [ ] Obtain explicit team light/dark review/approval of `docs/evidence/13/` evidence and complete native `AURIS.app` (`WKWebView` GPU/resize) and real Android device (`WebView`/IME/safe-area) runtime checks (Stage 11/12 gates remain open).

## Stage 12 · 13 December 2026 · PARTIAL integration review

- [x] Run local synthetic benchmark, browser and Hub integration checks, repair event recording, device scoping and token persistence, and document results in [EVALUATION](EVALUATION.md) and [SECURITY_REVIEW](SECURITY_REVIEW.md).
- [ ] Resolve harmful misses, uncertainty handling, inadequate multilingual coverage and story contradictions using independent development cases. Obtain fluent team ratings on fresh data.
- [ ] Complete Stage 11 device and packaged runtime checks, OS reboot, traffic and persistent storage review, offline advisory and license review. No release gate passed.


> **Statuses (2026-12-12, `docs/DECISIONS.md` D-013):**
> - `SOFTWARE_DEVELOPMENT`: **AUTHORISED BY PROJECT OWNER** (Stages 01–15
>   as an independent, non-competition research, learning and software
>   development project; proceed sequentially whenever the preceding
>   technical acceptance gate has passed).
> - `COMPETITION_ELIGIBILITY`: **PENDING ORGANISER CLARIFICATION**
>   (Doubt-section packet in `docs/SUBMISSION_PACKET.md`, unsubmitted;
>   live-round external AI NOT AUTHORISED).
>
> **Earlier status:** Stages 01–11 implemented. Stage 11 gate is
> **PARTIAL** (backend/sidecar/APK-build verified; Android runtime and
> packaged-macOS checks outstanding — see Stage 11 below).
> Update this file and `docs/HANDOFF.md` after every stage.

## Stage 11 · Tauri shell, frozen Hub sidecar, secure LAN Android client

- [x] Least-privilege Tauri capabilities (`core:default` only); shared
  desktop/Android command builder; macOS `externalBin` sidecar +
  bundled bridge ZIP resources.
- [x] Reproducible arm64 PyInstaller sidecar (`pnpm sidecar`, pinned
  deps, migrations bundled, ad-hoc re-signed after SSD copy; git-ignored
  artifact). Hub lifecycle in Rust: spawn/stop, readiness, port-collision
  surfacing, loopback-only Ollama probe/start, tray status, consent-only
  Launch-at-Login (LaunchAgent), Keychain-held bearer for LAN control.
- [x] Opted-in LAN TLS listener (one private IPv4, port 48732, never
  `0.0.0.0`/UPnP/plaintext), per-install cert + SHA-256 pin, 5-min
  single-use pairing (Mac confirm → one-time phone pickup), per-device
  digest-only credentials (8h sliding, revocable) scoped server-side to
  owner, strict LAN path allowlist (no bridge/register/account-delete/
  LAN-control). Migration `008.sql`.
- [x] Android: Keystore AES-GCM vault + pin-checking TLS client via JNI/
  Kotlin, `usesCleartextTraffic=false` even in debug, `ACTION_SEND`
  share intake only. Debug arm64 APK **built** (on APFS copy — FAT32
  workspace breaks Gradle) and contents verified: `releases/
  AURIS-android-arm64-debug.apk`, SHA-256 `165b9493…9227`.
- [x] Tests: `pnpm test:backend` **53 passed** (9 LAN),
  `pnpm test:stage11` **PASSED (26 checks)** against the real frozen
  sidecar over real TLS (pairing, pin==cert, role separation, allowlist
  denials, revoke-immediate, clean stop); lint/typecheck/unit/build and
  `cargo test` (4 passed/1 ignored) passed 2026-12-13.
- [ ] **Android runtime on a real phone or emulator** (labelled):
  pinned pairing through the phone UI, wrong-fingerprint refusal,
  invalid/revoked token, parent/student separation, connection-loss
  stale state, share intent. No device/emulator available yet →
  **gate PARTIAL with explicit local-only limitation**.
- [x] **Packaged macOS `.app` (observed):** unsigned `AURIS.app` + DMG
  built (`releases/AURIS_0.1.0_aarch64.dmg`); sidecar bundled in
  `Contents/MacOS/`; plain launch does not auto-start hub (by design);
  `--autostart-hub` spawned the bundled sidecar and `/health` ok.
  Interactive WKWebView panel use + Gatekeeper first-run still open.

## Stage 10 · AURIS Stories (educational support, not judgement)

- [x] Neutral server-side suggestion from the student's own consented aggregate counts only (≥5 pattern events in the current Monday-start week; separate from guardian suppression); below threshold / recording-off / mixed → no suggestion, explained plainly; student may pick another topic or decline. No names, transcripts, exact wording, recipients or identifying details in generation input (`{theme, language, grade}` only).
- [x] Live `auris-qwen` structured generation (exactly 3 scenes × 2 choices with distinct consequences, reflection, practical next step; grade 6–8; fictional names/settings; rumour-vs-fact separation; forced apologies / tolerate-abuse rejected; HTML/link injection rejected), token budgets 900 EN / 1600 HI with 110 s story timeout, disconnect cancellation (409), previous story kept on failure.
- [x] Student-approved local storage only (migration 007): save on explicit approval, per-story progress/choices, slide-to-delete, bulk purge removes stories; student-only access (parent/stranger 403/404).
- [x] Guardian opt-in coarse lessons (`share_lessons`, default off): counts + grade only, never titles/choices/content.
- [x] Frontend Stories library + interactive reader with original `GlassActionButton` (real promise, pending/success/error labels) and `sweep` reveal only after validated success (documented fallback preserved); guardian lessons in Family Space. Evidence in [stage10.md](evidence/stage10.md).
- [x] Tests: `pnpm test:backend` 44 passed (8 Stage 10), `pnpm test:stage10` passed (UI generation 15.4 s, branching, approved save, guardian counts, delete, mobile), live API EN/HI generation measured, lint/typecheck/unit/build passed 2026-12-13.
- [ ] Visual sweep animation video not captured headless (fallback path verified); native Tauri WebGL sweep is a Stage 11/14 check. Small-model story quality varies; failures surface honestly.

## Stage 09 · student Insights & guardian Family Space

- [x] Real consented aggregate events (`category`/`outcome`, migration 006): server recording in `/v1/analyze` + signed `/v1/bridge/check`, signed extension choice events via `/v1/bridge/event`; consent checked at ingestion on every path; message text never stored/logged; idempotency compares full canonical event (409 on conflict).
- [x] `GET /v1/insights` (student) + `GET /v1/family/{id}/summary` (linked guardian): timezone-correct day/Monday-week buckets, denominator + 30-day retention, protection status with last seen/change + uncertainty; guardian bucket + complementary-cell suppression <5; guardian safety restricted to insult/exclusion/harassment/threat (never distress).
- [x] Student-only per-link granular sharing flags, student-initiated help requests (withdraw student-only, no auto-post), `DELETE /v1/events/bulk` purge, 30-day retention purge.
- [x] Frontend Insights/Family Space (glass date reel/tabs, chart, 5 s polling, offline/stale states), sharing toggles, help composer, consent/delete explanations; labelled synthetic Chat Lab + evidence screenshots ([stage09.md](evidence/stage09.md)).
- [x] Tests: `pnpm test:backend` 36 passed (9 Stage 09), `pnpm test:lab` passed (real desired-lab flow), `pnpm test:stage09` passed (extension → Insights → guardian + negatives), lint/typecheck/unit/build passed 2026-12-13. Playwright matrix 10 passed / 1 model-gated skipped (see HANDOFF Stage 09).
- [ ] Discord/other sites remain unsupported; `confirmed_sent` = student-confirmed choice, not delivery proof.

## Stage 08 · onboarding, installation & Connections centre

- [x] Desktop onboarding choice (`Continue without extension` vs `Connect Chrome`), standalone operation without extension.
- [x] macOS LaunchServices (`com.google.Chrome`) detection without app inventory or profile access, manual fallback, and honest untested/mobile Chrome labels.
- [x] Verified `AURIS-Bridge.zip` + checksum manifest bundled for web and Tauri (`src-tauri/resources/`), zip-slip-checked safe extraction (Rust + TS), no `.map`/private paths/test credentials, missing-ZIP error handling.
- [x] `GlassActionButton` for ZIP download & connection, `GlassSlideToConfirm` for disconnect, all 7 genuine status indicators (`Not installed / not paired`, `Waiting for approval`, `Paired`, `Active`, `Paused`, `Last seen / unknown`, `Incompatible version`).
- [x] Separate desired setting vs actual granted browser permission, guided browser-gesture prompt, bidirectional signed sync, student-visible guardian visibility & change history.
- [x] Stage 08 positive/negative tests (`pnpm test:stage08`), evidence screenshots/video in [stage08.md](evidence/stage08.md), Rust tests (`cargo test --offline`), backend tests (27), Playwright E2E (10 passed, 1 model-gated skipped), and `pnpm test:bridge`.
- [ ] Verify native Tauri WKWebView dialogs (`Reveal in Finder`, folder chooser, `.app` picker) in packaged DMG (Stages 11/14).

## Stage 07 · synthetic Chat Lab

- [x] Signed student checks through production Qwen analysis, manual edit and undo.
- [x] Incoming opt-in, visibility checks, reversible blur, guidance and teardown.
- [x] [Chrome evidence and failures](evidence/stage07.md) including withdrawal and offline tests.
- [ ] Discord Web unsupported pending eligible consent, terms review and manual live DOM verification. All other sites unsupported.

## Stage 06 · desktop Chrome

- [x] Student confirmation, signed heartbeat, revocation, paused and unknown states.
- [x] WXT ZIP and unpacked output, app download, popup and optional permission controls.
- [x] Chrome for Testing round-trip and negative tests recorded in [handoff](HANDOFF.md).
- [ ] Check native permission dialog and toolbar manually during onboarding validation.
- [ ] Verify packaged Mac ZIP saving during native integration.

## Done in the blocked branch (documentation scaffold only)

- [x] Read `build-kit/README.md`, `TECHFEST-CHECK.md`, and
      `01-foundation.txt` … `15-final-gate.txt` in full (kit found at
      `/Users/vanshpatel/Downloads/build-kit/`).
- [x] Establish approval status: searched the AURIS root, the kit, and
      Downloads/Desktop/Documents — **no genuine organiser approval found**
      (evidence in `docs/COMPLIANCE.md`).
- [x] Read-only environment inventory (`docs/ENVIRONMENT_INVENTORY.md`)
      with exact tool versions and commands.
- [x] Team-authored-development checklist (`docs/TEAM_CHECKLIST.md`).
- [x] Documentation scaffold: `AGENTS.md` + `docs/PRODUCT_SPEC.md`,
      `DESIGN.md`, `ARCHITECTURE.md`, `PRIVACY.md`, `COMPLIANCE.md`,
      `ATTRIBUTIONS.md`, `BOM.md`, `DECISIONS.md`, `TASKS.md`, `HANDOFF.md`
      (plus `ENVIRONMENT_INVENTORY.md` / `TEAM_CHECKLIST.md`).
- [x] Report `BLOCKED_PENDING_APPROVAL` and stop (this stage).
- [x] Second pass (2026-12-12): team re-attached `TECHFEST-CHECK.md` (hash
      unchanged — still no response attached); re-searched for approval
      (still absent); extracted the official SparkX statement read-only
      (J2 pp. 4–5 four requirements, rules pp. 12–13; hashes in
      `docs/COMPLIANCE.md`); prepared `docs/SUBMISSION_PACKET.md`.
      Gate remains blocked — submission itself is a team-account action.

- [x] Model configuration recorded (2026-12-12): existing local GGUF as
      Ollama `auris-qwen` only — no downloads/cloud, weights git-excluded
      (`.gitignore` created) and preserved untouched; portable discovery +
      auto detect/start/import-if-missing/warm-up + genuine readiness
      recorded as authorised-stage requirements (`AGENTS.md` §6.1,
      `docs/DECISIONS.md` D-007). Read-only check: Ollama 0.40.22 present,
      `auris-qwen:latest` registered (ID `d277a5c4ad0b`, pre-existing),
      not loaded; no import/inference/warm-up run by this agent. Gate
      still blocked — configuration is not approval.

## Blocked — team actions required (see TEAM_CHECKLIST.md §A–C)

- [ ] Submit the `TECHFEST-CHECK.md` question via the official Doubt section.
- [ ] Save the real organiser response + round instructions in
      `docs/COMPLIANCE.md`; enforce any narrower terms.
- [ ] Confirm the authoritative six features and J2 requirements from the
      official statement; record in `docs/DECISIONS.md`.
- [ ] Team sign-off acknowledging implementation stays blocked until the
      above are recorded.
- [ ] Human decisions: Ollama/`qwen3:4b` install approval; Android SDK
      root/env + JDK 25 compatibility check; keep large caches off the
      near-full system volume.

## Master recovery (2026-12-12) — Stage 01 preparation DONE

- [x] Official SparkX statement re-verified (hash unchanged); kit blanket
      gate corrected to the three-status model (D-008).
- [x] Local git repo initialised (`main`, no remote); `.gitignore`
      (weights/caches/venv/reference clone excluded).
- [x] pnpm workspace + `pnpm-lock.yaml`: `apps/auris-app` (React 19/Vite/
      TS/Tailwind v4 minimal shell + Tauri 2 skeleton config),
      `apps/auris-bridge` (WXT MV3 skeleton, builds), `apps/chat-lab`
      (labelled placeholder), `packages/ui` + `packages/contracts`
      (placeholders), `backend/` (FastAPI `/health` skeleton),
      `scripts/check-env.mjs` (works) + `release.mjs` (fails clearly),
      `tests/e2e` (Playwright smoke), `releases/` (empty by design).
- [x] Real verification: `pnpm build`, `pnpm typecheck`, `pnpm lint`,
      `pnpm test` (5 packages), `pnpm test:backend` (pytest, 1 passed),
      uvicorn `/health` smoke, Playwright e2e (1 passed) — all run this
      recovery; errors fixed (see HANDOFF). `pnpm release` exits 1
      (Stage 14) by design.
- [x] Liquid Glass cloned+pinned (`7780238…`, MIT); skill reviewed then
      installed project-locally (`.agents/skills/liquid-glass`).
- [x] GGUF verified (SHA unchanged); `auris-qwen` genuine inference +
      structured-JSON tests run — pipeline works, semantic quality poor
      (D-011, Stage 05 owns fixes). No model downloaded/substituted.
- [x] `docs/MASTER_CONFIGURATION.md` created; `AGENTS.md` overrides;
      `AURIS_15_Master_Prompts.md` Stages 01/05/10/11/14 synchronised.
- [x] Local git checkpoint after reviewable work (see HANDOFF for hash);
      no remote push.

## Independent software development stages (Stages 02–15, gated sequentially on technical gates)

Proceed under `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (D-013)
without stopping for missing organiser clarification. Technical, privacy,
security, and attribution gates remain mandatory; `COMPETITION_ELIGIBILITY`
stays pending until genuine organiser clarification is recorded.

- [x] Stage 01: Foundation, governance, pnpm workspace, Liquid Glass pin,
      `auris-qwen` validation (done in recovery above; commit `61803fc`).
- [x] Stage 02: Exact source-derived Liquid Glass visual system (`docs/DESIGN.md`,
      `packages/ui` verbatim install + `@/` alias, local Fontsource OFL-1.1
      fonts, original `sweepFrom`/`sweepPage` theme transition + `TURN`/`PALETTE`,
      AURIS SVG/native icons, dev-only gallery, Playwright screenshots across
      360/390/768/1024/1440/1920 + light/dark + focus + reduced-motion + WebGL
      fallback + Sweep video). **PASSED.**
- [x] Stage 03 shared Tauri/web frontend, signed-out flows, typed service contracts, responsive navigation and Playwright evidence in `docs/evidence/03/`. **PASSED.**
- [ ] Stages 06–15 strictly gated sequentially on preceding technical
      acceptance gates; unrun tests never marked passed.
- [x] (Stage 05 Hub, with `auris-qwen`) Implement portable GGUF discovery
      (no hardcoded developer paths), Ollama detect/start, verify/import-if-
      missing from local Modelfile, launch warm-up, genuine readiness UI +
      bounded-retry recovery. Real inference verified with installed local model.
- [x] Stage 05 student Rewrite, transient input, direction and guidance,
      rejection tests, [synthetic measurements and review](MODEL_EVALUATION.md).
- [ ] Improve coverage on independently reviewed multilingual drafts. Check
      stopped-service start and import in an isolated native installation.

## Stage 04 · 2026-12-12

- [x] Mac loopback Hub, migrations, install key, password hashing, sessions,
      account deletion, consent, family confirmation, sharing and revocation.
- [x] React integration, Mac Keychain storage, role isolation, schema and
      privacy tests, real process restart, backup guide and LAN design.
- [ ] Later stages own device transport, configurable
      retention, packaged WebView checks and launch integration.

## Gate

Stage 01 *technical foundation* gate and Stage 02 *exact source-derived Liquid
Glass visual system* gate are **MET**. Stage 03 signed-out shell gate **MET**.
`SOFTWARE_DEVELOPMENT`: **AUTHORISED BY PROJECT OWNER** — Stage 04 local Hub gate **MET**. Stage 05 local inference gate **MET** with documented quality limits.
`COMPETITION_ELIGIBILITY`: **PENDING ORGANISER CLARIFICATION** (required
before competition submission / Stage 15 competition sign-off).

## Signature refinement (2026-12-13) — COMPLETE (visual only)

- [x] Baseline + after screenshots (light/dark; 320/360/390/768/1024/1280/1440/1920 subsets) in `docs/evidence/signature/`.
- [x] Signature `--sig-*` tokens, layered themes, refined welcome/dashboard/forms/charts/empty states, `AurisArt` motifs, password Show/Hide.
- [x] Lint, typecheck, unit, backend (60), Playwright e2e (10 passed, 1 skipped), Stage 13 (PASSED) green; verbatim glass diff clean.
- [x] No release packaging in this pass (per instruction).


## Signature Motion (2026-12-13) — COMPLETE (no installers)

- [x] Cinematic launch from the original logo paths (1250 ms; 450 ms
      static reduced-motion; click/keyboard skippable; parallel init).
- [x] Real model-readiness mark for every Hub `ModelStatus` state.
- [x] Rewrite tangled→clear thought line on analysing/success/error/
      cancelled/timeout, text always readable.
- [x] Story pending flow art + brand-colour Sweep reveal via supported
      config; chapter enter transitions.
- [x] Family/extension connection arcs only on verified pairing.
- [x] Living paper-plane (one-shot draw + lift), page-enter, chart
      entrance, press/hover microinteractions.
- [x] `tests/motion.mjs` acceptance PASS with screenshots + launch
      video in `docs/evidence/motion/`; lint/typecheck/unit/backend/
      Playwright e2e green; verbatim glass diff clean.

## AURIS 2.0 Responsive Integration & Product Gate (2026-12-14, D-021)

- [x] Baseline vs final visual audit across Welcome, Auth, Today, Rewrite,
      Stories, Full-page Story Reader, Insights, Family Space, Connections,
      Settings, Diagnostics/Hub, Extension Popup, Floating Replace, and
      offline/error states (`docs/evidence/13/` + `docs/evidence/motion/`).
- [x] Laptop layout correction across `1024×768`, `1280×800`, `1366×768`,
      `1440×900`, `1920×1080`, narrow (`320–390 px`), landscape, IME, and
      200% zoom viewports (`shell.css`).
- [x] Non-blocking `LaunchSplash` hydration (`chromeReady` deferral in
      `App.tsx`) verified with smooth SVG concentric arc draw in recorded
      frames (`launch-frame-0500ms.png`, `launch-frame-1100ms.png`).
- [x] Usability, cross-feature & extension polish (`Rewrite.tsx`,
      `Stories.tsx`, `Account.tsx`, `ChromePanel.tsx`, `Insights.tsx`,
      `apps/auris-bridge/entrypoints/popup/`, `messaging.ts`), preserving
      all 40 verbatim upstream Liquid Glass files (`diff -rq` exit 0).
- [x] Automated post-edit suites PASSED: `pnpm lint`, `pnpm typecheck`,
      `pnpm test`, `pnpm build`, `pnpm test:backend` (62 passed),
      `pnpm test:messaging`, `pnpm test:lab`, `pnpm test:bridge`, Playwright
      E2E (11 passed), `tests/stage10.mjs` PASS (24725 ms UI story gen),
      `tests/motion.mjs` PASS (22 screenshots), `tests/stage13.mjs` PASS
      (44 routes, 62 screenshots, 0 console errors, 0 idle rAF/WebGL draws,
      4 persistent shared WebGL2 contexts), Rust `cargo test --offline`
      (5 passed, 1 ignored macOS Keychain test).
- [ ] **Open runtime / hardware checks (reported, not fabricated):**
      `tests/stage08.mjs` steps 1–5 passed, then step 6 timed out at 120 s
      awaiting a human click on Chrome's native `chrome.permissions.request()`
      prompt; `tests/stage09.mjs` (same Chrome gesture dependency) not run
      in this pass; 0 Android devices/emulators attached (`adb devices -l`
      empty); native `WKWebView` interactive UI not scripted; no final
      release installers built per instruction.
