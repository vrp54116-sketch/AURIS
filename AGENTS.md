# AURIS — agent rules

> **STATUS: Stage 01 COMPLETE; Stage 02 RESUMING under independent software-development authorisation (2026-12-12 scope clarification, D-013).**
> `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (Stages 01–15 as an
> independent, non-competition research, learning and software development
> project). `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION`.
> Permanent overrides: `docs/MASTER_CONFIGURATION.md` (scope, architecture,
> automatic Hub startup, extension flow, design/responsive/release rules)
> supersedes conflicting kit technical instructions below. See
> `docs/COMPLIANCE.md`, `docs/HANDOFF.md`, and `docs/TEAM_CHECKLIST.md`.

## 1. Two-status authorisation model (2026-12-12 permanent clarification, D-013)

Work in the existing AURIS root, not a nested AURIS folder. Per the
project owner's permanent development scope clarification (2026-12-12,
D-013), two independent statuses are maintained separately and never
conflated:

- **`SOFTWARE_DEVELOPMENT`: `AUTHORISED BY PROJECT OWNER`.** Independent,
  non-competition research, learning, design implementation, technical
  integration, testing, and packaging for Stages 01–15 are authorised
  while organiser clarification remains pending. Proceed sequentially
  from stage to stage whenever the preceding technical acceptance gate
  has passed; do **not** stop or repeatedly request organiser approval
  before independent development stages.
- **`COMPETITION_ELIGIBILITY`: `PENDING ORGANISER CLARIFICATION`.**
  This authorisation does not constitute Techfest organiser approval or
  establish competition submission eligibility. Competition submission
  and participation using the resulting application remain subject to
  official SparkX rules, genuine organiser clarification (Doubt section,
  **PENDING** — packet in `docs/SUBMISSION_PACKET.md`, unsubmitted), and
  team authorship. External AI tools during live rounds remain **NOT
  AUTHORISED** without explicit judge authorisation, and offline-model
  live use remains part of the pending clarification. Never fabricate
  approval, misrepresent authorship, or remove genuine competition
  restrictions.

No genuine organiser approval was found in earlier searches (evidence:
`docs/COMPLIANCE.md`); the 2026-12-12 recovery deliberately did not
search unrelated personal folders. If a genuine organiser reply arrives,
its exact terms — including narrower limits — govern competition
submission and participation.

## 2. Source kit locations

- Kit found at `/Users/vanshpatel/Downloads/build-kit/` (extracted from
  `/Users/vanshpatel/Downloads/AURIS_Build_Kit.zip`). Files read in full:
  `README.md`, `TECHFEST-CHECK.md`, and `01-foundation.txt` through
  `15-final-gate.txt`. SHA-256 hashes are recorded in
  `docs/ATTRIBUTIONS.md`.
- Workspace root for all work: `/Volumes/SSD/AURIS ` (note the trailing
  space in the folder name on this volume). Do not create a nested
  `AURIS/AURIS` folder.

## 3. Fixed decisions (verbatim from build-kit/README.md)

The kit states these fixed decisions verbatim. Later stages must preserve
them unless the recorded organiser approval or a team decision recorded in
`docs/DECISIONS.md` supersedes them:

> - React 19 + TypeScript + Vite + Tailwind v4; Tauri 2 for native shells; WXT MV3 for Chrome; Python 3.10+ FastAPI + SQLite on Mac; Ollama `qwen3:4b` on loopback. No hosted APIs, remote database, paid services or cloud account required for the prototype. Use only local assets.
> - Mac hosts local authentication, inference and event summaries. Android is a client on the same trusted LAN, with authenticated, TLS-pinned transport; remote/internet-wide sync is explicitly out of scope. Without a verified connection, mobile clearly shows offline/stale status. Never expose raw Ollama or a plaintext LAN API. If secure LAN connection cannot be made, ship an honestly labelled local-only Android build or mark release blocked; do not weaken security to pass.
> - Browser coverage: first-party school-chat test site and Discord Web with an age-eligible consenting tester, if actual integration verified; other websites are unsupported until tested. No native chat surveillance; Android manual/share-to-AURIS only. No silent access to browsing, recipient IDs, message history, keylogging, screen capture, credentials or unrelated apps. Child-visible consent and limited shared summaries are required.
> - Visual design: exact upstream palette and interaction physics from pinned Liquid Glass source; original AURIS product layout and branding. Do not clone the upstream site's content, branding, or unrelated sections. No custom AI-themed palette. Actual WebGL/animation capability verified on each platform; CSS/reduced-motion fallback is acceptable and must be stated.
> - Release priorities: stable Mac + Chrome + local AI, then secure Android. Real tests, no fabricated functionality or scores. Fifteen stages are a planning limit, not a guaranteed number of agent messages or successful builds.

Kit goal, verbatim:

> **Goal:** A polished, genuinely functional, local-first KindSpace / KindFilter + NarraSafe prototype, with macOS DMG, Android APK and Chrome MV3 bridge. This kit contains instructions, not a completed application.

## 4. "Six features" — unverified enumeration (do not invent)

Stage 01 of the kit instructs: "Include this pack's six features and fixed
decisions verbatim in the applicable project rules." The kit files read for
this scaffold (`README.md`, `TECHFEST-CHECK.md`, `01-foundation.txt` …
`15-final-gate.txt`) do **not** contain a numbered six-item feature list.
Therefore no six-item list is asserted verbatim here. Capabilities the kit
explicitly describes (see `docs/PRODUCT_SPEC.md` for sources) must be
confirmed by the team against the official SparkX J2 problem statement
(referenced in the kit as J2 p. 4–5; deliverables p. 2; rules p. 12–13)
before implementation. Do not fabricate the enumeration.

## 5. Standing rules for every later stage (from Stage 01)

Every later stage must read these project rules and docs, preserve working
interfaces, use local-only Qwen, avoid hardcoded production answers and fake
stats, implement truthful loading/error/empty/offline states, never collect
private chat logs, and use test fixtures only in explicitly marked test/lab
modes. Keep genuine team contributions and AI-assisted provenance
transparent. Make a local git checkpoint only after reviewable work; no
remote push. Define root scripts for lint, typecheck, tests, builds and
release (initial unavailable targets must fail clearly).

Additional kit constraints that bind all stages:

- Do not delete user work, push remotely, use paid services, or automatically
  approve privileged installs.
- Never run two agents editing the same workspace concurrently; a switching
  agent reads `AGENTS.md`, the docs, and git status first.
- Do not give agents unrestricted system permissions, passwords, payment
  credentials, or permission to disable OS security.
- Do not install arbitrary unreviewed agent skills. The Liquid Glass skill
  (`npx skills add bilalgursen/liquid-glass`) may only be installed after
  reviewing the official skill; if incompatible, copy the official
  documentation into local references and follow it.
- Do not mark an unrun test passed. A BLOCKED or PARTIAL gate is not a pass.
- Update `docs/TASKS.md` and `docs/HANDOFF.md` after every stage.

## 6. Stage 01 preparation state (what exists / what does not)

Exists after the 2026-12-12 recovery (all verified by real commands,
see `docs/HANDOFF.md`): local git repo + `.gitignore`, pnpm workspace +
`pnpm-lock.yaml`, `apps/auris-app` (minimal honest shell; Tauri 2
skeleton config only), `apps/auris-bridge` (WXT MV3 skeleton),
`apps/chat-lab` (labelled placeholder), `packages/ui` +
`packages/contracts` (Stage 01 placeholders — Liquid Glass components
land in Stage 02), `backend/` (FastAPI `/health` skeleton only),
`scripts/` (`check-env` works; `release` fails clearly until Stage 14),
`tests/e2e` (Playwright smoke, passing), `releases/` (empty by design),
pinned `references/liquid-glass` clone (git-excluded; restore via
`references/README.md`), project-local `.agents/skills/liquid-glass`.
Root lint/typecheck/test/build scripts run for real; `release` exits 1.

Does **not** exist yet (Stages 02-15): any Liquid Glass component
integration, app screens beyond the prep shell, accounts/auth, hub
logic, AI rewrite/classify/story code, real pairing/chat adapters,
insights/family logic, native builds (DMG/APK), extension ZIP release,
Hub/auto-startup implementation. Do not describe skeletons as working
features.

## 6.1 Model configuration — `auris-qwen` (team update 2026-12-12; registered + validated 2026-12-12 recovery)

The team directed (2026-12-12) that all AI features use the existing local
model at `models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, registered with Ollama
as **`auris-qwen`**. Recorded observed state (read-only check, this pass —
registration pre-existed the check; this agent ran no import, inference, or
warm-up): Ollama `0.40.22` (`/usr/local/bin/ollama` → `/Applications/Ollama.app`),
`auris-qwen:latest` ID `d277a5c4ad0b` (2.5 GB in `ollama list`), architecture
`qwen3`, 4.0B, `Q4_K_M`, params `temperature 0.4`, `num_ctx 4096`; `ollama ps`
was empty (registered but not loaded at check time). GGUF: 2,497,280,448
bytes, SHA-256 `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc`.
`models/Modelfile` (92 bytes, SHA-256
`be1f930749f84a65579656b9df2b84937e08fef81c2b5e99372826db68f65df8`) uses the
relative `FROM ./Qwen3-4B-Instruct-2507-Q4_K_M.gguf`. Full record:
`docs/ENVIRONMENT_INVENTORY.md` (addendum), `docs/DECISIONS.md` (D-007).

