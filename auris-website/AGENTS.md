# AGENTS.md — `auris-website` Autonomous Production Rules

## 1. Isolation & Boundary Rules
- **Workspace boundary:** Work strictly inside `/Volumes/SSD/AURIS /auris-website/`.
- **Parent protection:** Do NOT edit any file outside `auris-website/`: do not modify parent `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/`, `packages/`, `backend/`, `models/`, `releases/`, `scripts/`, `.gitignore`, or parent git config.
- **Read-only inspection:** Parent assets (`apps/auris-app/public/auris-*.svg`, `packages/ui/src/components/liquid-glass/`, `references/liquid-glass/`, `docs/evidence/13/`, `releases/AURIS-2.0-Signature/`) may only be inspected read-only or copied in sanitized form into `auris-website/` with provenance recorded in `ASSET_REGISTER.md` and `/credits`.
- **Independent package resolution:** Use standalone dependency management (`pnpm --ignore-workspace` and standalone `pnpm-lock.yaml`) so `auris-website/` builds cleanly in an isolated copy outside the parent monorepo.
- **No unapproved deploy/push:** Never push to git remotes, upload binaries, or run `vercel --prod` without explicit project-owner instruction.

## 2. Mandatory Reading Order on Resume
Any resuming agent must read before writing code:
1. `AURIS_CINEMATIC_WEBSITE_MASTER_PROMPT.md`
2. `AGENTS.md` (this file)
3. `TASKS.md` (find the oldest eligible incomplete task)
4. `HANDOFF.md` (last checkpoint, changed files, next smallest action)
5. `ART_DIRECTION.md`, `SHOTLIST.md`, `PRODUCT_CLAIMS.md`, `DECISIONS.md`
6. Check parent git status read-only (`git -C "/Volumes/SSD/AURIS " status --short`) to ensure zero unintended edits outside `auris-website/`.

## 3. Non-Negotiable Product & Creative Rules
- **Cinematic exhibition, NOT a landing page:** Single persistent WebGL canvas + `SceneDirector` across 8 connected chambers (`Scene 01`–`Scene 08`). Zero hero-orb + vertical feature-card stacks.
- **Prototype gate (`T08`) first:** Complete and pass the vertical slice (`T07` + `T08`) before building remaining chambers (`T09`–`T14`).
- **Truthfulness & Claims (`PRODUCT_CLAIMS.md`):**
  - Never present prerecorded/deterministic demos as live AI; label interactive demos `"Illustrative demo • not live AI"`.
  - Never bundle `.gguf` weights, private databases, personal logs, or unverified metrics.
  - Never invent download URLs, notarization status, or Android hardware test results.
  - Maintain separation between `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` and `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION`.
- **Liquid Glass fidelity:** Verbatim copy of upstream `bilalgursen/liquid-glass` components (pinned commit `7780238992b64e7938f45a8273a42c84c7e68f1c`, MIT) where used in UI controls; never edit upstream shader internals or claim refraction where compositing does not occur.

## 4. Verification & Ledger Discipline
- **Status tags:** Every task in `TASKS.md` uses only `TODO`, `IN_PROGRESS`, `VERIFIED`, or `BLOCKED`.
- **No fabricated passes:** Only mark `VERIFIED` after running real commands/tests/visual inspections and recording artifact paths, commands, outputs, and remaining limitations.
- **Report format:** `Txx | VERIFIED or BLOCKED | change | evidence | next`.
- **Always update `TASKS.md` and `HANDOFF.md`** immediately after completing each task or material checkpoint.
