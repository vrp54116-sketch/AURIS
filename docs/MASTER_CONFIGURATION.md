# AURIS — permanent master configuration

> **Authority:** Project-owner master recovery instruction, 2026-12-12.
> This document (plus `AGENTS.md`) overrides conflicting technical
> instructions in the original 15-prompt kit
> (`AURIS_15_Master_Prompts.md`). It does **not** override actual
> competition rules in the official SparkX statement, and it does not
> fabricate organiser approval. Where a later pasted prompt conflicts
> with this document, this document wins for technical configuration;
> the official statement + any genuine organiser reply win for
> competition eligibility.

## 1. Independent statuses (never conflate them — D-013)

| Status | Value (2026-12-12) | Meaning |
|---|---|---|
| `SOFTWARE_DEVELOPMENT` | **AUTHORISED BY PROJECT OWNER** | Independent, non-competition research, learning, design implementation, technical integration, testing, and packaging across Stages 01–15. Pending competition clarification must not block ordinary software development; proceed sequentially whenever the preceding stage's technical acceptance gate has passed. |
| `COMPETITION_ELIGIBILITY` | **PENDING ORGANISER CLARIFICATION** | Question prepared in `docs/SUBMISSION_PACKET.md`; not submitted (team Techfest account action). No genuine organiser approval is recorded. Competition submission and participation using the resulting application remain subject to actual official rules, genuine organiser reply, and team authorship. |
| External AI tools during live rounds | **NOT AUTHORISED** | Official statement p.12 Rule 4: prohibited unless explicitly authorised by judges. Offline model use live also remains part of the pending clarification. |

Official statement verified (13 pp., SHA-256
`12ea7bc6af5eb459657e8daedf8053989c5beaa6847ab9500f4b0ba7d0cfb30a`):
original work (p.12 R4), no hardcoded test-passing solutions (p.13 R5),
queries only via Doubt section (p.13 R6), Team ID registration max 4
(p.12), budget ≤ ₹5,000 + BOM (p.12), J2 four "system should"
requirements (p.5). The statement does **not** impose the kit's blanket
ban on pre-competition environment preparation — that gate was a kit
precaution and is corrected here. It also does **not** settle
pre-competition agent-written code; that stays PENDING above.

## 2. Frozen product scope (no additions without a recorded decision)

Product: **AURIS** — KindFilter AI + personalised educational
storytelling under SparkX J2 KindSpace. Additional budget target **₹0**
(cap ₹5,000).

| Area | Frozen scope (summary; detail in `docs/PRODUCT_SPEC.md`) |
|---|---|
| AURIS Rewrite | Context-aware harmful-language detection; real multilingual (EN/HI/Hinglish/Gujarati) generative rewrite preserving legitimate intent; harmless jokes/disagreement/boundaries recognised; one-click replacement in supported interfaces (Stage 05/07). |
| AURIS Shield | Detection of hurtful incoming messages on supported sites; optional reversible blur; respectful reply suggestions; reporting/trusted-adult guidance; no hidden surveillance (Stage 07). |
| AURIS Insights | Real consented-event statistics only (no fabricated analytics/personality labels); drafts vs dismissed vs confirmed-sent kept distinct (Stage 09). |
| AURIS Stories | Local-model personalised educational stories from consented aggregates; grade-appropriate; interactive choices; fictional characters; upstream GlassActionButton + Sweep reveal (Stage 10). |
| AURIS Family Space | Separate student/parent roles; standard grade selection at onboarding; verified family pairing; privacy-preserving parent dashboard; weekly insights; no routine emails, no private chat archives/recipient IDs/passwords; consent/revocation/deletion (Stages 04/09). |
| AURIS Connections | Browser detection; explicit extension install guidance; bundled extension ZIP save; authenticated pairing; per-site permissions by explicit user action; accurate connected/paused/disconnected/revoked/unknown status; device management; no universal native-monitoring claims (Stages 06/08). |

## 3. Architecture (fixed)

React 19 + TypeScript + Vite + Tailwind CSS v4; original Liquid Glass
components (`packages/ui`, verbatim upstream files); Tauri 2 native;
WXT Chrome MV3 bridge; Python FastAPI + SQLite Mac hub; Ollama
**`auris-qwen`** on loopback only (existing
`models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf` — never download another
model, never cloud inference, never commit weights). Mac hosts backend/
DB/inference. Android is a same-LAN client of the Mac hub (no on-device
Qwen in this version) and must show honest offline/stale status when the
Mac is unavailable. Testing: Vitest + Playwright + Pytest. pnpm
workspaces; local Git only (no remote push without permission).