Binding requirements for the authorised implementation (Stage 05/11/14):

- **Only this model.** Do not download another AI model and do not use any
  cloud AI API. All AI features — harmful-language detection and
  classification, multilingual rewriting, story generation, and the model
  classifications feeding behaviour insights (aggregate counts themselves
  are computed deterministically in the backend, never invented by the
  model) — must use `auris-qwen` via the loopback Ollama API through the
  Mac hub. Never expose raw Ollama to browsers/LAN; never simulate AI
  responses; structured-output validation and `think:false` where supported
  (Stage 05) still apply even though `ollama show` lists thinking/tools
  capabilities.
- **Preserve the weights.** Never modify, move, or delete
  `models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf` without explicit team
  instruction. Weights are excluded from git (`.gitignore`: `models/*.gguf`;
  the workspace is not yet a git repository, so nothing is tracked) and
  must not be redistributed in releases unless licence/provenance are
  recorded (currently **unrecorded** — team to supply source + licence;
  see `docs/ATTRIBUTIONS.md`).
- **Portable discovery — no hardcoded developer paths.** The packaged macOS
  app must not depend on developer-specific filesystem paths (no baked-in
  `/Volumes/.../AURIS ` or `/Users/<name>/...`). Discovery (authorised-stage
  implementation): explicit user config/env (e.g. model dir/file and
  Ollama host) → `models/` relative to the executable/repo root → app-bundle
  `Resources/models` → per-user data directory; verify existence/size (and
  digest where available) before use. Relative `FROM` in the Modelfile is
  the pattern to preserve.
