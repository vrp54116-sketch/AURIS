# Handoff

> **CURRENT STATUS (2026-12-12, D-013 scope clarification):**
> - **`SOFTWARE_DEVELOPMENT`: `AUTHORISED BY PROJECT OWNER`** — Stage 01
>   foundation COMPLETE (`61803fc`); **Stage 02 COMPLETE** under
>   independent, non-competition research, learning and software
>   development scope. Stage 03 is ready next (do not auto-start without
>   user prompt).
> - **`COMPETITION_ELIGIBILITY`: `PENDING ORGANISER CLARIFICATION`** —
>   Doubt section PENDING (`docs/SUBMISSION_PACKET.md`, unsubmitted);
>   live-round external AI NOT AUTHORISED.
> Read this file with `AGENTS.md`, `docs/MASTER_CONFIGURATION.md`,
> `docs/COMPLIANCE.md`, `docs/TASKS.md`. Check `git status` before editing;
> never run two agents concurrently. Sections below the recovery record are
> the earlier scaffold passes (history, kept for evidence).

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