## 4. Automatic macOS startup (mandatory Stages 05/11/14)

Opening `AURIS.app` must, without Terminal/manual commands: initialise
the bundled backend → detect Ollama → start the user-installed service
if available → verify `auris-qwen` registration → discover the GGUF
portably if unregistered (config/env → `models/` beside exe/repo →
bundle `Resources/models` → user data dir; no hardcoded developer
paths) → import locally only if missing (with confirmation where
required) → warm up with genuine inference → show true readiness
states → enable AI only when ready → reconnect authorised
extension/Android devices. **AURIS Hub:** lightweight background service
with menu-bar status (start/stop Hub, backend/Ollama/model/device/
extension status, optional Launch-at-Login only with explicit consent,
optional continued operation after window close). No silent installs,
downloads, or privilege escalation at any point.

## 5. Extension installation (mandatory Stages 06/08/14)

Mac app owns accounts/permissions/settings/analytics/family. Flow:
sign in → Connect Browser → detect supported desktop browsers → explain
permissions → Add Browser Extension (app saves bundled
`AURIS-Bridge.zip`) → user extracts, opens `chrome://extensions`,
enables Developer mode, Load unpacked → Connect Extension → authenticated
pairing + verified heartbeat → user approves site permissions in
Chrome by explicit gesture → accurate protection status. Bundle the
real ZIP inside the final macOS app. Chrome security is never bypassed.
Missing heartbeat/closed browser = unknown, never "suspicious".

## 6. Design rules (non-negotiable, all stages)

Exact upstream Liquid Glass light/dark palettes and physics (pinned
clone in `references/liquid-glass/`, commit in
`docs/ATTRIBUTIONS.md`); upstream components verbatim, customised only
via documented props/`className`/`--glass-tint`; theme switch reuses
upstream Sweep (`sweepFrom`/`sweepPage`, TURN settings); Generate
Story uses the genuine promise-driven `GlassActionButton` wired to real
generation with loading/success/error states; completed story revealed
via upstream Sweep. No generic CSS-blur imitations, invented palettes,
> **Signature addendum (2026-12-13, D-016):** an additive `--sig-*` brand layer
> derived from the existing logo anchors sits over the verbatim upstream core;
> upstream tokens, Sweep palette and glass files remain byte-identical.
> **Responsive integration addendum (2026-12-14, D-021):** laptop workspace
> proportions (`200–228 px` rail, `24–36 px` gutter, `1040 px` left-aligned
> `<main>`), non-blocking splash hydration, collapsible diagnostics, and
> extension popup/Replace alignment; release installers remain deferred.
gradients (except upstream effects), emoji icons, fake metrics, or
decorative clutter. Legible reading surfaces/charts; verified WebGL
with documented fallback; real screenshots, no unsupported visual
claims. Stage 02 is **not** implemented by the Stage 01 recovery.

## 7. Responsive requirements (Stages 03/13 verify)

320 / 360 / 390 / 768 / 1024 / 1440 / 1920 px, phones/tablets/laptops/
desktops, resize, touch, safe areas, virtual keyboard, keyboard
navigation, contrast, reduced motion. Adaptive mobile nav ↔ desktop
sidebar without losing functionality; no identical-rendering claims
without per-platform tests.

## 8. Release deliverables (Stages 14/15, genuine artifacts only)

`AURIS-macOS.dmg`, `AURIS-Android.apk`, `AURIS-Bridge.zip` + unpacked
extension dir, `SETUP.md`, `FINAL_REPORT.md`, licence/attribution docs,
actual AI evaluation + security/privacy test results, compliance docs.
DMG runs independent of dev servers; APK installs + connects securely
to Mac hub; extension loads via Chrome Developer mode. Unsigned/
unnotarised limits disclosed accurately. Empty/renamed placeholders
are failures, not artifacts.

## 9. Agent execution rules (all agents, all stages)

Inspect before editing; preserve working code; execute real commands
and inspect results; fix genuine errors; run relevant tests; inspect
real screenshots for UI; verify actual AI responses; never fabricate
passes, buttons, analytics, or responses; never hardcode production AI
answers; never weaken security/privacy to pass; never delete the model;
local Git checkpoints after reviewable work; update `docs/TASKS.md`,
`docs/HANDOFF.md`, `docs/DECISIONS.md` and relevant docs each stage so
agent switching never repeats completed work. Human action only where
genuinely required (browser permission gestures, pairing confirmations,
device checks, organiser submission).