- **Automatic detect/start/warm-up on launch.** At launch the app must:
  detect Ollama (binary/app + loopback health), start the user-installed
  service if it is not running (never silently install/download anything,
  never privileged escalation), verify `auris-qwen` is registered and
  import it from the discovered local GGUF/Modelfile only if missing,
  then warm the model up with a real load. Readiness UI must reflect true
  states (not found / not running / registering / loading / ready / error
  with reason + retry) and recover with bounded retries. If Ollama/model
  is unavailable, features degrade honestly — never fake a response.
- **Deviation from kit naming, recorded honestly.** The kit fixed decision
  says Ollama `qwen3:4b`; the team configuration registers the local
  Qwen3-4B-Instruct GGUF (Q4_K_M) as `auris-qwen` (D-007; permanent
  override in `docs/MASTER_CONFIGURATION.md`). Validation 2026-12-12:
  service reachable, registered, genuine inference + structured JSON
  work (~0.8-2.9 s warm) but naive-prompt semantic quality is poor —
  Stage 05 owns prompt/schema/evaluation fixes (D-011). Automatic
  detect/start/import/warm-up *code* (Hub) is Stages 05/11/14 work.

## 7. Kit sources (verbatim from build-kit/README.md)

- Official problem statement: https://techfest.org/media/compiProbStatement/SparkX_Techfest_2026_6bRZw7R.docx_5_compressed.pdf (J2 p. 4–5; required deliverables p. 2; rules p. 12–13)
- Liquid Glass: https://liquidglass.onemorethink.dev/ ; https://github.com/bilalgursen/liquid-glass ; https://liquidglass.onemorethink.dev/docs/ai ; https://liquidglass.onemorethink.dev/docs/sweep ; https://liquidglass.onemorethink.dev/docs/action-button
- Ollama: https://ollama.com/library/qwen3:4b (kit-era library page; project model is local `auris-qwen` per D-007) ; https://docs.ollama.com/capabilities/structured-outputs
- Chrome: https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world ; https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions
- Tauri: https://v2.tauri.app/distribute/ ; https://v2.tauri.app/distribute/dmg/
