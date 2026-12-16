# AURIS

> *Say it better, still say it. Kindness, checked locally.*

AURIS is a **local-first prototype** that helps students communicate more
kindly in school chats: it checks a draft on the student's own Mac before
sending, suggests a calmer rewrite that keeps the same meaning, and never
sends anything itself. Everything runs locally — no hosted AI, no cloud
database, no message ever leaves the home network.

This repository contains the full AURIS system: the macOS app, the Chrome
extension, the Android client, the local Hub backend, the test chat lab,
and the standalone presentation website.

---

## The six product areas

1. **Rewrite** — paste a draft, get a respectful rewrite suggestion. You
   choose: use it, edit it, or dismiss it. AURIS never sends for you.
2. **Shield** — on supported surfaces, hurtful incoming messages can be
   blurred behind a "show" control, with guidance on replying safely and
   telling a trusted adult.
3. **Insights** — your own communication patterns as simple counts and
   charts. Never a "kindness score", never a good/bad label.
4. **Stories** — short interactive stories with choices that teach the
   lesson behind the pattern (exclusion, peer pressure, rumours),
   written for Grade 6–8.
5. **Family Space** — only if the student opts in: a linked guardian sees
   the same coarse counts (small numbers hidden). Guardians never see
   messages, recipients, story titles, or choices.
6. **Connections** — browser extension and phone talk only to the Mac Hub
   on the same trusted LAN. If the Mac is unreachable, AURIS honestly
   shows **offline / stale** instead of pretending to work.

## Architecture

| Piece | Where | What it is |
|---|---|---|
| macOS / web app | `apps/auris-app/` | React 19 + TypeScript + Vite + Tailwind v4 inside a Tauri 2 shell |
| Chrome extension | `apps/auris-bridge/` | WXT Manifest V3 bridge for supported browser composers (first-party school-chat test site and Discord Web, where verified) |
| Chat lab | `apps/chat-lab/` | Clearly-labelled test-fixture chat surface for development/testing |
| Presentation website | `auris-website/` | Standalone, independently buildable cinematic site (`pnpm --ignore-workspace`) |
| Local Hub backend | `backend/` | Python FastAPI + SQLite on the Mac (`127.0.0.1:48731`) — auth, inference proxy, summaries |
| Shared packages | `packages/ui/`, `packages/contracts/` | Liquid Glass UI components and shared API contracts |
| Local AI model | `models/` (**not in this repo**) | Qwen3-4B-Instruct GGUF registered with Ollama as `auris-qwen`; see below |

**One local model, no cloud.** All AI features — harmful-language
classification, multilingual rewriting, stories — use `auris-qwen` via
loopback Ollama, through the Mac Hub. Raw Ollama is never exposed to
browsers or the LAN, and no AI response is ever simulated. The Android
client is a thin client of the Mac over authenticated, TLS-pinned LAN
transport; remote/internet sync is explicitly out of scope.

## Privacy & safety rules (never broken)

- AURIS **never sends, posts, or forwards** anything on the student's behalf.
- No silent surveillance: no browsing history, recipient IDs, message
  logs, keylogging, screen capture, credentials, or unrelated apps.
- Private chat content never leaves the Mac; guardians (with student
  consent) only ever see coarse, small-number-suppressed counts.
- No fabricated scores or stats; loading, error, empty and offline
  states are shown truthfully.
- Test fixtures exist only inside explicitly marked test/lab modes.

