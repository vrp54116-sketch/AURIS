# Architecture

## 2.0 implementation

[Recovery and transport details](RECOVERY_2.md) supersede the historical stage plans below. The macOS shell supervises the owned frozen Hub. Database readiness gates authentication independently of model warm-up. Chrome protection requires a signed paired device, per-device master and site settings, and a separate optional browser grant.

## Stage 04 implementation and native transport

The [Mac Hub guide](../backend/README.md) supersedes the original planning
notes below for identity, migrations and storage. The local service listens
only on 127.0.0.1:48731. React uses a bearer in memory. Mac Tauri stores a
restorable session in Keychain, with a fixed service per build mode. A URL
can select a signed-out tour only. A verified profile controls authenticated
navigation. Family membership, role and sharing are evaluated in the same
SQLite transaction as each protected operation. The [Stage 05 analyzer](MODEL_EVALUATION.md) authenticates before and after inference and holds no database lock during generation.

Stage 11 must use a separate, explicitly enabled trusted-LAN listener with
a visible interface choice and stop control. Bind a selected private address
only after provisioning a per-install TLS identity and showing its public
key fingerprint on the Mac. Bootstrap Android in person using a short-lived
single-use QR challenge with the pin and require confirmation on both
devices. Verify the pin before sending credentials. Issue distinct expiring,
revocable device credentials scoped to an account and device, backed by
Android Keystore. A family link never grants device access. Restrict the
LAN API to authenticated mobile operations. No raw Ollama, HTTP fallback,
port forwarding, wildcard bind or automatic trust of changed pins. On
disconnect or pin mismatch mark data offline or stale and require fresh
pairing for identity changes. Android remains manual/share-only. Until
tested, there is no LAN mode or Android token implementation.

## Historical Stage 01 plan

## Intended stack (fixed decisions, verbatim from build-kit/README.md)

> - React 19 + TypeScript + Vite + Tailwind v4; Tauri 2 for native shells; WXT MV3 for Chrome; Python 3.10+ FastAPI + SQLite on Mac; Ollama `qwen3:4b` on loopback. No hosted APIs, remote database, paid services or cloud account required for the prototype. Use only local assets.
> - Mac hosts local authentication, inference and event summaries. Android is a client on the same trusted LAN, with authenticated, TLS-pinned transport; remote/internet-wide sync is explicitly out of scope. Without a verified connection, mobile clearly shows offline/stale status. Never expose raw Ollama or a plaintext LAN API. If secure LAN connection cannot be made, ship an honestly labelled local-only Android build or mark release blocked; do not weaken security to pass.
> - Release priorities: stable Mac + Chrome + local AI, then secure Android. Real tests, no fabricated functionality or scores. Fifteen stages are a planning limit, not a guaranteed number of agent messages or successful builds.

## Planned workspace layout (Stage 01 — NOT created)

```
AURIS/                      <- existing root /Volumes/SSD/AURIS  (not nested)
  AGENTS.md                 <- created (this scaffold)
  docs/                     <- created (this scaffold)
  apps/
    auris-app/              <- PLANNED: React 19/Vite/TS/Tailwind v4 + Tauri 2
    auris-bridge/           <- PLANNED: WXT MV3 Chrome extension
    chat-lab/               <- PLANNED: first-party synthetic school chat (lab-labelled)
  packages/
    ui/                     <- PLANNED: shared Liquid Glass UI package
    contracts/              <- PLANNED: shared typed API contracts
  backend/                  <- PLANNED: Python FastAPI + SQLite local hub (Mac)
  models/                   <- EXISTS (team-provided): Qwen3-4B GGUF + Modelfile;
                               *.gguf git-excluded via .gitignore, never modified
  references/
    liquid-glass/           <- PLANNED: pinned clone (commit/license recorded)
  scripts/ tests/ releases/ <- PLANNED
```

Rules for the authorised stage: compatible pinned versions and lockfiles;
exclude nested git/cache/build artifacts while preserving reproducible fetch
instructions; root scripts for lint, typecheck, tests, builds, and release
where unavailable targets fail clearly; local git checkpoint only after
reviewable work, no remote push.

## Intended runtime topology (from Stages 04–06, 11 — specification only)

- **Mac hub (FastAPI/SQLite):** loopback by default; local student/parent
  accounts (Argon2id-equivalent hashing), expiring/revocable sessions,
  explicit consent, one-time expiring family pairing codes; append-only
  aggregate events only (platform category, direction, result, time,
  consent state) — never raw messages, recipient identities, URLs, history,
  or keylogs. No production logging of message text; secrets redacted.
- **Local inference (Ollama `auris-qwen` on loopback, team config
  2026-12-12):** hub calls the loopback Ollama API only — never browsers/
  LAN, never cloud, never another downloaded model. `auris-qwen` is the
  team's existing `models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf` (SHA-256 in
  `docs/PRODUCT_SPEC.md`) registered via the local Modelfile; structured-
  output schemas validated server-side (`think:false` where supported);
  analysed text is transient/untrusted input, discarded after the request;
  truthful offline/uncertain states; AI responses are never simulated.
  **Launch lifecycle (authorised-stage implementation, Stages 05/11):**
  portable discovery (explicit user config/env → `models/` beside
  executable/repo → bundle `Resources/models` → user data dir; no
  hardcoded developer paths; verify size/digest) → detect Ollama
  binary/app + health → start the user-installed service if down (no
  silent install/download, no privilege escalation) → verify `auris-qwen`
  registered, import from discovered GGUF/Modelfile only if missing →
  real warm-up load → readiness surfaced truthfully (not found / not
  running / registering / loading / ready / error+retry, bounded retries).
  Weights excluded from git and from release packages unless
  licence/provenance recorded; the packaged app must run without any
  developer-machine path.
- **Chrome bridge (WXT MV3):** authenticated loopback endpoints, allowlisted
  extension origin, per-install revocable scoped token, challenge-response
  pairing with short-lived codes, rate limits and replay prevention; minimal
  declared permissions; no remote code, secrets, or scraping in the content
  script. Connected = authenticated handshake + current heartbeat only.
- **Android:** same-LAN client over authenticated, TLS-pinned HTTPS after
  fingerprint verification; tokens in Keystore-backed storage; Mac must be
  running on the same network; offline/stale shown honestly; manual /
  share-to-AURIS only — no Accessibility Service, SMS/notification reading,
  or background collection. If secure LAN cannot be made: honestly labelled
  local-only build or release blocked. Never weaken security to pass.

## Invariants for every later stage

Preserve working interfaces; local-only Qwen; no hardcoded production
answers or fake stats; truthful loading/error/empty/offline states; never
collect private chat logs; test fixtures only in explicitly marked test/lab
modes; transparent provenance (team vs AI-assisted vs library code); update
`docs/TASKS.md` and `docs/HANDOFF.md` after every stage.

## Recovery addendum (2026-12-12)

Stage 01 preparation layout now exists (see `docs/HANDOFF.md` for the
verified inventory): pnpm workspace + lockfile, minimal `auris-app`
shell (Tauri skeleton config only), WXT `auris-bridge` skeleton,
labelled `chat-lab` placeholder, placeholder `ui`/`contracts`
packages, FastAPI `/health` backend skeleton, `references/liquid-glass`
pinned clone, Playwright e2e smoke. Everything beyond skeletons
(Hub auto-startup §8 of MASTER_CONFIGURATION, extension ZIP flow,
auth/AI/features, native builds) remains Stages 02-15 work. AppleDouble
(`._*`) artefacts from the external SSD volume are excluded in
vitest/eslint/wxt configs and `.gitignore` — keep those excludes.
