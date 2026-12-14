# Decisions (scaffold)

> **Status: scaffold only — `BLOCKED_PENDING_APPROVAL`.** Fixed kit decisions
> are quoted verbatim below. Project decisions are appended with date and
> rationale; nothing here authorises implementation.

## Fixed decisions (verbatim, build-kit/README.md)

> - React 19 + TypeScript + Vite + Tailwind v4; Tauri 2 for native shells; WXT MV3 for Chrome; Python 3.10+ FastAPI + SQLite on Mac; Ollama `qwen3:4b` on loopback. No hosted APIs, remote database, paid services or cloud account required for the prototype. Use only local assets.
> - Mac hosts local authentication, inference and event summaries. Android is a client on the same trusted LAN, with authenticated, TLS-pinned transport; remote/internet-wide sync is explicitly out of scope. Without a verified connection, mobile clearly shows offline/stale status. Never expose raw Ollama or a plaintext LAN API. If secure LAN connection cannot be made, ship an honestly labelled local-only Android build or mark release blocked; do not weaken security to pass.
> - Browser coverage: first-party school-chat test site and Discord Web with an age-eligible consenting tester, if actual integration verified; other websites are unsupported until tested. No native chat surveillance; Android manual/share-to-AURIS only. No silent access to browsing, recipient IDs, message history, keylogging, screen capture, credentials or unrelated apps. Child-visible consent and limited shared summaries are required.
> - Visual design: exact upstream palette and interaction physics from pinned Liquid Glass source; original AURIS product layout and branding. Do not clone the upstream site's content, branding, or unrelated sections. No custom AI-themed palette. Actual WebGL/animation capability verified on each platform; CSS/reduced-motion fallback is acceptable and must be stated.
> - Release priorities: stable Mac + Chrome + local AI, then secure Android. Real tests, no fabricated functionality or scores. Fifteen stages are a planning limit, not a guaranteed number of agent messages or successful builds.

Kit goal, verbatim:

> **Goal:** A polished, genuinely functional, local-first KindSpace / KindFilter + NarraSafe prototype, with macOS DMG, Android APK and Chrome MV3 bridge. This kit contains instructions, not a completed application.

## Decision log

| ID | Date | Decision | Rationale / source |
|---|---|---|---|
| D-001 | 2026-12-12 | **Gate is BLOCKED_PENDING_APPROVAL.** No competition implementation, workspace, clone, skill install, model install, or build was produced. Only a read-only environment inventory, a team checklist, and this documentation scaffold were created. | Stage 01 approval gate; no genuine organiser approval found (see `docs/COMPLIANCE.md` evidence). |
| D-002 | 2026-12-12 | **Six-feature enumeration is unverified.** No numbered six-item list is asserted. The kit files contain no such list; the team must confirm it from the official SparkX J2 statement before implementation. | Full-text search of kit files; Stage 01's "six features" phrase has no verbatim referent in the pack (see `AGENTS.md` §4, `docs/PRODUCT_SPEC.md`). |
| D-003 | 2026-12-12 | **No git repository initialised, no checkpoint made.** The AURIS root was not a git repo; the blocked branch permits only inventory/checklist/scaffold, and a checkpoint is specified for reviewable implementation work. | Stage 01 blocked branch; "local git checkpoint only after reviewable work". Team to decide repo initialisation with the authorised branch. |
| D-004 | 2026-12-12 | **No root scripts defined.** Lint/typecheck/test/build/release scripts belong to the authorised Stage 01; when defined, initially unavailable targets must fail clearly. | Blocked branch scope. |
| D-005 | 2026-12-12 | **JDK 25, Python 3.15, Android SDK-under-Homebrew flagged as unverified compatibility**, not as blockers requiring installs. No installs/downgrades performed or approved. | `docs/ENVIRONMENT_INVENTORY.md`; privileged installs require human approval. |
| D-006 | 2026-12-12 | **Official statement verified; "six" still unverified.** J2 p. 5 lists four "system should" requirements; rules pp. 12–13 require Team ID registration, Doubt-section queries, ₹5,000 BOM, original work, no live-round external AI without explicit judge authorisation. Pre-competition agent-written code remains unsettled — question prepared in `docs/SUBMISSION_PACKET.md`, not yet submitted. | Read-only extraction (SHA-256 in `docs/COMPLIANCE.md`); `TECHFEST-CHECK.md` re-attachment contained no response. |

