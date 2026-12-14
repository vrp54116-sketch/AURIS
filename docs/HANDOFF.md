# Handoff

## 14 December 2026 · AURIS 2.0 Signature (`v2.0.0`) — Final Release Assembled & Verified (Android Device Runtime & Live Third-Party Accounts Open)
Read [FINAL_REPORT.md](../releases/AURIS-2.0-Signature/FINAL_REPORT.md), [PLATFORM_SUPPORT.md](../releases/AURIS-2.0-Signature/PLATFORM_SUPPORT.md), and [DEMO_GUIDE.md](../releases/AURIS-2.0-Signature/DEMO_GUIDE.md). Fixed `apps/auris-app/src-tauri/src/hub.rs` and `tests/native_recovery.py` schema check (`9 -> 10` matching `010.sql`), updated `scripts/release.mjs` for v2.0.0 Signature outputs and frozen-Hub origin isolation (`403` on non-`tauri://localhost` browser origins), and assembled `/Volumes/SSD/AURIS /releases/AURIS-2.0-Signature/` from clean commit `bd395a425c66cde7972f199a63f80ae88a911afa` (`D-022`):
- **Artifacts verified (`shasum -a 256 -c CHECKSUMS.sha256`):** `AURIS-Bridge.zip` (`298,809` B) + `AURIS-Bridge/` (`18` files, Chrome MV3 unpacked load verified), `AURIS-2.0-macOS.dmg` (`22,409,191` B, clean DMG mount/install, auto Hub `schema=10` + Ollama `0.40.22` + `auris-qwen`, live analysis/story/Insights/extension pairing + restart persistence verified; ad-hoc linker-signed, not Apple notarised), and `AURIS-2.0-Android.apk` (`14,002,600` B, `in.auris.app` v`2.0.0`/`2000000`, `arm64-v8a`, `usesCleartextTraffic=false`, `apksigner` v2/v3 verified; **runtime unverified** with `0` ADB devices and `0` emulator AVDs).
- **Suites & evaluations:** `lint`, `typecheck`, `test` (all 5 workspaces), `test:backend` (`62 passed`), `build`, `test:messaging`, `test:bridge`, `test:stage08`, `test:stage10`, `motion`, `test:stage13` (`44` routes, `62` screenshots), Playwright (`10 passed, 1 skipped` + `AURIS_TEST_MODEL=1 account.spec.ts` `2 passed`), `test:stage11` (`29 passed`), `cargo test --locked --offline` (`5 passed, 1 ignored` per target), `tests.restart`, `tests.live_privacy`, `tests/auris2_extension_verify.mjs`, and 20-case live multilingual evaluation (EN `6/6`, HI `4/4`, Hinglish `4/4`, GU `3/4` with 1 FP on reported speech, adversarial/boundary `2/2`) all passed. `tests/stage09.mjs` failed headless at `#site` because `optional_host_permissions` requires a visible Chrome permission dialog.
- **Obsolete cleanup:** Moved 8 verified obsolete v0.1.0 files/directories from `releases/` and `~/Downloads/` to macOS Trash (Trash not emptied); preserved `/Applications/AURIS.app`, `models/`, `apps/auris-bridge/`, and kit files. Competition eligibility remains `PENDING ORGANISER CLARIFICATION`.

## 13 December 2026 · AURIS 2.0 Stories, Reader, Insights & Family Space — Acceptance Gate Passed
Read [the evaluation report](evidence/stories-insights-2.0.md) first. Schema v10 (`010.sql`) preserves existing data, adds SQLite `users.reader_font_size` and v2 branching story persistence (`story_data`, `active_path`, `reading_pct`), and powers the 8-topic consented recommendation engine, progressive local `auris-qwen` generation (`POST /v1/stories/generate` + `/v1/stories/continue`), Portal-based full-page `StoryReader` (`Escape`/Android back, `15–23px`, unglassed prose), topic-specific `StoryCoverArt`, persistent library (`Continue reading` / `Completed stories` / `Saved stories` / slide-to-delete), SVG Visual Insights charts, Insights→Stories handoff, and privacy-preserving Guardian Family Space (`GuardianLessons` + shared KPI/charts + complementary `<5` suppression + help requests). All checks passed after final edits (`diff -rq` UI parity clean, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, 62 backend pytest tests, Stage 13 visual QA `56` captures, Playwright core suite `10 passed / 1 model-gated skipped`, live `auris-qwen` `tests/stage10.mjs` `46.8s`, and synthetic Insights/Family/Portal visual QA). Stopped before release installers as requested; existing out-of-scope `auris-bridge` popup in `tests/stage09.mjs` remains untouched.

## 13 December 2026 · Browser trials, partial
Read the [acceptance matrix](BROWSER_PROTECTION.md) and [Bridge guide](../apps/auris-bridge/README.md). Use the current source Hub with the rebuilt extension. Older packaged Hubs do not return the signed web capability. Do not infer coverage from site recognition. No real accounts verified, no incoming real-site access and no release installers. The previous Lab-only scope is historical.

## 13 December 2026 · AURIS 2.0 foundation, partial

Read [the recovery report](RECOVERY_2.md) first. Installed 0.1.0 has eight migrations against schema nine. Keep the separate 2.0 review build as requested. Never downgrade the database. Packaged recovery, Chrome grant and revocation, and TLS tests passed. Native interactive and device checks remain open. No installer or competition submission.

## 13 December 2026 · Stage 14 Reproducible Release Packaging & Verification (PARTIAL — Android Device Runtime Unverified; Stage 11/12/13 Sign-offs Open)

