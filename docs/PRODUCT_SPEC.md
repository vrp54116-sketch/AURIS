# Product specification (scaffold)

> **Status: scaffold only — `BLOCKED_PENDING_APPROVAL`.** This document is a
> specification scaffold for team-authored planning. No feature below is
> implemented, tested, or claimed to work. Sources are cited per row so the
> team can verify every statement against the kit and the official problem
> statement.

## Goal (verbatim, build-kit/README.md)

> A polished, genuinely functional, local-first KindSpace / KindFilter + NarraSafe prototype, with macOS DMG, Android APK and Chrome MV3 bridge. This kit contains instructions, not a completed application.

## Fixed decisions (verbatim, build-kit/README.md)

> - React 19 + TypeScript + Vite + Tailwind v4; Tauri 2 for native shells; WXT MV3 for Chrome; Python 3.10+ FastAPI + SQLite on Mac; Ollama `qwen3:4b` on loopback. No hosted APIs, remote database, paid services or cloud account required for the prototype. Use only local assets.
> - Mac hosts local authentication, inference and event summaries. Android is a client on the same trusted LAN, with authenticated, TLS-pinned transport; remote/internet-wide sync is explicitly out of scope. Without a verified connection, mobile clearly shows offline/stale status. Never expose raw Ollama or a plaintext LAN API. If secure LAN connection cannot be made, ship an honestly labelled local-only Android build or mark release blocked; do not weaken security to pass.
> - Browser coverage: first-party school-chat test site and Discord Web with an age-eligible consenting tester, if actual integration verified; other websites are unsupported until tested. No native chat surveillance; Android manual/share-to-AURIS only. No silent access to browsing, recipient IDs, message history, keylogging, screen capture, credentials or unrelated apps. Child-visible consent and limited shared summaries are required.
> - Visual design: exact upstream palette and interaction physics from pinned Liquid Glass source; original AURIS product layout and branding. Do not clone the upstream site's content, branding, or unrelated sections. No custom AI-themed palette. Actual WebGL/animation capability verified on each platform; CSS/reduced-motion fallback is acceptable and must be stated.
> - Release priorities: stable Mac + Chrome + local AI, then secure Android. Real tests, no fabricated functionality or scores. Fifteen stages are a planning limit, not a guaranteed number of agent messages or successful builds.

## Model configuration — `auris-qwen` (team update, 2026-12-12)

All AI features must use the team's existing local model — no other model
download, no cloud AI API, no simulated responses:

- **Weights:** `models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf`
  (2,497,280,448 bytes, SHA-256
  `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc`),
  preserved untouched; excluded from git (`.gitignore`) and from releases
  unless licence/provenance are recorded (source/licence currently
  unrecorded — team to supply).
- **Registration:** with Ollama as `auris-qwen` (`auris-qwen:latest`, ID
  `d277a5c4ad0b` observed; qwen3/4.0B/Q4_K_M, `temperature 0.4`,
  `num_ctx 4096` from the local `Modelfile`). The app must discover the
  GGUF portably (no hardcoded developer paths), detect/start Ollama,
  import locally only if unregistered, verify, and warm up on launch —
  with genuine readiness states and bounded-retry error recovery.
- **Scope:** harmful-language detection/classification, multilingual
  rewriting, personalised story generation, and the model classifications
  feeding behaviour insights all run on `auris-qwen` via loopback Ollama
  through the Mac hub (aggregate insight counts remain backend-computed,
  never model-invented). This satisfies the kit's local-only Qwen intent
  under the registered name `auris-qwen` (kit text says `qwen3:4b`;
  deviation recorded in `docs/DECISIONS.md` D-007, subject to organiser
  terms). **Requirement only — no code, import, service control, warm-up,
  or readiness UI exists yet** (approval gate still blocked).

## Official J2 requirements (verified by extraction, 2026-12-12)

Source: official SparkX statement linked above (13 pp., SHA-256
`12ea7bc6af5eb459657e8daedf8053989c5beaa6847ab9500f4b0ba7d0cfb30a`), text
extracted read-only (method in `docs/COMPLIANCE.md` addendum). J2 challenge
(p. 4): a Generative AI app championing safe/responsible digital
communication among Grades 6–8 students, reducing harmful behaviour while
nurturing empathy, emotional awareness, and digital citizenship. "The
system should" (p. 5, verbatim):

> - Analyse or transform online text, chats, or images to proactively detect cyberbullying, misinformation, or signs of emotional distress.
> - Generate context-aware, uplifting, and educational responses that reinforce kindness and mutual understanding.
> - Embed responsible AI safeguards and content filters to prevent harmful or biased outputs.
> - Raise awareness about digital ethics and emotional wellbeing through engaging generative outputs - text, visuals, or interactive stories.