| D-007 | 2026-12-12 | **Model configuration: local GGUF as `auris-qwen`, no downloads/cloud.** All AI features use the team's existing `models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf` registered in Ollama as `auris-qwen` (observed: ID `d277a5c4ad0b`, Q4_K_M; SHA-256 `8cdb57…82641fc`). Weights preserved untouched and git-excluded; packaged app must use portable discovery (no hardcoded developer paths) with automatic detect/start/import-if-missing/warm-up and genuine readiness/recovery; AI responses never simulated. This names the kit's local Qwen (`qwen3:4b` in fixed decisions) as the team's local GGUF registration — a team decision subject to organiser terms; it does not lift the approval gate and no launch/import code exists yet. | Team update 2026-12-12; read-only verification in `docs/ENVIRONMENT_INVENTORY.md` addendum. Model source/licence still unrecorded — team to supply. |

## Open decisions (team, before/at authorised Stage 01)

1. Organiser approval terms (tools permitted, degree of agent-written code,
   disclosures, live-round and offline-model limits) — see
   `docs/COMPLIANCE.md`.
2. Authoritative six-feature list from the official J2 statement.
3. Kit-proposed defaults to confirm or amend: 30-day event retention
   (Stage 09), language coverage actually tested (Stages 05/12), Discord
   Web in/out of scope (Stage 07), Android secure-LAN vs local-only outcome
   (Stage 11).
4. Android SDK root/env configuration and JDK compatibility on this
   machine; Ollama install + `qwen3:4b` pull (human approval, disk on SSD).
5. Repo initialisation and first local checkpoint timing (after reviewable
   authorised work only; no remote push).