Stage 14 produced a clean, pinned release build (`pnpm release`, `scripts/release.mjs`) from clean commit `0e2cb0dcec926838c7d5ee590f09e7befa0fd2ff` (`dirty: false`, `version: 0.1.0`) under `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (D-013). `COMPETITION_ELIGIBILITY` remains `PENDING ORGANISER CLARIFICATION`. Stage 11 Android runtime, Stage 12 safety/evaluation/advisory remediation, and Stage 13 team light/dark sign-off remain open.

- **Reproducible release pipeline & pre-build fixes:**
  - Pinned Python sidecar dependencies in `backend/requirements-sidecar.txt` (`fastapi==0.168.0`, `uvicorn==0.56.0`, `pydantic==2.14.4`, `httpx==0.29.0`, plus `pyinstaller==6.16.0`), replaced hardcoded temp path in `scripts/build-sidecar.mjs` with `os.tmpdir()`, filtered FAT32 `._*` AppleDouble files out of sidecar migrations, and verified `arm64` + `codesign --verify --strict` + `otool -L`.
  - Fixed `apps/auris-app/src-tauri/src/hub.rs` Launch-at-Login plist target (`Contents/MacOS/auris-app` matching `CFBundleExecutable`, instead of `Contents/MacOS/AURIS`).
  - Added ProGuard/R8 JNI `-keep` rules for `in.auris.app.AurisBridge` and `in.auris.app.AurisSharedText` in `apps/auris-app/src-tauri/gen/android/app/proguard-rules.pro`.
  - Implemented `scripts/release.mjs` (`pnpm release`): enforces macOS `arm64` host, clean tracked git tree, free ports (`48731`, `48732`, `5173`, `5174`, `4173`), matching versions, required external keystore (`~/.android/debug.keystore` outside repo), and verbatim `packages/ui/src/components/liquid-glass` parity.
- **Built & verified release artifacts (`releases/`):**
  - `releases/AURIS-Bridge.zip` (`205,838` bytes, SHA-256 `c0230de44d87a392bf76fb3314846221d8228e3133428c225ce48339ccb5a880`) & `releases/AURIS-Bridge/` (`13` files, `manifest.json` at root, `version: 0.1.0`, permissions `["storage","alarms"]`, strict `default-src 'self'` CSP with `connect-src http://127.0.0.1:48731`, zero remote scripts/maps/fixtures). Verified real unpacked load in Playwright Chromium (`--load-extension=releases/AURIS-Bridge`, fixed ID `njoigpbnempdikkbjkghnpmoegpffkcp`, service worker active, `popup.html` rendered `Disconnected` with 0 console/page errors and 0 non-loopback requests). Byte-for-byte parity verified across `releases/AURIS-Bridge.zip`, `apps/auris-app/public/AURIS-Bridge.zip`, `apps/auris-app/src-tauri/resources/AURIS-Bridge.zip`, and `AURIS.app/Contents/Resources/resources/AURIS-Bridge.zip`.
  - `releases/AURIS-macOS-arm64.dmg` (`22,065,830` bytes, SHA-256 `70629058c2b7d162ae2b7e4c35f8767a126360febf6fd8bccd6927276ccb6e09`), built via `CI=true tauri build --bundles dmg --target aarch64-apple-darwin` with pinned `aarch64-apple-darwin` sidecar (`apps/auris-app/src-tauri/binaries/auris-hub-aarch64-apple-darwin`, SHA-256 `918fae8bd8afead1753ce1a6242cacd77ea5038b0eaeffe201ec4d35d542c3e6`). **Scope & signing limit:** Apple Silicon (`arm64`) only (not universal), ad-hoc unsigned (no Apple Developer ID / no notarisation), zero `.gguf` weights bundled inside `.app`/DMG. Verified DMG mount (`hdiutil attach`), clean copy install to isolated temp directory, clean launch without dev servers or workspace paths (`HOME` isolated, Ollama stopped beforehand): `AURIS.app` auto-started `auris-hub` (`/health` ok), auto-started `ollama serve` (`0.40.22`), warmed `auris-qwen` (`GET /v1/model` -> `ready`), ran real `POST /v1/analyze` (`category=insult`), and passed Chromium static-`dist` onboarding + `AURIS-Bridge.zip` download SHA-256 parity against the live packaged Hub.
  - `releases/AURIS-Android-arm64.apk` (`13,773,224` bytes, SHA-256 `b23af312b6cf6e9f59e4caa6c8c54157da642873b1b47471ad3ea189cc83404c`), built via `tauri android build --apk --target aarch64 --split-per-abi` (in APFS staging mirror to avoid FAT32 `._*` AppleDouble Gradle errors), `zipalign -p -f 4`, and signed via `apksigner` (v2 + v3 schemes) with `~/.android/debug.keystore` (`CN=Android Debug`, kept outside repo). **Verified static/package checks:** `package='in.auris.app'`, `versionName='0.1.0'`, `versionCode='1000'`, `minSdk=24`, `targetSdk=36`, `lib/arm64-v8a/libauris_app.so` only, `usesCleartextTraffic=false`, `windowSoftInputMode=0x10` (`adjustResize`), `INTERNET` + `ACTION_SEND` `text/plain` only, pinned `https://auris.local:48732` (no emulator localhost / cleartext), and `dexdump` confirmed `AurisBridge`, `PinCheckingTrustManager`, and `AurisSharedText` preserved in `classes.dex`. **Runtime UNVERIFIED:** `adb devices -l` attached count = `0` (no Android device or emulator available).
  - Documentation & checksums in `releases/`: [SETUP.md](../releases/SETUP.md) (clean install, honest Gatekeeper per-app open instructions with no blanket bypass, separate Ollama/`auris-qwen` setup, Chrome Developer mode unpacked load, Android sideload/LAN steps, rollback/uninstall), [THIRD_PARTY_NOTICES.md](../releases/THIRD_PARTY_NOTICES.md), [release-manifest.json](../releases/release-manifest.json), and [SHA256SUMS](../releases/SHA256SUMS) (`shasum -a 256 -c SHA256SUMS` passed 6/6).
- **Pre-release suite results:** `cargo test --locked --offline` passed, `pnpm lint`, `pnpm typecheck`, `pnpm test` (`13` Vitest), `pnpm test:backend` (`60` pytest, 1 deprecation warning) all exited `0` before the final commit `0e2cb0d`.
- **Remaining limitations / non-claims:** Not universal macOS, not Developer ID notarised, not Play Store signed/ready; Android APK device/emulator runtime remains **UNVERIFIED**; interactive macOS `WKWebView` click-through inside the native window was not UI-scripted; Stage 12 safety/evaluation/advisory items and Stage 13 team light/dark review sign-off remain open.

## 13 December 2026 · Stage 13 Visual QA & Responsive Pass (Team Light/Dark Sign-off Pending)

Stage 11 (PARTIAL), Stage 12 (open integration/safety gates), and `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION` remain unchanged. Stage 13 completed visual QA, token/shader parity verification, responsive/a11y/CORS/branding fixes, real local `auris-qwen` benchmark/error-state captures, and full evidence archival in [stage13](evidence/13/stage13.md) and [DESIGN §7](DESIGN.md).

- **Token & shader parity:** Verbatim `packages/ui/src/components/liquid-glass/` unchanged (40 files, 0 diffs). Added `--ease-drawer` and `--ease-css` to `:root` in `packages/ui/src/styles/liquid-glass.css`; `docs/evidence/13/tokens-comparison.json` records `lightDiffs: []` and `darkDiffs: []`.
- **Fixes verified in screenshots & code:** `AurisSwitch` CSS toggle fallback when WebGL2 is missing (`settings-390-webgl-fallback-{light,dark}.png`); `.auris main ol` scoping so `GlassToaster` renders cleanly without `"1."`; `Create story` `GlassActionButton material="clear"` legible across idle/pending/error (`Try again`); `backend/app/security.py` allowing `OPTIONS` preflight on `/v1/family/*/summary` and `/v1/stories/suggest` + `GuardianSpace` error propagation (fixing Family Space summary load + offline/error reporting); `GlassDateReel intro={false}` + framed `.auris-chart-card` with values/labels; 320px `GlassSlideToConfirm size="md"` layout; compact landscape/IME unfixed `.dock` + `adjustResize`; Android mipmap & Chrome MV3 original AURIS icons.
- **Measured Stage 13 evidence (`docs/evidence/13/metrics.json`):** `pnpm test:stage13` passed on macOS arm64 Chromium (SwiftShader WebGL2): `routesChecked: 40`, `screenshots: 56`, `consoleErrors: []`, `activePersistentWebGL2: 4` (0 new contexts across 6 routes, `idleWebGLDraws1s: 0`, `idleRafCalls1s: 0`, `bodySweepCanvasesRemaining: 0`), Sweep `toDark` `3927 ms` (`32.4 fps`) / `toLight` `3596 ms` (`32.1 fps`) under SwiftShader, onboarding `1330 ms`, connection code `278 ms` (`1` request), Qwen Rewrite `1334 ms`, Qwen Story error recovery + generation `16698 ms`.
- **Post-edit core verification:** Verbatim diff = 0; `pnpm lint`, `pnpm typecheck`, `pnpm test` (`13` Vitest passed across 5 workspaces), `pnpm test:backend` (`60` pytest passed, 1 warning), `pnpm build`, `pnpm exec playwright test` (`10` passed, `1` model-gated skipped in `account.spec.ts`), and `pnpm test:stage09` all exited `0`.
- **Open for Stage 13 / release gates:** (1) Team review and explicit approval of light/dark evidence in `docs/evidence/13/`; (2) Native macOS `WKWebView` GPU / resize check on rebuilt `AURIS.app` and Android physical/emulator APK runtime check (Android APK and macOS DMG were not rebuilt in Stage 13); (3) Open Stage 12 safety/evaluation items and Stage 11 packaged checks.

## 13 December 2026 · Stage 12 review, gate open

Stage 11 remains PARTIAL. This is an independent integration and safety review only. No advancement or release. Competition eligibility remains pending. Read [evaluation](EVALUATION.md) and [security review](SECURITY_REVIEW.md) before resuming. Earlier implementation notes below are historical.

- Real local Qwen, 100 frozen synthetic cases, 76 exact provisional labels and three harmful cases marked safe. Four edits offered. Team confirmed independent review is pending. Preserve the holdout and the original outputs.
- Migration 009 invalidates old phone sessions and pending codes to retire plaintext pickup records. Re-pair phones. Use the rebuilt extension with signed sequence numbers. Do not use earlier Stage 11 binaries as evidence for these fixes.
- Mac startup now requests loopback on ordinary launch. Secure LAN remains opt-in. Native runtime, OS reboot, human quality, package and advisory gates remain open. Android debug compilation is separate from phone verification. Keep the tracked Kotlin, manifest and Gradle customizations when regenerating Tauri files.
- Next work is regression verification and safety remediation. Do not tune on the recorded holdout or mark the stage complete.