Example projects (p. 5, "inspiration only"): KindFilter AI (rewrite/filter
offensive content), EmpathyBot (supportive chatbot), NarraSafe (story-driven
interactive lessons). Deliverables (p. 2): working prototype, algorithmic
logic/AI integration, safety guardrails/ethical compliance, telemetry/UI.
Evaluation for Junior/Senior (pp. 11–12): Strong Building & Coding 25%,
Smart AI Features 25%, Creativity & Real-World Impact 20%, Safety &
Responsible AI 15%, Show & Tell 15%. Budget ≤ ₹5,000 with BOM (p. 12).

## "Six features" — still unverified (do not force a match)

Stage 01 refers to "this pack's six features" but neither the kit files
(full-text searched) nor the official J2 section enumerate six items — the
statement lists **four** "system should" bullets. The authoritative
six-item enumeration (if the kit author intended a specific mapping) must
be supplied/confirmed by the team and recorded in `docs/DECISIONS.md`
before implementation. The table below therefore lists **capabilities the
kit explicitly describes**, each with its source — it is not presented as
the verbatim six, and the official four requirements above are the
verified baseline.

## Capabilities explicitly described by the kit (not implemented)

| Capability (kit wording, condensed) | Source |
|---|---|
| Contextual text rewriting of short consented messages (classify + respectful alternative; manual rewrite without extension) | TECHFEST-CHECK.md (intended combination); Stage 05 (`05-ai-engine.txt`) |
| Personalised educational stories derived from the student's own consented aggregate event counts, with topic choice/decline and no-data honesty | TECHFEST-CHECK.md; Stage 10 (`10-stories.txt`) |
| Browser protection on a first-party synthetic school-chat lab exercising the same production analysis code, plus Discord Web only with a consenting age-eligible tester if verified | Fixed decisions; Stage 07 (`07-chat-adapters.txt`) |
| Local Mac hub: student/parent accounts, consent, one-time family pairing codes, append-only aggregate events (no raw messages) | Stage 04 (`04-local-hub.txt`) |
| Student Insights and guardian Family Space from real consented aggregate events (counts, direction, accepted/dismissed/unknown; no transcripts, no kindness score) | Stage 09 (`09-insights-family.txt`) |
| Secure Chrome MV3 bridge pairing (authenticated loopback, revocable scoped token, heartbeat) and a Connections centre with honest status states | Stages 06/08 |
| Native shells: Tauri 2 macOS app packaging the Python hub as a sidecar; Android as same-LAN client with TLS pinning, or an honestly labelled local-only build if secure connection cannot be made | Fixed decisions; Stage 11 (`11-native-mobile.txt`) |
| Liquid Glass visual system from the pinned upstream source (exact palette/physics, original AURIS branding/layout, documented fallbacks) | Fixed decisions; Stage 02 (`02-design.txt`) |
| Measured evaluation on synthetic multilingual cases (English/Hindi/Hinglish/Gujarati), real latency/error reporting, no fabricated scores | Stages 05/12 |

## Non-goals and honesty constraints (from the kit)

- No remote/internet-wide sync; no hosted APIs, remote database, paid
  services, or cloud account for the prototype.
- No native chat surveillance, silent browsing/recipient/history access,
  keylogging, screen capture, credential access, or unrelated-app access.
- No hardcoded production answers, fake stats, fake connection/success
  states, or invented benchmarks. Truthful loading/error/empty/offline
  states everywhere.
- Test fixtures and synthetic data only in explicitly marked test/lab modes.
- Fifteen stages are a planning limit, not a promise of successful builds;
  a BLOCKED/PARTIAL gate is not a pass.

## Open questions for the team

1. Authoritative six-feature enumeration from the official statement (§ above).
2. Organiser approval terms for pre-competition AI assistance (see
   `docs/COMPLIANCE.md`) — implementation is blocked until recorded.
3. Language coverage to actually test (Stage 05/12 list English, Hindi,
   Hinglish, Gujarati/roman Gujarati "subject to actual tests").
4. Whether Discord Web is in scope at all depends on an age-eligible
   consenting tester and verified integration; otherwise Chat Lab is the
   verified path and Discord stays "experimental/not supported".

## Scope freeze (2026-12-12 master recovery, D-012)

Frozen product areas (authoritative detail:
`docs/MASTER_CONFIGURATION.md` §2): **AURIS Rewrite, AURIS Shield,
AURIS Insights, AURIS Stories, AURIS Family Space, AURIS Connections**.
Names "KindSpace/KindFilter + NarraSafe" in the kit goal map onto
Rewrite/Shield/Stories. No unrelated features. Budget target ₹0
additional (cap ₹5,000). Model semantic-quality finding D-011 applies
to Rewrite/Stories expectations until Stage 05 evaluation.
