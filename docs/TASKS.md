# Tasks (scaffold)

> **Stage 01 preparation: COMPLETE (2026-12-12 master recovery).**
> Competition implementation has NOT started: organiser clarification is
> PENDING and submission eligibility NOT YET CONFIRMED (D-008). Stage 02
> has NOT been started. Update this file and `docs/HANDOFF.md` after
> every stage.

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

## Competition implementation branch — NOT started (pending clarification)

Do not run agent-led competition implementation until genuine organiser
clarification is recorded and team authorship terms are clear.

- [x] ~~Inspect existing files + git status; create pnpm workspace~~
      (done in recovery above)
      (`apps/auris-app`, `apps/auris-bridge`, `apps/chat-lab`,
      `packages/ui`, `packages/contracts`, `backend/`, `scripts/`,
      `docs/`, `tests/`, `releases/`) with pinned versions + lockfiles.
- [x] ~~Build smallest honest shell; run baseline builds; define root
      scripts~~ (done in recovery above; `release` fails clearly).
- [x] ~~Clone Liquid Glass into `references/liquid-glass`; record commit,
      licence, provenance; review official skill before installing~~
      (done in recovery above).
- [x] ~~Local git checkpoint after reviewable work only; no remote push.~~
      (done in recovery above).
- [ ] Stages 02–15 strictly gated in order; unrun tests never marked passed.
- [ ] (Stage 05/11, with `auris-qwen`) Implement portable GGUF discovery
      (no hardcoded developer paths), Ollama detect/start, verify/import-if-
      missing from local Modelfile, launch warm-up, genuine readiness UI +
      bounded-retry recovery; verify with real offline inference only then.

## Gate

Stage 01 *preparation* gate ("working baseline web shell and
reproducible dependency install") is **MET** for preparation. The
*competition-implementation* gate remains **PENDING organiser
clarification** — that is not a technical failure and must not be
reported as one. Stage 02 readiness: **AUTHORISATION_PENDING**.