> **CURRENT STATUS (2026-12-12, D-013 scope clarification):**
> - **`SOFTWARE_DEVELOPMENT`: `AUTHORISED BY PROJECT OWNER`** — Stage 01
>   foundation COMPLETE (`61803fc`); **Stage 02 COMPLETE** under
>   independent, non-competition research, learning and software
>   development scope. Stages 03 and 04 COMPLETE. Stage 05 local inference, Stage 06 desktop Chrome pairing, Stage 07 Chat Lab, Stage 08 onboarding/Connections, Stage 09 Insights/Family Space, and Stage 10 Stories gates passed. **Stage 11: implemented, gate PARTIAL** (see Stage 11 section below + `docs/evidence/stage11.md`). See limitations below.
> - **`COMPETITION_ELIGIBILITY`: `PENDING ORGANISER CLARIFICATION`** —
>   Doubt section PENDING (`docs/SUBMISSION_PACKET.md`, unsubmitted);
>   live-round external AI NOT AUTHORISED.
> Read this file with `AGENTS.md`, `docs/MASTER_CONFIGURATION.md`,
> `docs/COMPLIANCE.md`, `docs/TASKS.md`. Check `git status` before editing;
> never run two agents concurrently. Sections below the recovery record are
> the earlier scaffold passes (history, kept for evidence).

## Stage 11 · 2026-12-13 — PARTIAL (Android runtime + packaged app outstanding)

Tauri 2 macOS shell + frozen Hub sidecar + opted-in secure LAN Android
client. Full detail in [evidence](evidence/stage11.md).

- **Shell/sidecar:** least-privilege capabilities (`core:default` only),
  shared desktop/Android builder (`src/app.rs`, `lib.rs`), PyInstaller
  arm64 sidecar (`pnpm sidecar`, embeddings `app/migrations`, ad-hoc
  re-signed after copy onto the FAT32 SSD — otherwise launch exits 137;
  git-ignored 16 MB artifact, SHA-256 `c8909f19…a7e7`). Rust hub
  lifecycle: spawn/stop/readiness, port-collision surfacing, Ollama
  loopback probe/start only, tray status, consent-only Launch-at-Login
  LaunchAgent, Keychain-held bearer for LAN control commands.
- **LAN security:** loopback always; TLS listener only on opt-in, bound
  to ONE private IPv4:48732 (`auris.local`), per-install cert, SHA-256
  pin verified by the phone before credentials are sent; 5-min
  single-use pairing with Mac confirm of the named account + one-time
  pickup (no unpaired plain login; repeat login rotates an existing
  device credential); per-device digest-only tokens (8h sliding,
  revocable, owner-scoped); strict allowlist (bridge/register/login/
  account-delete/LAN-control rejected, family `/sharing`+`/confirm`
  blocked). Migration `008.sql` (`lan_pairings`, `lan_devices`).
- **Android:** Keystore AES-GCM vault, pin-checking TLS (chain +
  hostname + pin), `usesCleartextTraffic=false` even in debug,
  `ACTION_SEND` only, INTERNET/local-network permissions only. Debug
  arm64 APK **built** — the standard build fails on the FAT32 workspace
  (`._drawable` AppleDouble files), so the generated project was built
  on an APFS copy with the prebuilt `.so` and `rustBuild*` disabled
  there: `releases/AURIS-android-arm64-debug.apk` (30 MB, SHA-256
  `165b9493…9227`, contents verified: native lib, bridge dex symbols,
  cleartext=false, SEND filter). **Not installed anywhere — compile
  verification only.**
- **Verification (observed):** `pnpm test:stage11` **PASSED (26 checks)**
  vs the real frozen sidecar over real TLS (health, pin==cert, claim →
  pending → confirm → pickup, single-use refusal, wrong/no token 401,
  parent/student separation 403/200 per role, allowlist 404s, revoke →
  immediate 401, clean SIGTERM); `pnpm test:backend` **53 passed**;
  lint/typecheck/unit/build passed; `cargo test --offline` 4 passed /
  1 ignored. **Bug found+fixed:** LAN helper nested transactions
  deadlocked (`/v1/lan/devices` 500) — helpers now take the
  request-scoped connection.
- **Packaged macOS (observed):** `tauri build` produced an unsigned
  `AURIS.app` + DMG (`releases/AURIS_0.1.0_aarch64.dmg`, 21 MB, SHA-256
  `1507eb34…3dc1`) with the sidecar in `Contents/MacOS/` and the bridge
  ZIP in Resources. Plain launch starts the window and does not
  auto-start the hub (user starts it via the Hub panel, by design);
  `--autostart-hub` launch (Launch-at-Login path) spawned the bundled
  sidecar and `/health` returned ok. Interactive WKWebView panel use
  and Gatekeeper first-run behaviour not recorded headlessly.
- **Remaining (why PARTIAL):** no Android device/emulator on this Mac —
  phone-UI pinned pairing, wrong-fingerprint, revoked/invalid token,
  offline/stale and share-intent runtime tests still required, labelled
  by device type when run. **Gate: PARTIAL with explicit local-only
  limitation — no security downgrade made.** Competition status unchanged.

## Stage 10 · 2026-12-13

AI-assisted implementation of AURIS Stories: educational support, never judgement or psychological profiling. See [evidence](evidence/stage10.md).

- **Suggestion without fabrication:** `GET /v1/stories/suggest` (student only) derives a neutral topic suggestion server-side from the student's own consented aggregate counts in the current Monday-start week, only when a single pattern reaches 5 events (separate from the guardian suppression threshold). Recording off, below threshold, or mixed patterns → `suggested: null` with a plain explanation; the student may choose any topic or decline. No names, transcripts, exact wording, recipients or identifying details ever enter generation — model input is exactly `{theme, language, grade}`.
- **Live generation + validation:** `POST /v1/stories/generate` (student + explicit consent) uses only local `auris-qwen` via loopback Ollama with structured outputs requiring exactly 3 scenes. Output validation: schema shape, per-choice consequences present and distinct, positional choice-id normalisation, sanitisation (HTML/link injection rejected), banned-content/forced-apology/tolerate-abuse rejection, rumour-vs-fact separation in the prompt. Token budgets 900 (en) / 1600 (hi) with a 110 s story-call timeout; disconnect cancellation → 409; failed creation keeps the previous story; no simulated responses or fake progress. Bugs found by live testing and fixed: 1-scene grammar cap (fixed with a typed 3-tuple schema), Hindi 900-token truncation, model choice-id misspellings (`s2-1cb`).
- **Student-approved storage + guardian privacy:** migration `007.sql` (`stories` table, `links.share_lessons`). Stories persist only on explicit approval; progress/choices saved per story; slide-to-delete; bulk event purge also removes stories; student-only access. Guardians see only opt-in coarse lesson counts (saved/finished, last 30 days) on a per-link `share_lessons` toggle (default off) — never titles, choices, or content.
- **Frontend:** `Stories.tsx` (suggestion card, topic/language selects EN/हिन्दी, genuine readiness gating, interactive branching reader with consequences/reflection/next step, save/discard/delete, saved list) using the original upstream `GlassActionButton` with `onAction` returning the real generation promise (`pendingLabel="Creating story…"`, `successLabel="Story ready"`, `errorLabel="Try again"`) and `sweep={{ from: 'top', change }}` revealing the reader only after validated success, with the documented reduced-motion/no-WebGL fallback still calling `change`. Guardian lesson counts surface in Family Space; a per-link "Story lessons" sharing toggle sits with the other breakdown toggles.
- **Verification (observed):** `pnpm test:backend` **44 passed** (8 new Stage 10 tests); `pnpm test:stage10` **PASSED** (seeded consented aggregates → suggestion, novel-theme UI generation in 15.4 s, branching, approved save, guardian counts without content, slide-delete, mobile 320 px no overflow; labelled synthetic screenshots in `docs/evidence/stage10/`); live API generation measured EN 28.4 s / 19.6 s and HI validated after the budget fix; `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` passed 2026-12-13. The visual sweep animation itself was not captured as video headless (fallback path verified); native Tauri WebGL sweep remains a Stage 11/14 check.
- **Remaining:** small-model story quality varies per generation — every output is schema/safety-validated and failures surface honestly for retry. Next technical stage is 11. Competition status unchanged (`PENDING ORGANISER CLARIFICATION`).

## Stage 09 · 2026-12-13

AI-assisted implementation of student Insights and guardian Family Space from real consented backend events. See [evidence](evidence/stage09.md).