| D-008 | 2026-12-12 | **Approval-gate correction (three separate statuses).** Kit's blanket prep ban replaced by: preparation AUTHORISED BY PROJECT OWNER; organiser clarification PENDING; submission eligibility NOT YET CONFIRMED; live-round external AI NOT AUTHORISED. Competition implementation stays subject to official rules + genuine clarification + team authorship. | Owner master recovery instruction; official statement re-verification (`docs/COMPLIANCE.md` addendum). |
| D-009 | 2026-12-12 | **Stage 01 preparation foundation built.** Local git repo (`main`), pnpm monorepo with lockfile (`apps/auris-app` minimal honest shell + Tauri 2 skeleton, `apps/auris-bridge` WXT MV3 skeleton, `apps/chat-lab` labelled placeholder, `packages/ui` + `packages/contracts` placeholders, `backend/` FastAPI `/health` skeleton, `scripts/`, `tests/e2e`, `releases/` empty). All builds/typecheck/lint/unit+backend+e2e tests run for real (results in `docs/HANDOFF.md`). No competition features implemented; Stage 02 not started. | Owner instruction §3/§14; verified command output this recovery. |
| D-010 | 2026-12-12 | **Liquid Glass pinned + skill installed.** Clone `references/liquid-glass` @ `7780238992b64e7938f45a8273a42c84c7e68f1c` (MIT). Skill reviewed (`SKILL.md`: install verbatim, never re-implement/edit) then installed project-locally via `npx skills add bilalgursen/liquid-glass -y` → `.agents/skills/liquid-glass` (identical to repo `skills/liquid-glass/`; lock commit matches). Skills CLI displayed a Snyk MEDIUM warning — recorded in `docs/ATTRIBUTIONS.md`; skill content is instructions/references only. | Owner instruction §5; clone/install output this recovery. |
| D-011 | 2026-12-12 | **Model validation: pipeline PASS, semantic quality NOT YET ADEQUATE.** `auris-qwen` registered (ID `d277a5c4ad0b`), genuine inference + schema-enforced JSON work (~0.8–2.9 s warm), but naive-prompt rewrites were poor (apology/deflection, meaning drift, Gujarati unchanged) and first structured classification erred. Stage 05 must do real prompt/schema/evaluation work; no quality claim is made from Stage 01. | Genuine inference tests this recovery (`docs/ENVIRONMENT_INVENTORY.md` addendum). |
| D-012 | 2026-12-12 | **Product scope frozen** to the six areas in `docs/MASTER_CONFIGURATION.md` §2 (Rewrite, Shield, Insights, Stories, Family Space, Connections), target ₹0 additional spend. No unrelated features. | Owner instruction §6. |
| D-013 | 2026-12-12 | **Permanent Development Scope Clarification (two independent statuses).** Maintain `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (independent non-competition research, learning, software development, technical integration, testing, packaging across Stages 01–15) separately from `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION`. Pending competition clarification no longer blocks Stages 02–15 when the preceding technical acceptance gate has passed. Does not constitute organiser approval or competition submission eligibility; all technical, privacy, security, attribution, provenance, and live-round competition restrictions remain in full force. | Project-owner scope clarification (2026-12-12). |
| D-014 | 2026-12-12 | Stage 04 uses loopback 48731, salted scrypt (N=2^17, r=8, p=1), eight-hour opaque origin-bound sessions and Mac Keychain. Recording starts off. Both members confirm within ten minutes of claim. Student shares only future per-link UTC weekly activity totals with at least five events. No retrospective sharing or automatic retention decision. | Stage 04 implementation choices, backend/README.md and HANDOFF.md. |

## D-015 · 13 December 2026 · Integration review

Stage 11 and Stage 12 remain partial. Invalidate legacy phone credentials on schema 9 upgrade because their pickup tokens could persist in plaintext. Require a fresh pairing. Bind new device operations to the Mac account. Bind browser choices to signed check sequences and current site consent. Retain original synthetic results without post-hoc prompt tuning. Team review pending. D-013 remains in force.

## D-016 · 2026-12-13 · AURIS Signature visual refinement (additive brand layer)

Owner-directed premium refinement preserving the logo, wordmark, Cal Sans/Geist
type, paper-plane artwork, layout and genuine upstream Liquid Glass engine
(40 files byte-identical; `diff -rq` clean). Upstream core colour tokens
(`--background`, `--foreground`, `--brand #3291ff`, Sweep `TURN`/`PALETTE`,
`BAR`) stay verbatim so glass optics and the Stage 13 token-parity gate are
untouched; Signature is an additive `--sig-*` semantic layer in
`packages/ui/src/styles/liquid-glass.css` derived from the existing logo
anchors (Carbon `#08090b`, Graphite `#15171c`, Titanium `#262c36`, Silver
`#a8b0bd`, Porcelain `#f4f4f5`, Signature Blue `#4e8ff7`, Electric `#3291ff`
= upstream `--brand`, Glacier `#aecfff`, Deep Midnight `#0c121a`) with OKLCH
equivalents documented inline. Paper-plane geometry unchanged; facet tones
only (Glacier/Electric/Deep). New decorative `AurisArt` motifs (rewrite,
stories, insights, family, connections, privacy, model, empty) are original
SVG, `aria-hidden`, no external assets. No auth/DB/AI/backend/security changes.
Evidence: `docs/evidence/signature/{before,after}/` (light+dark, 320-1920px).


## D-017 · 2026-12-13 · Signature cinematic motion system

Additive original motion layer (`LaunchLogo`, `ModelReadinessMark`,
`ThoughtLine`, `ConnectArcs`, `StoryFlowArt`, `useReducedMotion`) in
`packages/ui/src/brand/AurisMotion.tsx`; upstream Liquid Glass files
unchanged (diff clean). Launch uses the exact `AurisMark` paths,
1250 ms budget (450 ms static under reduced motion), dismissible, and
never waits on model init (restore/polling run in parallel). Readiness
and all success motions bind only to genuine Hub/promise/pairing
outcomes; no fake progress or delays. Story reveal passes brand
`colors` through the supported Sweep config only. Performance: SVG/CSS
only, no new rAF loops or WebGL surfaces, pause off-screen/hidden.
Evidence + harness: `tests/motion.mjs`, `docs/evidence/motion/`.
No release installers built in this pass.


## D-018 · 13 December 2026 · 2.0 foundation recovery