Details: [`docs/PRIVACY.md`](docs/PRIVACY.md),
[`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md),
[`docs/BROWSER_PROTECTION.md`](docs/BROWSER_PROTECTION.md).

## Quick start (development)

Prerequisites: macOS, Node.js with pnpm (`packageManager` pins
`pnpm@12.18.0` — Corepack will pick it up), Python 3.10+ for the backend,
Chrome for the extension, and [Ollama](https://ollama.com) with the
`auris-qwen` model registered (the app's setup flow detects/registers/
warms it up from the local GGUF in `models/`; model weights are
deliberately **not** committed to this repository).

```bash
pnpm install        # install workspace dependencies
pnpm check:env      # verify local tools/environment on this machine
pnpm hub:start      # start the Mac Hub — in one terminal
pnpm dev            # …and run the app — in another (bundles the extension ZIP first)
pnpm hub:stop       # stop the Hub when done
```

## Install a release (AURIS 2.0 Signature)

Prebuilt artifacts live in
[`releases/AURIS-2.0-Signature/`](releases/AURIS-2.0-Signature/)
(macOS `.dmg` for Apple Silicon, Android `.apk`, Chrome Bridge bundle,
checksums). Follow that folder's `SETUP.md`; see its
`PLATFORM_SUPPORT.md` for the honest verified-support matrix and
`THIRD_PARTY_NOTICES.md` for bundled third-party notices.

## Common commands

```bash
pnpm lint && pnpm typecheck && pnpm test   # frontend workspaces
pnpm test:backend                          # backend pytest suite
pnpm build                                 # build everything incl. extension ZIP
pnpm test:bridge                           # extension pairing/behaviour
pnpm test:lab                              # Chat Lab flow
pnpm release                               # full reproducible release build
```

All tests are real and must pass before any claim is made — see
[`docs/EVALUATION.md`](docs/EVALUATION.md) and
[`docs/MODEL_EVALUATION.md`](docs/MODEL_EVALUATION.md) for measured
results, failures, and limits.

## Repository map

```
apps/auris-app        Tauri 2 desktop/web app
apps/auris-bridge     Chrome MV3 (WXT) extension
apps/chat-lab         labelled test-fixture chat surface
auris-website/        standalone presentation website (own lockfile)
backend/              FastAPI + SQLite Hub (hub.py, app/, tests/)
packages/ui           shared Liquid Glass components
packages/contracts    shared types/API contracts
scripts/              check-env, sidecar build, bridge bundling, release
models/               local model files (weights gitignored, Modelfile tracked)
references/           pinned upstream Liquid Glass source (restore via its README)
releases/             release bundles and setup/support docs
docs/                 product spec, architecture, compliance, handoff, decisions
PROJECT_OVERVIEW.md   long-form, plain-language project walkthrough
```

## Design

AURIS uses the upstream **Liquid Glass** design system (pinned source,
see `docs/ATTRIBUTIONS.md`) with an original AURIS layout and branding.
Actual WebGL/animation capability is verified per platform, with
CSS/reduced-motion fallbacks stated honestly. See
[`docs/DESIGN.md`](docs/DESIGN.md).

## Documentation

| Document | Covers |
|---|---|
| [`PROJECT_OVERVIEW.md`](PROJECT_OVERVIEW.md) | Plain-language complete overview |
| [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) | Frozen product scope & requirements |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System design, Hub/transport decisions |
| [`docs/PRIVACY.md`](docs/PRIVACY.md) | Privacy rules and how each is enforced/tested |
| [`docs/MASTER_CONFIGURATION.md`](docs/MASTER_CONFIGURATION.md) | Permanent project configuration (overrides older kit docs) |
| [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md) | Competition status & pending organiser clarification |
| [`docs/HANDOFF.md`](docs/HANDOFF.md) · [`docs/TASKS.md`](docs/TASKS.md) · [`docs/DECISIONS.md`](docs/DECISIONS.md) | Handoff notes, task list, decision log |
| [`backend/README.md`](backend/README.md) · [`apps/auris-bridge/README.md`](apps/auris-bridge/README.md) | Hub operation; extension setup & threat model |
| [`auris-website/README.md`](auris-website/README.md) | Presentation website |

## Status

AURIS 2.0.0 is a working prototype released for testing (see
`releases/AURIS-2.0-Signature/FINAL_REPORT.md`). Independent software
development is authorised by the project owner; competition
participation/eligibility remains **pending organiser clarification**
(see [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md)) — nothing here
fabricates approval, scores, or test results.

## License

No license file is included yet and the root `package.json` is marked
`"private": true` — all rights are reserved by the team until a license
is recorded. Bundled third-party components keep their own licenses
(see `docs/ATTRIBUTIONS.md` and the release
`THIRD_PARTY_NOTICES.md`). Model weights are not distributed in this
repository.