- **Real events, no text:** Migration `006.sql` completes the scaffold: event `category`/`outcome`, per-link `share_outcomes/share_platform/share_direction/share_safety`, `help_requests`, `bridges.event_seq`. Server records consented aggregates in `/v1/analyze` and signed `/v1/bridge/check`; extension choices (`suggestion_accepted` on Use suggestion, `suggestion_dismissed`, student-confirmed `confirmed_sent`) post signed text-free events to `/v1/bridge/event`. Consent is enforced server-side at ingestion on every path; message text never reaches SQLite/logs (asserted in tests). Idempotent replay compares the full canonical event including `category`/`outcome` (409 on key conflict).
- **Summaries:** `GET /v1/insights` (student, unsuppressed) and `GET /v1/family/{link_id}/summary` (linked guardian only, `share_after`-scoped) share `build_summary()`: local-timezone day/Monday-week buckets, explicit denominator, 30-day retention note, protection status (active/paused/unknown/incompatible/never_seen with last seen + last change + uncertainty). Guardian buckets **and** breakdown cells suppress below 5 (complementary suppression — a small cell is never exposed by subtraction); guardian safety allows only insult/exclusion/harassment/threat (never `distress`/`safe`/`uncertain`). Query params allowed only on these GETs; duplicates rejected.
- **Sharing/help/delete:** Student-only per-link granular sharing (`PUT /v1/family/{id}/sharing`); turning recording off clears sharing. Help requests are student-initiated only (`POST/GET /v1/family/help`, student-only withdraw, 30-day retention); distress never auto-posts. `DELETE /v1/events/bulk` purges the student's events + help requests. Retention deletes events/help older than 30 days on transaction.
- **Frontend:** `Insights.tsx` student Insights + guardian Family Space (GlassDateReel, glass tabs, restrained chart, 5 s polling, offline/stale/reconnect states, no-data empty state); per-link sharing toggles + help composer in `Account.tsx`; consent/delete explanations; Chat Lab labelled synthetic.
- **Verification (observed):** `pnpm test:backend` **36 passed** (9 new Stage 09 tests in `backend/tests/test_insights.py`: consent-at-ingestion, idempotency/conflict, text rejection, student+guardian aggregates, two-student isolation, stranger 404, role bypass 403, suppression + flag gating, revoked link/recording, Asia/Kolkata midnight + Monday-week boundary, bad query/duplicate params, help-only-student, purge/retention, analyze-without-text marker absence); `pnpm test:lab` **PASSED** after fixing the harness to follow the real desired-lab product flow (the earlier grant was correctly cleared by beat-sync when `desired_lab` was false — harness bug, documented in evidence); `pnpm test:bridge` PASSED earlier this stage; `pnpm test:stage09` **PASSED** (real extension → live-model checks → student `chat_lab` counts `draft_flagged:1, suggestion_accepted:4, unknown:1` → guardian publishable bucket, negative paths 401/403/404/422, help send/withdraw, revoke 404) with labelled synthetic screenshots in `docs/evidence/stage09/`; `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` PASSED 2026-12-13. Playwright matrix (`pnpm exec playwright test`) **10 passed, 1 skipped** (`AURIS_TEST_MODEL`-gated manual-Qwen test) after fixing `account.spec.ts` to navigate the parent to `#parent/family` (Family Space) rather than `#parent/link` (Manage family) and hardening `GuardianSpace` to refetch links on visibility change.
- **Remaining:** Discord/other sites unsupported; `confirmed_sent` is the student's confirmed choice, not delivery proof. Next technical stage is 10. Competition status unchanged (`PENDING ORGANISER CLARIFICATION`).

## Stage 08 · 2026-12-12

AI-assisted implementation of desktop Chrome onboarding, verified extension packaging, desired-vs-granted permissions, and student transparency. See [evidence](evidence/stage08.md).

- **Onboarding & browser detection:** Added explicit `Continue without extension` vs `Connect Chrome` choice on `#student/chrome` (standalone Rewrite/Stories/Insights work without Chrome). Added macOS LaunchServices (`LSCopyApplicationURLsForBundleIdentifier` for `com.google.Chrome` only) detection in both `apps/auris-app/src-tauri/src/bridge.rs` and `backend/app/bridge.py` (`GET /v1/bridge/environment`), never scanning unrelated apps or reading user browser profiles. Missing/failed detection shows manual selection; Safari/Firefox/Edge/Arc/Brave are labelled `Untested / Unavailable`; mobile Chrome is labelled `Cannot install desktop extension`.
- **Verified ZIP & safe extraction:** `scripts/bundle-bridge.mjs` validates root `manifest.json`, rejects zip-slip entries, symlinks, `.map` files, private paths, and test credentials, checks byte-for-byte parity against `chrome-mv3/`, and writes `AURIS-Bridge.zip` + `AURIS-Bridge.manifest.json` (SHA-256, file count, commit) into both `apps/auris-app/public/` and `apps/auris-app/src-tauri/resources/` (bundled in `tauri.conf.json`). Added zip-slip-checked safe extraction in both Rust (`safe_extract_zip` + Tauri commands `save_extension_zip`, `extract_extension_zip`, `reveal_in_finder`, `open_chrome_extensions`, `select_chrome_app_manually`) and TypeScript (`apps/auris-app/src/bridgeZip.ts`). Missing/corrupt ZIP shows an actionable error with no fake download.
- **UI, status, sync & transparency:** `ChromePanel.tsx` uses upstream `GlassActionButton` for ZIP download and extension connection, `GlassSlideToConfirm` for disconnect/revocation, and all 7 genuine status states (`Not installed / not paired`, `Waiting for approval`, `Paired`, `Active`, `Paused`, `Last seen / unknown`, `Incompatible version`). Hub migration `005.sql` adds `desired_paused`, `desired_lab`, `granted_lab`, `sync_rev`, `acked_sync_rev`, and `bridge_history`. App preferences sync via signed `sync` payloads in `POST /v1/bridge/beat` (`PUT /v1/bridge/{id}/settings`), while browser permissions still require an explicit user click in the Chrome popup (`Allow access`). `GET /v1/bridge/history` surfaces what linked guardians can see (non-punitive) and chronological change history.
- **Verification:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (7 across 5 packages, including `bridgeZip.test.ts`), `pnpm test:backend` (27 passed), `pnpm test:stage08` (clean downloaded ZIP install, root manifest vs wrong folder, missing ZIP 404, missing Chrome, unpaired, pairing expiry, desired-vs-granted sync, stale heartbeat `Last seen / unknown`, incompatible `0.2.0` beat, `Slide to disconnect` revocation, reconnect, Hub offline, screenshots + video), `pnpm exec playwright test` (10 passed, 1 `AURIS_TEST_MODEL` skipped), `pnpm test:bridge`, and `cargo test --offline` (3 passed, 1 ignored Keychain round-trip).
- **Remaining:** Native Tauri WKWebView UI interaction (`Reveal in Finder` and native macOS pickers) awaits Stage 11/14 packaged app testing. Next technical stage is 09. Competition status is unchanged.

## Stage 07 · 2026-12-12

Verified the first-party Chat Lab in desktop Chrome with real auris-qwen.
See [evidence and failures](evidence/stage07.md) and [setup and boundaries](../apps/auris-bridge/README.md).
Restart the Hub for migration 004 and reload the rebuilt unpacked extension.
The signed check endpoint extends the Stage 06 presence-only protocol.
Discord and all other sites are unsupported. No send or reporting integration.
The local site switch disconnects immediately. The Hub rejects revoked devices
at once and idle cards learn about disconnection on a three-second poll.

Root build, lint, typecheck, nine workspace tests, 26 backend tests, both
Chrome renderer modes and the original bridge regression passed. Existing
React act, bundle size, module directive and TestClient warnings remain.
Next technical stage is 08. Competition status is unchanged.

## Stage 06 · 2026-12-12 (historical)

AI-assisted desktop Chrome MV3 bridge. The technical pairing gate passed
with an unpacked production build in a disposable Google Chrome for Testing
160.0.8195.19 profile on Mac. [Installation, tests and threat model](../apps/auris-bridge/README.md).
Run `pnpm bridge:zip` to regenerate the ignored ZIP and unpacked directory.
Root dev/build bundle the archive. Hub migration 003 adds revocable student
devices. Restart the Hub after upgrading. The per-device key only authenticates
presence. There is no page injection, chat analysis or browser access to Ollama.

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (8), `pnpm build` and
  `pnpm test:backend` (25) passed. Existing React act, chunk size and
  Starlette TestClient warnings remain. ZIP integrity and individual file
  contents checked against the unpacked output.