Owner requested Hub recovery and eight candidate discovery integrations. Keep the existing architecture, local weights and design. Separate installation detection, website identification, authorization and active adapter status. Only the synthetic Lab has an authorized adapter. The owner selected a separate review app. [Evidence and remaining tests](RECOVERY_2.md). D-013 remains in force.

## D-019 · 13 December 2026 · Per-site browser trials

The owner's messaging integration request extends D-018 for independent controlled testing. WhatsApp Web, Discord Web and Instagram Direct receive separate optional grants and outgoing adapters. Lab approval never enables a messaging site. No live-account verification or incoming access is implied. Other candidates remain discovery only. D-013 and the competition boundary remain unchanged. See [acceptance matrix](BROWSER_PROTECTION.md).

## D-020 · 13 December 2026 · AURIS 2.0 Stories, Full-Page Reader & Visual Insights

Upgraded Stories, Insights, and Guardian Family Space under independent development authorisation (D-013), keeping `auris-qwen` strictly local on loopback Ollama and keeping all Liquid Glass components byte-identical to upstream. Added schema v10 (`010.sql`) storing SQLite `users.reader_font_size` (preserving the single `auris-theme` `localStorage` boundary) and all 8 primary recommendation topics plus v2 branching nodes (`story_data`, `active_path`, `reading_pct`). Replaced monolithic story calls with Plan+Ch1 followed by progressive on-demand `POST /v1/stories/continue` branching, topic-specific SVG `StoryCoverArt`, Portal-based fullscreen `StoryReader`, and data-driven SVG Insights/Guardian Family charts without inventing statistics or exposing raw conversations or story contents. Evaluation and limits are recorded in [Stories & Insights evaluation](evidence/stories-insights-2.0.md). No release installers generated at this gate.

## D-021 · 14 December 2026 · AURIS 2.0 Responsive Integration, Motion & Extension Alignment

Corrected laptop workspace proportions (`apps/auris-app/src/shell.css`) by left-aligning `<main>` (`max-width: 1040px`) next to a `200–228 px` `.rail` with `24–36 px` gutter and 2-column card/form grids across `1024×768` through `1440×900+`, compacting header height (`71 px`), and moving technical metadata (SHA-256/extension IDs) into collapsible `<details>` while keeping actionable Hub/Chrome recovery actions on offline cards. Fixed `LaunchLogo` main-thread `auris-draw` contention on initial load (`App.tsx`: `chromeReady` 620 ms WebGL2 deferral or immediate on dismissal/reduced motion; Hub polling still runs immediately in parallel) and eliminated `GlassButton` `<GlassSwap>` label smears in `Rewrite.tsx` with explicit React keys. Aligned `apps/auris-bridge` popup (`--sig-*` tokens, actionable permission notice) and Floating Replace shadow-DOM capsule (`AurisMark` SVG + Midnight surface). Verbatim Liquid Glass files remain byte-identical; no release installers generated in this pass.

## D-022 · 14 December 2026 · AURIS 2.0 Signature Release Packaging & Verification

Fixed the native Hub readiness check (`apps/auris-app/src-tauri/src/hub.rs`) and `tests/native_recovery.py` from `schema == 9` to `schema == 10` to match migration `010.sql`, and updated `scripts/release.mjs` to emit the single versioned release bundle `releases/AURIS-2.0-Signature/` (`AURIS-2.0-macOS.dmg`, `AURIS-2.0-Android.apk`, `AURIS-Bridge.zip`, `AURIS-Bridge/`, `SETUP.md`, `PLATFORM_SUPPORT.md`, `DEMO_GUIDE.md`, `FINAL_REPORT.md`, `THIRD_PARTY_NOTICES.md`, `release-manifest.json`, `CHECKSUMS.sha256`) while verifying frozen-Hub origin isolation (`403` on non-`tauri://localhost` browser origins). Moved verified obsolete v0.1.0 installers/copies to macOS Trash only after replacement build and verification completed (preserving `/Applications/AURIS.app`, GGUF weights, and active dev workspaces). Recorded honest macOS ad-hoc signing limits, Android zero-device runtime status, synthetic-DOM third-party adapter scope, and pending competition eligibility.