- Ran `node tests/bridge.mjs` after the builds. Real student login in the
  local React UI, ZIP download, popup code entry, matching confirmation,
  unknown before heartbeat, paused by default, absent site access and disabled
  grant while paused, resume, fresh signed heartbeat, stopped MV3 worker
  with in-memory marker lost on reconnect, disconnect, code reuse rejection,
  Hub shutdown and offline pause passed. Synthetic account and isolated DB.
- Backend and worker tests cover origin restrictions, wrong student and
  parent, rate limit, bad proof and acknowledgement, replay and expiry,
  stale presence, revocation, extra payloads, sender and command checks,
  mocked grant removal and alarm dispatch.
- Manual checks remaining for broader onboarding are the toolbar popup,
  native Chrome permission deny/grant/remove dialog and packaged Tauri
  ZIP saving. No site grant or change to the user's profile was made.
  Popup uses documented CSS fallback. Local app link targets port 5173.
  Stage 07 adapters remain separate. No Discord integration claim.

## Stage 05 · 2026-12-12

AI-assisted Hub and Rewrite implementation. [Evaluation and owner review](MODEL_EVALUATION.md)
and [setup](../backend/README.md). The technical gate for local inference,
validated results, unsafe-output rejection, timeout/offline states and
synthetic evidence is met. Stage 06 is next. Multilingual rewrite quality
remains limited. Only English and Hindi edits reached users in evaluation.
Do not claim reliable coverage across languages. No extension required.
Sign in as a student, open Rewrite, enter a draft and select Check locally.
Use in draft is optional. The Mac Hub must be running.

- Ollama 0.40.22, pinned team manifest, actual cold load and real analysis.
  Service start and import paths tested with fixtures only.
- pnpm lint, typecheck, test (6), build, test:backend (22) passed.
  Vite large chunk and Starlette TestClient deprecation warnings remain.
- Two targeted Playwright tests passed with AURIS_TEST_MODEL=1, including
  novel draft replacement and signed-out keyboard/clear checks. The full
  browser matrix and native packaging were not rerun.
- No credentials, user messages, model weights or generated runtime storage
  added to the checkpoint. Human review covers three synthetic pairs only.

## Stage 04 local identity gate PASSED · 2026-12-12

AI-assisted implementation on macOS, Python 3.15.2. Follow
[backend/README.md](../backend/README.md) for setup, endpoints, backups and
tests. Use `pnpm hub:start`, `pnpm dev` in another terminal, then
`pnpm hub:stop`. Hub http://127.0.0.1:48731/v1 and UI http://127.0.0.1:5173.
The previous signed-out-only description is historical. The account adapter
is src/hub.ts in auris-app. Remaining feature services stay disabled.

Create separate local accounts. Use Account to set grade, opt in to recording,
manage family, sign out or delete. Parent creates a code, student reviews,
both confirm the named account using Refresh family between steps. Student
can then share future weekly activity totals per link. No parent switch
while signed in. Browser sessions last in memory until reload or expiry.
The Mac shell saves sessions to Keychain. Production storage lives outside
the repository. Only synthetic fixtures were used in tests.

### Commands and observed results

- `pnpm test:backend` **7 passed in 3.62s**, one Starlette TestClient
  httpx deprecation warning. Covered invalid schemas, Host/origin, limits,
  audience and session expiry, role and unrelated-link denials, code expiry,
  attempts and replay, dual approval, both sides revoking and deleting,
  summary suppression and cutoff, recording withdrawal, retry deduplication,
  immutable records, raw marker and credential absence, migration 1→2,
  rollback and newer-version refusal. Databases isolated per fixture.
- `cd backend && .venv/bin/python -m tests.restart` **passed**. Three real
  foreground Hub launches and socket stops in a disposable home. Registration
  survived restart, logout survived another restart, fresh login succeeded,
  and captured stdout/stderr were empty including rejected input.
- `pnpm build`, `pnpm lint`, `pnpm typecheck` **passed**. Vite chunk warning
  persists. `pnpm test` **6 passed across five packages**.
- `pnpm exec playwright test` **10 passed in 1.4m** in Chromium, including
  a two-context live Hub registration, hash-role isolation, opt-in, pair,
  summary empty state, revoke and sign-out/sign-in flow. Earlier run had
  one mistaken enabled-state assertion for story generation, corrected to
  the original disabled expectation. Reviewed 390px account screenshot.
  Screenshots go to test-results to preserve Stage 03 evidence.
- Mac `cargo check --offline` **passed**. `cargo test --offline -- --ignored`
  **1 passed** for a synthetic Keychain write/read/delete with Keychain
  access. Set CARGO_PROFILE_DEV_DEBUG=0 and use a system-disk target dir
  to avoid SSD AppleDouble ._default.toml. The sandbox alone denied local
  socket binding and Keychain access. Both passed with scoped permissions.

No packaged WKWebView login, Android, LAN, real extension activity or AI
inference was tested in this stage. No automated event retention yet. Stage
05 should implement the async boundary in backend/app/contracts.py using
only local auris-qwen, with no inference inside a database transaction.
See docs/ARCHITECTURE.md for Stage 11. Competition status remains pending.

## Stage 03 shared frontend (2026-12-12)

- AI-assisted implementation in `apps/auris-app/src`. Run `pnpm dev` at the
  workspace root. Tauri uses the same Vite entry and `../dist`. The production
  root is Welcome. Only Vite development exposes `/?gallery`. No fixture
  data, cookies, sign-in tokens or account state are provided by the shell.
- Hash routes use `#student/<page>` or `#parent/<page>`. Both support
  `welcome`, `sign-in`, `create`, `consent`, `link`, `connections`, `settings`,
  `privacy` and `diagnostics`. Student adds `chrome`, `today`, `rewrite`,
  `stories`, `generate`, `insights`, `protection`. Parent adds `family` and
  `family-link`. Unknown or wrong-role paths render Welcome. The role only
  chooses navigation. Never use it for authorization. All pages are signed
  out. Require a verified session and role before fetching private data.
- Review path goes from Create through grade selection (students only),
  consent explanation and optional family invitation to optional Chrome
  setup (students only). Skips open signed-out pages. Grade, acknowledgment,
  topic and draft are screen-local and reset on departure. No consent is
  recorded. Only the upstream theme preference persists (`auris-theme`).
  Rewrite can clear a real draft through a dialog. The toast reports only
  that local change. No destructive account action warrants a slide yet.
- Desktop uses links, tablets a narrow rail, phones a floating radio group
  with arrow keys and accessible names. Main headings take focus on route
  changes except while navigating the segmented controls. Safe-area CSS
  and viewport-fit cover the shared shell.

### Backend boundary for Stage 04 and later

`src/services.ts` declares an asynchronous TypeScript interface. The adapter
is null. These are proposed UI contracts, with no HTTP endpoints implied.

| Controls that need a backend | Input and resolved result |
| --- | --- |
| Sign in, create account, credentials and consent persistence | `signIn({username,password})` and `register({username,password,consent:true,role,...})` resolve to `student` or `parent`. Only students require `grade` as '6', '7' or '8'. Map the visible grade label before submitting. |
| Create or review invitation and link family | `createInvite() → string`, `linkFamily(code:string) → void`. Add authenticated invitation review and explicit approval before enabling linking. |
| Suggestions and library | `rewrite(draft:string) → string`, `stories() → Story[]`, `generate(topic:string) → Story`. Story has string title/text and string[] choices. Wire validated local results to the reader and Sweep reveal before enabling generation. |
| Insights and Family Space | `insights() → Summary`, `family() → Summary[]`. Summary has a period string and categories of label string and numeric count. No charts or invented zeroes without authorized aggregates. |
| Extension export, pairing, protection and site permissions | `exportBridge() → void`, `pairBridge() → void`, `protection() → {heartbeat:string|null,sites:string[]}`. Require verified freshness and explicit Chrome site grants. No browser detection or connection claim. |
| Manage sharing, revoke access, Hub and model readiness | Still need permission, session, readiness and recovery contracts. Display diagnostics only probe WebGL 2, motion preference and local Geist availability with pending, failure and retry feedback. |

### Stage 03 verification

`pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm lint` passed. Vite
warns about the ~602 kB minified main JS chunk. Run `pnpm exec playwright test`
after building. Nine Chromium tests passed including the separate Stage 02
development gallery. The app tests check browser errors, viewport overflow,
control bounds, signed-out routes, keyboard focus, touch, reduced motion,
display failure/retry and both actual Sweep canvases plus persisted themes.
The retry test injects a one-off font probe exception in Playwright only.

`docs/evidence/03/` contains Today in light/dark at widths 320, 360, 390,
768, 1024, 1440 and 1920, landscape 568×320 and 844×390, additional welcome,
creation, rewrite and family views at 390 and 1440, two mid-Sweep frames and
root CSS zoom at 200% on 1280×800. Phone and laptop visual review caught
duplicate select labels and canvas overhang, both fixed. Chromium used
SwiftShader. Native Tauri rendering, physical keyboard insets on phones,
hardware graphics and browser toolbar zoom remain unverified.
Stage 03 shell gate **PASSED**. Stage 04 owns account implementation.

## Stage 02 handoff record (2026-12-12)

- **Governance updates (D-013):** Updated `AGENTS.md`, `docs/MASTER_CONFIGURATION.md`,
  `docs/COMPLIANCE.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/HANDOFF.md`,
  `docs/TEAM_CHECKLIST.md`, and `AURIS_15_Master_Prompts.md` to separate
  `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` from
  `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION`.
- **Upstream inspection & `docs/DESIGN.md`:** Ran `references/liquid-glass`
  (`7780238992b64e7938f45a8273a42c84c7e68f1c`, MIT) locally (`PORT=4175`),
  measured real light/dark computed tokens (`docs/evidence/02/reference/measured-tokens.json`),
  and recorded exact source file/line evidence, radii, typography, shader/spring
  settings, and `TURN`/`PALETTE` theme Sweep values in `docs/DESIGN.md`.
- **Shared UI (`packages/ui`):** Installed `@ui-sdk/core@0.1.0-beta.13` and
  `@ui-sdk/react@0.1.0-beta.13` and copied all 40 files from
  `references/liquid-glass/src/components/liquid-glass/` byte-for-byte into
  `packages/ui/src/components/liquid-glass/` (`diff -rq -x '._*'` clean).
  Added `packages/ui/src/styles/liquid-glass.css`, `packages/ui/src/theme/theme.ts`
  (preserving `sweepFrom`/`sweepPage`, `TURN`, `PALETTE`, OS sync, reduced-motion
  and no-WebGL fallback), and `packages/ui/src/brand/AurisBrand.tsx`.
- **Local fonts & icons:** Bundled `@fontsource/cal-sans`, `@fontsource/geist`,
  and `@fontsource/geist-mono` (`OFL-1.1`) locally with zero external CDN requests;
  exported original AURIS vector SVGs (`apps/auris-app/public/auris-icon.svg`,
  `favicon.svg`, `auris-wordmark.svg`) and native Tauri icon assets
  (`apps/auris-app/src-tauri/icons/{32x32.png,128x128.png,128x128@2x.png,icon.png,icon.icns,icon.ico}`)
  wired in `tauri.conf.json`.
- **Development-only Component Gallery (`apps/auris-app`):** Interactive gallery
  with `GlassTabs`, `GlassButton`, `GlassBadge`, `GlassButtonGroup`, single
  `GlassActionButton` (real Promise success & error states), `GlassSlideToConfirm`,
  `GlassCard` (clear + tinted), `Switch` permission toggle, `Checkbox`,
  `RangeSlider`, `GlassInput` + `GlassInputError`, `GlassSelect`, `GlassDateReel`,
  `GlassDialog`, `GlassPopover`, `GlassToaster`, and Sweep theme toggle; source
  maps enabled in `vite.config.ts` (`dist/assets/*.map`).
- **Evidence (`docs/evidence/02/`):** Light/dark screenshots at `360`, `390`,
  `768`, `1024`, `1440`, `1920` CSS px (zero horizontal overflow), keyboard focus,
  reduced motion, no-WebGL CSS fallback, `theme-sweep.webm`, and side-by-side
  `comparison-side-by-side-{light,dark}.png`.
- **Honest limitations recorded (`docs/DESIGN.md` §6):** Upstream canvas-drawn
  `controls/` (`Switch`, `Checkbox`, `RangeSlider`) render blank when WebGL2 is
  unavailable (no DOM fallback in upstream files), whereas all `GlassLayer`-backed
  components and `turnTheme` have verified CSS fallbacks; `GlassDateReel` waits for
  scroll-into-view (`IntersectionObserver`) before revealing wheels when `intro={true}`;
  Playwright checks used Chromium SwiftShader WebGL2 rather than native macOS WKWebView GPU.

## Master recovery record (2026-12-12) — read this first

Workspace root: `/Volumes/SSD/AURIS ` (trailing space). Existing work
preserved: all prior `docs/` scaffold, `models/` GGUF+Modelfile
(untouched), `AURIS_15_Master_Prompts.md` (synchronised, see below).

Gate correction (D-008): official SparkX statement re-downloaded and
re-verified (193,586 B, SHA-256 `12ea7bc6…cfb30a`, 13 pp.). It restricts
live-round external AI / hardcoded solutions / originality / Doubt
queries / Team ID / ₹5,000 budget — not preparation. Kit blanket gate
superseded for preparation; three statuses in MASTER_CONFIGURATION §1.
No organiser approval claimed; no personal-folder searches this pass.

Built (all verified by real commands this pass):
- Git: `git init -b main` (local only, no remote). `.gitignore` expanded.
- pnpm workspace + lockfile (6 projects): auris-app minimal shell +
  Tauri skeleton, auris-bridge WXT skeleton, chat-lab placeholder,
  ui/contracts placeholders, backend `/health` skeleton, scripts,
  tests/e2e, releases/ (empty).
- Versions: react 19.3.1, vite 6.4.6 (WXT-internal 8.4.2), tailwind 4.3.5,
  TS 5.9.3, vitest 3.2.7, eslint 9.39.5, tauri cli 2.13.0, wxt 0.20.27,
  playwright 1.66.0; backend fastapi 0.168.0/uvicorn 0.56.0/pydantic
  2.14.4/pytest 9.2.0/httpx 0.29.0. pnpm 12 requires `allowBuilds` in
  pnpm-workspace.yaml (esbuild, spawn-sync approved there).
- Liquid Glass: `references/liquid-glass` @ `7780238992b64e7938f45a…`,
  MIT © Bilal Abdullah Gürşen. Skill reviewed, then installed via
  `npx skills add bilalgursen/liquid-glass -y` →
  `.agents/skills/liquid-glass` (identical to repo skill; Snyk MEDIUM
  warning recorded). No components copied into packages/ui (Stage 02).
- Model: GGUF SHA-256 unchanged; Ollama 0.40.22 service up;
  `auris-qwen` registered (`d277a5c4ad0b`, ~2.3 Gi in `~/.ollama`).
  Genuine inference: structured JSON enforced, ~0.8–2.9 s warm, but
  naive-prompt rewrite/classification quality POOR (table in
  ENVIRONMENT_INVENTORY addendum; D-011). Stage 05 owns fixes.

Tests run (real output):
- `pnpm build` PASS (app+chat-lab vite, bridge wxt chrome-mv3, ui/contracts tsc)
- `pnpm typecheck` PASS · `pnpm lint` PASS · `pnpm test` PASS (5 pkgs × 1)
- `pnpm test:backend` PASS (1 passed; starlette httpx2 deprecation warning)
- uvicorn smoke: `GET /health -> {"status":"ok","service":"auris-backend","stage":"01-prep"}`
- Playwright e2e PASS (1 passed; Chromium headless shell in default
  cache — SSD-volume install fails on `__dirlock`, use default path)
- `node scripts/check-env.mjs` OK (ANDROID_HOME WARN only)
- `pnpm release` exits 1 by design (Stage 14)

Errors fixed during recovery: @types/node leakage via base tsconfig →
per-package types; WXT entrypoint-name clash from test inside
`entrypoints/` → moved to `tests/`; bridge implicit-any listener →
`wxt/browser` typed API; missing direct `@eslint/js` deps; AppleDouble
`._*` files on external SSD breaking vitest/eslint/playwright →
excludes added everywhere (KEEP them); React act() async render in
shell test; backend pytest `app` import → pyproject `pythonpath`;
pnpm12 `allowBuilds` (package.json `pnpm` field ignored).

Remaining technical blockers (not prep failures): ANDROID_HOME/JDK 25
compat unverified (Stage 11); Tauri native build unattempted (skeleton
only, Stage 11); Playwright browsers must live in default cache
(system disk ~3.7 Gi free — watch space); model semantic quality (D-011);
GGUF licence/provenance unrecorded (team); system-volume disk caution.

Remaining competition questions: submit/substantiate Doubt packet;
offline-model live use; pre-competition agent-code terms; kit "six
features" vs official four requirements vs frozen six product areas
(MASTER_CONFIGURATION §2) — team to confirm against any reply.

Git checkpoint: see `git log --oneline -2` (local only; no remote push).
Stage 02 is **COMPLETE** under `SOFTWARE_DEVELOPMENT: AUTHORISED BY
PROJECT OWNER` (D-013); Stage 03 is ready when requested. Competition
submission remains subject to the team submitting `docs/SUBMISSION_PACKET.md`
via its own Techfest account and recording the genuine organiser reply in
`docs/COMPLIANCE.md`.


## Where things stand

- Workspace root: `/Volumes/SSD/AURIS ` (trailing space; do not nest
  `AURIS/AURIS`). It was empty and not a git repository at inventory time.
- Kit source: `/Users/vanshpatel/Downloads/build-kit/` (`README.md`,
  `TECHFEST-CHECK.md`, `01-foundation.txt` … `15-final-gate.txt`; hashes in
  `docs/ATTRIBUTIONS.md`). The kit was **not** copied into the root.
- Approval: **absent.** The kit only instructs the team to submit the
  question via the official Doubt section and save the real response.
  Filename/content searches of Downloads, Desktop, Documents, the kit, and
  the AURIS root found no organiser response. Full evidence:
  `docs/COMPLIANCE.md`.

## What was produced (blocked branch only)

Documentation scaffold — no implementation:

- `AGENTS.md` (root rules, verbatim fixed decisions, standing rules)
- `docs/ENVIRONMENT_INVENTORY.md` — read-only inventory. Headlines:
  Apple M4 / macOS 27.2.1 / 16 GB; SSD volume 218 Gi free, system volume
  only 3.4 Gi free; Node v24.22.1, pnpm 12.18.0, Python 3.15.2,
  Rust 1.100.0, Xcode 27.2 + CLT present, Temurin JDK 25.0.5 (compatibility
  unverified), Android SDK/NDK under Homebrew cmdline-tools (env vars
  unset), Chrome 159.0.8154.58 present, **Ollama not installed**.
- `docs/TEAM_CHECKLIST.md` — what the team must do/record, team-authored
  path meanwhile, human-only steps, and the authorised-branch re-run list.
- `docs/PRODUCT_SPEC.md`, `DESIGN.md`, `ARCHITECTURE.md`, `PRIVACY.md`,
  `COMPLIANCE.md`, `ATTRIBUTIONS.md`, `BOM.md`, `DECISIONS.md`,
  `TASKS.md`, `HANDOFF.md` — specification scaffolds with verbatim kit
  decisions and explicit open items. Notable honesty flags: the kit's
  "six features" are **not enumerated verbatim anywhere in the pack**
  (team must confirm from the official J2 statement), and no design token,
  licence, commit, cost, or test result has been invented.

## What was explicitly NOT done

- No pnpm workspace, `apps/`, `packages/`, `backend/`, `scripts/`,
  `tests/`, `releases/`, lockfile, or build output created.
- No clone of `references/liquid-glass`; no skill installed
  (`npx skills add …` not run); no Ollama/model install or download.
- No packages installed, no privileged installs approved, no paid
  services used, no remote push, no git repository initialised, no local
  checkpoint made, no root lint/typecheck/test/build/release scripts
  defined.
- No test or build run; nothing is marked passed.
- No user files deleted or modified outside this scaffold (plus any
  automatic macOS `._*` AppleDouble metadata the filesystem itself creates).

## Second-pass update (2026-12-12, later same day)

- Team re-attached `TECHFEST-CHECK.md`: SHA-256 unchanged
  (`e0fec430…50559`) and still contains no response. Approval re-search:
  still absent. Gate stays `BLOCKED_PENDING_APPROVAL`.
- Official SparkX statement extracted read-only (13 pp., SHA-256
  `12ea7bc6…cfb30a`, temp-space pypdf): J2 has **four** "system should"
  requirements (p. 5) — the kit's "six features" remain unverified, not
  six-by-fiat. Rules pp. 12–13 verified: Team ID registration (max 4),
  ₹5,000 + BOM, original work, no external AI tools in live rounds unless
  explicitly authorized, hardcoded passes penalised, queries only via the
  portal Doubt section. Findings recorded in `docs/COMPLIANCE.md`,
  `docs/PRODUCT_SPEC.md`, `docs/DECISIONS.md` (D-006).
- `docs/SUBMISSION_PACKET.md` prepared (exact question text + team steps).
  It has **not** been submitted — that needs the team's own registered
  Techfest account; never share credentials with an agent.
- **Concurrent external change noticed:** at 15:28–15:32 a `models/`
  directory appeared in the root containing
  `Qwen3-4B-Instruct-2507-Q4_K_M.gguf` (2,497,280,448 bytes) and a
  4-line `Modelfile` (`FROM ./Qwen3-4B-Instruct-2507-Q4_K_M.gguf`,
  temperature 0.4, num_ctx 4096). This was **not** created by this agent
  pass and was left untouched. Its source/licence are unrecorded, Ollama
  was not installed at inventory time, and nothing imported or ran it.
  Team: record provenance/licence before any use; note the kit rule —
  never run two agents editing this workspace concurrently.

## Third-pass update (2026-12-12, later) — `auris-qwen` model configuration

- Team directed: use only the existing local GGUF
  (`models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, SHA-256
  `8cdb57…82641fc`, 2,497,280,448 bytes) registered as Ollama
  `auris-qwen`; no other download, no cloud API; preserve the file;
  git-exclude weights (`.gitignore` created: `models/*.gguf` — workspace
  is not yet a git repo, so nothing is tracked); portable discovery, no
  hardcoded developer paths; automatic detect/start/import-if-missing/
  warm-up with genuine readiness + error recovery; never simulate AI.
- Read-only verification (no import/inference/start/warm-up by this
  agent): Ollama 0.40.22 present; `auris-qwen:latest` already registered
  (ID `d277a5c4ad0b`, Q4_K_M, temp 0.4 / num_ctx 4096 per Modelfile);
  `ollama ps` empty at check (not loaded). Requirements recorded in
  `AGENTS.md` §6.1, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`,
  `docs/PRIVACY.md`, `docs/DECISIONS.md` D-007, `docs/ATTRIBUTIONS.md`,
  `docs/BOM.md`, `docs/COMPLIANCE.md`, `docs/TEAM_CHECKLIST.md`,
  `docs/ENVIRONMENT_INVENTORY.md` addendum. **User said "PROJECT_SPEC.md";
  this project's spec file is `docs/PRODUCT_SPEC.md`** (updated there; no
  duplicate created).
- Open: GGUF source/licence unrecorded (team to supply). Deviation from
  kit naming (`qwen3:4b` → `auris-qwen`) recorded honestly, subject to
  organiser terms. **Gate unchanged: still `BLOCKED_PENDING_APPROVAL`** —
  team model direction is not organiser approval, and no launch/import/
  warm-up/readiness implementation exists yet.

## Next stage

1. **Team:** complete `docs/TEAM_CHECKLIST.md` §A — submit the Doubt-section
   question, save the real response and round rules in
   `docs/COMPLIANCE.md`, confirm the six features from the official
   statement, and sign off. Enforce any narrower terms over the kit.
2. **Only then:** re-run Stage 01's authorised branch from scratch
   (`docs/TASKS.md` checklist): workspace, pinned lockfiles, smallest
   honest shell, baseline builds, pinned Liquid Glass clone with
   provenance, clearly-failing placeholder scripts, local checkpoint only
   after reviewable work.
3. Stages 02–15 remain strictly sequential and gated; update
   `docs/TASKS.md` + this file after every stage. Never use coding agents
   in a live round without explicit judge authorisation.

## Gate statement

Stage 01 authorised gate (working baseline shell + reproducible install):
**NOT MET — BLOCKED_PENDING_APPROVAL.** Unresolved prerequisites: organiser
approval, six-feature confirmation, Ollama + `qwen3:4b` (human approval),
Android env/JDK compatibility verification, system-volume disk caution.

## Signature refinement addendum (2026-12-13)

Visual-only pass (D-016). Pre-change checkpoint: clean tree at `5c153d3`.
Changed: `liquid-glass.css` (additive `--sig-*`), `shell.css`,
`App.tsx` Flight facets + empty-state art hooks, `Stories.tsx`,
`Insights.tsx`, `Account.tsx` password visibility, `AurisArt.tsx` (new),
extension popup/lab colours, `index.ts` export. Upstream core tokens,
`TURN`/`PALETTE`/`BAR`, logo/wordmark/type and all backend/AI/auth behaviour
unchanged; `auris-qwen` untouched. Verified: lint/typecheck/unit/backend/e2e
green, Stage 13 PASSED (40 routes, token parity `[]`), contrast >=5.1:1 for
secondary text in both themes. Evidence: `docs/evidence/signature/`.
Next: owner review of before/after captures; no packaging until directed.


## Signature Motion — 2026-12-13 (COMPLETE, no release installers)

Cinematic motion system implemented additively over the completed
Signature refinement (see D-017, DESIGN.md "Signature Motion").
`packages/ui/src/brand/AurisMotion.tsx` adds `LaunchLogo` (exact
`AurisMark` geometry), `ModelReadinessMark`, `ThoughtLine`,
`ConnectArcs`, `StoryFlowArt`, `useReducedMotion`; wired into App
launch splash, Rewrite readiness/thought line, Stories pending/reveal,
Account family + ChromePanel pairing, Insights chart entrance, and
shell page/press/flight motion. Verbatim Liquid Glass untouched.

Verification (all real, this pass): `pnpm lint`, `typecheck`, `test`
(contracts 1, chat-lab 1, ui 3, bridge 4, app 5), `test:backend`
(60 passed), `pnpm build`, Playwright e2e shell+app (9 passed) and
account incl. real-Qwen manual check (2 passed, `AURIS_TEST_MODEL=1`),
plus `tests/motion.mjs` PASS against a disposable Hub with genuine
local `auris-qwen`: launch mid/end frames + `launch-light.webm`,
dark/light, 320/360/390/1280/1920, reduced-motion static splash,
rewrite analysing/success/error(503)/cancelled, story generating
(pending art) → revealed ("Check Before Sharing") → chapter 1, theme
Sweep mid-band with persisted flip, family connected arcs, insights
chart. Evidence: `docs/evidence/motion/` (+ `metrics.json`).

Honest notes: headless SwiftShader splash-timing measurements vary
(±1 s; screenshot latency inflates the reduced-motion sample) — budgets
are enforced by construction and unit tests (`LAUNCH_MS`,
`LAUNCH_STATIC_MS`). Launch→welcome is a crossfade, not FLIP.
Signed-out launch readiness is truthful-idle (model route needs a
student session). One root-cause fix during QA: ThoughtLine phase-key
remount orphaned its IntersectionObserver, pausing the success draw;
fixed with a callback-ref observer and the phase key moved to an inner
group. Readiness copy changed to `Local model · AI ready · auris-qwen`
(e2e/stage13 assertions updated accordingly). Stage 13 full rerun not
repeated this pass; its readiness assertions were updated and the
equivalent flows pass via e2e + motion harness.

## AURIS 2.0 Responsive Integration & Product Gate — 2026-12-14 (D-021)

Comprehensive UI/UX integration, laptop layout fix, LaunchLogo paint fix,
usability polish, and cross-feature verification across `@auris/app`,
`@auris/ui`, and `@auris/bridge` (with no release packaging generated).

### Key Changes
- **Laptop & responsive layout (`apps/auris-app/src/shell.css`):** Fixed
  116–190 px sidebar-to-content gap by removing `margin: auto` on `.auris
  main`, using `grid-template-columns: clamp(200px, 16vw, 228px) minmax(0, 1fr)`
  with `gap: clamp(24px, 2.5vw, 36px)`, left-aligned `main` (`max-width:
  1040px`), compact header (`71 px`), fluid display heading, KPI baseline
  alignment, dark-mode disabled chapter pill legibility, fullscreen reader
  entrance animation, and 2-column laptop grids (`Today`, `Rewrite`,
  `Settings`, `Connections`, `Story` selectors).
- **Launch & motion (`apps/auris-app/src/App.tsx`, `AurisMotion.tsx`,
  `liquid-glass.css`):** Added `chromeReady` 620 ms WebGL2 mount deferral
  (cancelled on immediate dismiss / reduced motion) while session restore &
  Hub readiness run in parallel on mount, restoring smooth 60 fps SVG
  `auris-draw` strokes on `LaunchSplash`. Added `key`s to morphing
  `GlassButton`s in `Rewrite.tsx` to fix `<GlassSwap>` crossfade text
  smear, and converted Rewrite direction toggles to `GlassTabs`.
- **Usability & Extension consistency (`ChromePanel.tsx`, `Insights.tsx`,
  `Account.tsx`, `Stories.tsx`, `apps/auris-bridge`):** Moved SHA-256 /
  extension-ID details into `<details class="auris-tech-details">`; added
  actionable Hub retry + Hub status actions on offline cards; updated
  extension popup (`--sig-*` tokens, explicit `Allow access` guidance) and
  Floating Replace capsule (`AurisMark` SVG + Midnight theme).
- **Test alignment (`tests/stage13.mjs`, `tests/stage08.mjs`,
  `tests/motion.mjs`):** Added `1280×800` & `1366×768` laptop assertions
  (`railGap <= 48 px`), aligned status/alert selectors, and synced the
  `Digital responsibility` topic selector.

### Post-Edit Verification (all executed after final code edit)
- `diff -rq -x '._*' references/liquid-glass/src/components/liquid-glass packages/ui/src/components/liquid-glass`: exit 0 (40 files byte-identical).
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`: all exited 0.
- `pnpm test:backend`: `62 passed` (1 Starlette deprecation warning).
- `pnpm test:messaging`, `pnpm test:lab`, `pnpm test:bridge`: exited 0.
- `AURIS_TEST_MODEL=1 pnpm exec playwright test tests/e2e/account.spec.ts tests/e2e/app.spec.ts tests/e2e/shell.spec.ts --workers=1 --timeout=120000`: `11 passed`.
- `node tests/stage10.mjs`: PASS (`story generated (UI) in 24725ms`, explicit save & Guardian shared lesson count verified).
- `AURIS_MOTION_SKIP_BUILD=1 node tests/motion.mjs`: PASS (`22` screenshots + `launch-light.webm`; `arcDashoffset: "0.67302px"`, `splashCanvases: 0`).
- `node tests/stage13.mjs`: PASS (`routesChecked: 44`, `screenshots: 62`, `activePersistentWebGL2: 4`, `0` console errors, `0` idle rAF/WebGL draws, `rewriteMs: 1322`, `storyGenerateMs: 21985`).
- `cargo test --offline` (`apps/auris-app/src-tauri`): `5 passed; 0 failed; 1 ignored` (Keychain item test).

### Open Blockers / Deferred Items
1. **Interactive Chrome host permission tests:** `node tests/stage08.mjs`
   passed steps 1–5 (ZIP parity, standalone mode, clean install, missing ZIP
   error, pairing expiry) then timed out at 120 s on step 6 (`#site`
   `chrome.permissions.request()` prompt awaits an interactive Chrome user
   click); `node tests/stage09.mjs` shares that native browser gesture
   requirement and was not run unattended.
2. **Device / native runtime gaps:** `adb devices -l` listed 0 attached
   Android devices (`emulator` not installed), so mobile Android layouts were
   verified in responsive Chromium (`320–390 px`, landscape, `390×420` IME)
   and Rust tests rather than an APK on hardware; macOS `WKWebView` runtime
   UI was not interactively scripted.
3. **Final release installers:** Deliberately skipped per instruction ("Do
   not generate final release artifacts yet").
