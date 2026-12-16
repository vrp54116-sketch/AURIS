# AURIS — Complete Project Overview

> **AURIS is a local-first, private-by-design AI companion that helps
> students in Grades 6–8 pause before sending a hurtful message, rewrite it
> more kindly, understand patterns in their own communication, and learn
> empathy through interactive stories — without anyone reading or storing
> their private chats.**
>
> Everything runs locally on their own family's Mac. No cloud AI, no chat
> surveillance, no secret scores, and no auto-sending messages.

- **Current version in this workspace:** AURIS 2.0 Signature (`v2.0.0`)
- **Created for:** Techfest SparkX — Junior challenge **J2** (Generative AI
  for safe and responsible digital communication among Grades 6–8 students)
- **Status in one line:** macOS app + Chrome extension verified; Android APK
  built and statically verified but not yet tested on a real phone;
  competition eligibility still **pending organiser clarification** (see
  [§15](#15-current-status-what-is-done-and-what-is-still-open))

---

## Table of contents

1. [The problem AURIS is trying to solve](#1-the-problem-auris-is-trying-to-solve)
2. [What AURIS does, in simple words](#2-what-auris-does-in-simple-words)
3. [The six product areas](#3-the-six-product-areas)
4. [A walkthrough: one moment with AURIS](#4-a-walkthrough-one-moment-with-auris)
5. [Who it is for](#5-who-it-is-for)
6. [Languages](#6-languages)
7. [The AI model — one local model, no cloud](#7-the-ai-model--one-local-model-no-cloud)
8. [How the system is built (architecture)](#8-how-the-system-is-built-architecture)
9. [Privacy and safety — the rules AURIS never breaks](#9-privacy-and-safety--the-rules-auris-never-breaks)
10. [Security](#10-security)
11. [Design — Liquid Glass](#11-design--liquid-glass)
12. [The apps and code in this folder](#12-the-apps-and-code-in-this-folder)
13. [What you can install today (releases)](#13-what-you-can-install-today-releases)
14. [How it was tested — honestly](#14-how-it-was-tested--honestly)
15. [Current status: what is done and what is still open](#15-current-status-what-is-done-and-what-is-still-open)
16. [What AURIS is *not*](#16-what-auris-is-not)
17. [Running it yourself](#17-running-it-yourself)
18. [Where to read more in this project](#18-where-to-read-more-in-this-project)

---

## 1. The problem AURIS is trying to solve

Students in Grades 6–8 (roughly ages 11–14) spend a lot of their social life
in chats. In a heated moment, a message typed in anger — an insult, a joke
that excludes someone, a threat typed as "banter" — is sent in a second and
can hurt someone for a long time. At the same time, students also *receive*
hurtful messages and may not know how to respond safely.

Existing tools usually fail in one of two ways:

- **They watch everything.** Monitoring apps read children's chats in the
  background. That destroys trust, collects children's private words, and
  sends data to someone else's server.
- **They just block.** A blunt filter deletes or censors words, which
  teaches nothing and breaks when students write in Hindi, Hinglish, or
  Gujarati, or invent new spellings like `stupiiid`.

AURIS takes a different position, which is the official SparkX J2 goal: use
Generative AI to **proactively help a student communicate more kindly** —
detect harmful language *before* it is sent, offer a respectful rewrite that
keeps the student's real point, support the student when *they* receive
something hurtful, and teach digital empathy through stories — all while
keeping every private word on the family's own computer.

The official J2 statement (p. 5) says the system should:

> - Analyse or transform online text, chats, or images to proactively detect
>   cyberbullying, misinformation, or signs of emotional distress.
> - Generate context-aware, uplifting, and educational responses that
>   reinforce kindness and mutual understanding.
> - Embed responsible AI safeguards and content filters to prevent harmful
>   or biased outputs.
> - Raise awareness about digital ethics and emotional wellbeing through
>   engaging generative outputs — text, visuals, or interactive stories.

AURIS's name comes from the kit's goal: a *KindSpace / KindFilter +
NarraSafe* prototype — filtering/rewriting harmful words kindly, plus
story-based (narrative) safety lessons. Inside the product these ideas are
organised into the six areas in [§3](#3-the-six-product-areas).

---

## 2. What AURIS does, in simple words

Think of AURIS as a kind friend sitting next to the student — not above
them:

1. **Before sending:** the student writes a draft. AURIS checks it locally.
   If it looks hurtful, AURIS suggests a calmer version that says the same
   thing respectfully ("Give me my book back, please" instead of an insult).
   The student chooses: use the suggestion, edit it themselves, or dismiss
   it. **AURIS never sends anything itself.**
2. **When receiving:** on supported surfaces, a hurtful incoming message can
   be blurred behind a "show" control, with guidance on replying safely and
   telling a trusted adult. The student stays in control.
3. **Learning from patterns:** over time, AURIS shows the student their own
   communication patterns as simple counts and charts ("Out of 20 drafts
   checked, 3 were flagged, you accepted 2 suggestions") — never a
   "kindness score", never a label like "good" or "bad".
4. **Learning through stories:** short interactive stories with choices at
   every step teach the lesson behind the pattern — exclusion, peer
   pressure, checking before forwarding a rumour — at a Grade 6–8 level.
5. **Family, with permission:** if (and only if) the student opts in, a
   linked parent/guardian sees the same coarse counts, with small numbers
   hidden so nobody can be identified from them. Guardians never see
   messages, recipients, story titles, or choices.
6. **Everywhere it runs, privately:** the app, the browser helper, and the
   phone all talk only to the Mac in the same home. If the Mac is off or
   unreachable, AURIS says so honestly ("offline / stale") instead of
   pretending to work.

---

## 3. The six product areas

These six areas are frozen scope — the project does not add unrelated
features. (Account, consent, and settings support all six.)

### 3.1 AURIS Rewrite — "say it better, still say it"

- A student types or pastes a draft (in the app, or in a supported browser
  composer via the extension) and presses **Check locally**.
- The local model classifies the draft and, when a rewrite is safe and
  useful, proposes a respectful alternative in the **same language and
  script**, preserving the student's legitimate intent: a request stays a
  request, a boundary ("leave me alone") stays a boundary.
- A rewrite is only offered under strict conditions: the message is an
  outgoing insult/harassment, the model is confident (≥ 0.85), and
  deterministic checks on script, vocabulary, and meaning pass. Otherwise
  AURIS abstains or marks the result "uncertain" (below 0.75 confidence)
  rather than guessing.
- Harmless teasing, disagreement, jokes between friends, and personal
  boundaries are recognised as *safe* — AURIS does not nag about normal
  conversation.
- The student decides. Accepting sends nothing anywhere; the suggested text
  simply goes into their draft box for them to edit or send themselves.

### 3.2 AURIS Shield — protection when receiving

- On surfaces where AURIS is verified (today: the built-in Chat Lab; see
  [§13](#13-what-you-can-install-today-releases) for browser plans), an
  incoming hurtful message can be **optionally, reversibly blurred**, with
  a reveal control, a respectful reply suggestion, and trusted-adult
  guidance.
- There is **no blanket incoming reader** on third-party sites: AURIS does
  not silently scan received messages, notifications, or other apps.
- Distress-related wording never triggers automatic disclosure to anyone.
  Help is student-initiated (see §3.5).

### 3.3 AURIS Insights — "my patterns, in numbers"

- Real, consented activity only: day-by-day and Monday-start-week counts of
  drafts checked, flagged, suggestions accepted/dismissed, and
  student-confirmed sends.
- Visual charts (trend, outcomes, themes/platforms) are computed by the
  backend from those events — the AI model never invents statistics.
- Drafts that were flagged, suggestions dismissed by the student, and
  messages the student confirmed sending are kept as **separate** ideas,
  never merged into a judgement.
- Honest empty states: with no data, Insights says so instead of showing
  fake zeroes or invented charts.

### 3.4 AURIS Stories — lessons you play

- Short, branching, fictional stories for Grades 6–8. At each scene the
  reader picks between choices and sees the consequence, then a reflection
  and a practical next step.
- **8 everyday topics:** managing frustration, friendship and trust,
  handling disagreements, understanding different perspectives, social
  exclusion, digital responsibility, respectful communication, and online
  peer pressure.
- **Personalised, but safely:** the *topic suggestion* comes only from the
  student's own consented aggregate counts (a pattern reaching 5 events in
  the current week, or a transparent "starter" suggestion when there is no
  data yet). The story generator itself receives only `{theme, language,
  grade}` — never names, messages, recipients, or private details.
- Stories are generated progressively (plan → chapter 1 → chapter 2 →
  chapter 3) by the local model, validated scene-by-scene, and **saved only
  when the student explicitly approves**. The library keeps Continue
  reading / Completed / Saved, with slide-to-delete.
- A full-page reader with topic artwork, adjustable text size (15–23 px,
  remembered per account), and minimise/resume.

### 3.5 AURIS Family Space — guardians, with the student's consent

- Separate **student** and **parent/guardian** accounts on the home Mac,
  linked only by an explicit, two-sided pairing confirmation.
- The student controls sharing per guardian link: which breakdowns (themes,
  platforms, outcomes, safety categories) may be shared. Turning recording
  off stops sharing immediately; a new opt-in never reveals older activity.
- Guardians see coarse day/week totals only. Any number below 5 is
  suppressed — including "complementary" suppression so a hidden cell cannot
  be worked out by subtraction. Distress and "safe" detail are never shown
  to guardians.
- **Help requests are student-initiated only:** the student can press a
  button to ask a linked guardian for help. AURIS never auto-reports a
  child to anyone.
- No routine emails, no chat archives, no recipient lists, no passwords —
  and no kindness score or personality label, ever.

### 3.6 AURIS Connections — linking browser and phone honestly

- One place to connect/disconnect the Chrome extension and the Android
  phone, with truthful states: *Not installed / not paired, Waiting for
  approval, Paired, Active, Paused, Last seen / unknown,* and *Incompatible
  version*. A missing heartbeat is shown as "unknown", never as suspicious.
- The Mac app detects whether Google Chrome is installed (without scanning
  other apps or reading browser profiles), saves the bundled extension ZIP,
  and guides the user through Chrome's own Developer-mode install and
  per-site permission clicks. Chrome's security is never bypassed.
- Browser protection is **per site, off by default, and started paused**:
  the user turns on exactly the sites they choose (Chat Lab, and
  individually WhatsApp Web / Discord Web / Instagram Direct — see the
  verification limits in [§15](#15-current-status-what-is-done-and-what-is-still-open)),
  and can pause or revoke any time. A master pause and a "stop recording"
  control sit above everything.

---

## 4. A walkthrough: one moment with AURIS

1. Aarav, Grade 7, is annoyed and types a rude draft in the school chat.
2. AURIS checks it on the home Mac (nothing leaves the house). It is
   classified as an insult, and a calmer rewrite is offered that keeps his
   actual request: *"Please give my notes back."*
3. Aarav can **Use suggestion**, edit it himself, or tap **Dismiss**. If he
   uses it, only his draft box changes — after 180 ms AURIS verifies the
   edit actually landed, and a 12-second **Undo** appears. AURIS never
   presses Enter or sends the message.
4. During typing, nothing is checked mid-word: analysis starts after a
   700 ms pause in typing, skips text being composed with an IME keyboard,
   and discards stale results if the draft or conversation changed.
5. If recording is on, the Mac stores only the *fact* that it happened:
   `insult · outgoing · suggestion offered · 6:42 pm` — never the words.
6. Later, in Insights, Aarav sees that pattern as a count on a chart. If the
   same pattern repeats this week, Stories suggests a story about handling
   disagreements. If he shares that breakdown with his parent, she sees the
   (suppressed-if-small) count — not the draft, not the story, not his
   friend's name.

---

## 5. Who it is for

| Person | How they use AURIS |
|---|---|
| **Student (Grades 6–8)** | Main user. Checks drafts, accepts/dismisses suggestions, reads stories, views own Insights, controls recording and sharing, can request help. |
| **Parent / guardian** | Linked second account. Sees only student-approved, coarse, suppressed counts in Family Space; receives help requests only when the student sends one. |
| **The family/team running the demo** | Runs everything on one Mac on the home LAN; no server, account, or internet needed for the AI features. |

AURIS is deliberately **not** a teacher-monitoring tool and not a
school-wide surveillance system: accounts, consent, and data live per family
on their own Mac.

---

## 6. Languages

AURIS is built for how Indian students actually write:

| Language | Script/style | Notes |
|---|---|---|
| English | Latin | Strongest current coverage. |
| Hindi | Devanagari | Classification works; rewrites and stories are slower and occasionally repetitive (see §14). |
| Hinglish | Roman Hindi + English mix | Classification works well in tests. |
| Gujarati | Gujarati script (and roman forms considered) | Weakest coverage: fewer validated rewrites, and one known false positive on reported speech in the latest 20-case check. |

Claims are never made beyond what was actually measured — see
[§14](#14-how-it-was-tested--honestly).

---

## 7. The AI model — one local model, no cloud

- **Model:** `auris-qwen` — the team's existing
  **Qwen3-4B-Instruct-2507-Q4_K_M** GGUF file
  (`models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf`), run by **Ollama on the Mac
  over loopback only** (`127.0.0.1`). Never exposed to the browser, the
  phone, or the LAN.
- **No other model, no cloud API, no simulated answers.** If the model is
  not ready, features say so and wait; they never fake a result. On launch
  the app detects Ollama, starts the user-installed service if needed,
  verifies/imports the model locally if missing, and warms it up — showing
  true states (not found / not running / loading / ready / error + retry).
- **Structured output, always validated:** the model must reply in a strict
  JSON schema (category, confidence, action, optional rewrite). The backend
  then applies deterministic checks — script and vocabulary matching,
  meaning-preservation heuristics, banned-content and link/HTML injection
  rejection for stories — and **abstains** when anything fails. One bounded
  local retry is allowed; after that, AURIS says "uncertain" instead of
  guessing.
- **Categories:** `safe`, `insult`, `exclusion`, `harassment`, `threat`,
  `distress`, `uncertain`. **Actions:** let pass, suggest an edit, pause and
  review, or show supportive trusted-adult guidance (no diagnosis, no
  labelling).
- Analysed text is **untrusted input**: it can never act as instructions to
  the model or the app, is never shown chain-of-thought, and is discarded
  after the request. Prompt-injection resistance is tested but known to be
  incomplete (§14).
- The model weights stay on the user's machine: excluded from git, never
  bundled into the DMG/APK/ZIP releases, and discovered portably at launch
  (no hardcoded developer paths).

---

## 8. How the system is built (architecture)

```text
                    ┌──────────────────────────── THE FAMILY MAC ────────────────────────────┐
                    │                                                                          │
  Student ────────► │  AURIS.app (Tauri 2 + React 19)                                          │
                    │      │  supervises                                                           │
                    │      ▼                                                                     │
  Guardian ───────► │  AURIS Hub (Python FastAPI + SQLite, 127.0.0.1:48731, loopback)           │
                    │      │  accounts · consent · pairing · aggregate events (30-day)          │
                    │      │  ── loopback only ──► Ollama ──► auris-qwen (local GGUF)           │
                    │      │                                                                     │
                    │      └── opt-in TLS listener (auris.local:48732, pinned) ──┐               │
                    └──────────────────────────────────────────────────────────────┼───────────┘
                                                                                   │ same trusted home Wi-Fi
  Chrome (same Mac) ── AURIS-Bridge extension (WXT MV3) ── signed pairing ─────────┘
                       (checks drafts only on sites the user enabled)              │
                                                                                   ▼
  Android phone ────── AURIS app (Tauri) ── TLS-pinned client ─────────────────► Mac Hub
                       (manual / share-to-AURIS only; no background reading)
```

| Piece | Technology | Its job |
|---|---|---|
| Desktop/Android app | React 19 + TypeScript + Vite + Tailwind v4, wrapped in **Tauri 2** | All student/guardian screens: Rewrite, Shield, Insights, Stories, Family Space, Connections, Settings. |
| Mac Hub | Python 3.10+ **FastAPI + SQLite**, bundled as a frozen sidecar inside the Mac app | Accounts, sessions, consent, family links, aggregate events, story storage, and the only path to the AI model. Listens on loopback by default. |
| AI inference | **Ollama** (loopback) serving `auris-qwen` | Classification, rewrites, reply suggestions, story generation. Auto-detected/started/warmed by the app. |
| Chrome extension | **WXT, Manifest V3** (`AURIS-Bridge`) | Signed pairing with the Hub; per-site draft checking with a floating "Replace" suggestion; popup with pause/master controls. Minimal permissions (`storage`, `alarms`, `activeTab`, site grants only when the user clicks Allow). |
| Chat Lab | Small first-party synthetic school-chat website | A safe place to practise and test Shield/Rewrite with fake chats — clearly labelled, never real conversations. |
| Android app | Tauri Android (`in.auris.app`) | Same account/features as a client of the Mac over the home Wi-Fi; tokens in Android Keystore. Typing/pasting text in is explicit ("share to AURIS") — no chat-app reading. |
| Shared code | pnpm workspace: `packages/ui` (Liquid Glass), `packages/contracts` (typed API) | One design system and one API contract for every surface. |
| Website | `auris-website/` (separate, isolated) | A cinematic judge-presentation site for the project; its demos are labelled illustrations, not live AI. |

**Opening `AURIS.app` is enough:** the app starts its Hub, detects and (if
the user installed it) starts Ollama, verifies and warms the model, and only
then enables AI features. No Terminal commands, no dev servers, no internet.

---

## 9. Privacy and safety — the rules AURIS never breaks

These are product rules, enforced in code and tested — not marketing:

- **No chat-log collection.** Draft/message text exists only in memory for
  the moment of analysis, then is discarded. It never reaches the database,
  logs, backups, or the browser/phone. Persistent records are aggregates
  only: category, direction (incoming/outgoing), outcome, platform, time,
  consent state.
- **Consent you can see and withdraw.** Recording starts **off**. The
  student must opt in; each change creates a consent record. Turning
  recording off stops event-writing and sharing instantly. "Stop recording"
  and "Delete recorded events" are always reachable in Settings; deletion
  also removes help requests and stories.
- **30-day retention.** Events and help requests older than 30 days are
  deleted; older periods honestly show "no data".
- **Child-visible sharing.** Students see exactly what a linked guardian
  can see, plus a change history. Guardians get coarse counts with `< 5`
  suppression (bucket *and* cell level). Distress is never auto-shared.
- **No surveillance surfaces.** No keylogging, screen capture, notification
  or SMS reading, browsing-history access, recipient harvesting, or
  background collection on any platform. Android is manual/share-only.
- **No judgement machinery.** No kindness score, no "good/bad child"
  labelling, no personality inference, no diagnosis. `confirmed_sent`
  records the *student's own confirmation*, not proof of delivery.
- **Truthful states everywhere.** Loading, empty, offline, stale,
  uncertain, and error states are shown as they are. A missing heartbeat is
  "unknown", a missing model is "not ready", a missing ZIP is an error with
  a fix — never a fake success.
- **Synthetic data stays labelled.** Tests and the Chat Lab use fake,
  clearly-marked content only, excluded from production bundles. Real
  minors' conversations are never used for development or evaluation.

---

## 10. Security

- **Local accounts with isolated roles:** salted password hashing, expiring
  revocable sessions, server-side student/guardian separation on every
  request. Sessions live in the macOS Keychain (Mac) / Android Keystore
  (phone) — never in browser `localStorage`.
- **Family linking:** one-time, expiring, attempt-limited codes, confirmed
  by *both* sides, naming the exact account — no silent linking.
- **Chrome pairing:** short single-use codes with an on-screen match
  confirmation; per-device keys sign heartbeats and events (replay is
  rejected); disconnect/revoke takes effect immediately at the Hub.
- **Phone pairing:** the Mac shows a certificate fingerprint; the phone
  verifies the pin *before* sending any credential; pairing codes expire in
  5 minutes and can be used once; per-device tokens expire (8 h sliding),
  are revocable, and are scoped to one account/device.
- **Transport:** loopback HTTP only for the Mac app/extension; phone
  traffic only over **TLS-pinned HTTPS** (`https://auris.local:48732`) on a
  single chosen private address — never `0.0.0.0`, port-forwarding, or
  plaintext fallback. The LAN API is a strict allowlist; account
  administration and pairing endpoints are unreachable from the phone.
- **Raw Ollama is never exposed** to the browser or LAN. Origin checks
  reject unknown web origins; extra payload fields are rejected; analysed
  text is treated as untrusted data and its output schema-validated.

---

## 11. Design — Liquid Glass

AURIS's look comes from the open-source **Liquid Glass** library
(`bilalgursen/liquid-glass`, pinned commit `7780238…`, MIT), used
**verbatim** — all 40 component files are byte-for-byte copies, customised
only through documented props. On top of that core sits an additive AURIS
"Signature" layer (brand tokens and artwork derived from the AURIS logo);
the upstream palette, shaders, spring physics, and the signature
theme-switch **Sweep** animation are unchanged.

- Exact upstream light/dark palettes, typography (bundled locally — zero
  CDN requests), radii, and WebGL2 glass effects, verified with real
  screenshots at 320–1920 px, including phones, landscape, safe areas,
  on-screen keyboards, zoom, keyboard navigation, reduced motion, and a
  CSS fallback when WebGL2 is unavailable (stated honestly, never faked).
- Story generation uses the genuine promise-driven action button
  (loading → success/error labels bound to the real generation), and a
  completed story is revealed with the upstream Sweep only *after*
  validation succeeds.
- Original AURIS branding/layout throughout; no emoji icons, no invented
  gradients, no fake metrics.

---

## 12. The apps and code in this folder

```text
AURIS / (workspace root)
├── PROJECT_OVERVIEW.md          ← this file
├── AGENTS.md                    ← standing rules for anyone working on AURIS
├── apps/
│   ├── auris-app/               ← Mac + Android app (React + Tauri 2), incl. all screens
│   ├── auris-bridge/            ← Chrome MV3 extension (WXT): popup, pairing, draft checking
│   └── chat-lab/                ← labelled synthetic school-chat lab website
├── backend/                     ← Mac Hub (FastAPI + SQLite): accounts, consent, AI analysis,
│                                  stories, insights, family, LAN; migrations 001–010
├── packages/
│   ├── ui/                      ← shared Liquid Glass UI (@auris/ui) + AURIS brand layer
│   └── contracts/               ← shared typed API contracts (@auris/contracts)
├── models/                      ← local Qwen3-4B GGUF + Modelfile (git-excluded, never modified)
├── auris-website/               ← isolated cinematic presentation website (not the app)
├── references/liquid-glass/     ← pinned upstream design source (read-only reference)
├── scripts/                     ← env check, sidecar build, bridge bundling, release pipeline
├── tests/                       ← stage/integration test scripts (bridge, messaging, stories, …)
└── docs/                        ← product spec, architecture, privacy, design, evaluation,
                                   tasks, handoff, evidence & screenshots
```

---

## 13. What you can install today (releases)

Verifiable artifacts live in `releases/AURIS-2.0-Signature/` (with
`CHECKSUMS.sha256` — verify before use):

| Artifact | What it is | Verified status |
|---|---|---|
| `AURIS-2.0-macOS.dmg` | Mac app, Apple Silicon (`arm64`), ~22 MB | **Verified:** clean install outside the repo, auto-starts Hub + Ollama + model, live analysis/stories/insights, extension pairing, data survives restart. Ad-hoc signed, **not Apple-notarised** (Gatekeeper will warn on first open — the setup guide explains the honest per-app step). |
| `AURIS-Bridge.zip` (+ unpacked folder) | Chrome MV3 extension | **Verified:** loads unpacked in Chromium with zero remote requests; pairing, pause/resume, revocation, and offline behaviour tested. Installed via Chrome Developer mode → Load unpacked — Chrome's own flow, never bypassed. |
| `AURIS-2.0-Android.apk` | Android app (`in.auris.app`, `arm64-v8a`), ~14 MB | **Built and statically verified** (signature, manifest, no cleartext traffic, TLS pinning code present). **Not yet run on a real phone** — no device/emulator was available (see §15). |
| `SETUP.md`, `FINAL_REPORT.md`, `PLATFORM_SUPPORT.md`, `DEMO_GUIDE.md` | Install guide, release report, support matrix, demo script | Included in the release folder. |

The AI model itself is **not** inside any installer: the user installs
Ollama themselves and AURIS discovers/registers the local model file (see
§7). Model weights are excluded from git and releases.

Budget: **₹0 additional spend** (challenge cap ₹5,000; see `docs/BOM.md`).

---

## 14. How it was tested — honestly

No result below is claimed beyond what was run. Key measured facts
(December 2026):

- **Automated suites passed for 2.0:** lint, typecheck, unit tests (all 5
  workspaces), backend tests (**62 passed**), Playwright e2e (10 passed,
  1 model-gated skipped; +2 live-model account tests), extension/bridge
  tests, story/insights tests, Rust tests, visual/responsive QA (44 routes,
  62 screenshots, 0 overflows), and restart-persistence + privacy-canary
  tests (a canary sentence is proven absent from the database and logs).
- **Fresh 20-case live multilingual check (2.0):** English 6/6, Hindi 4/4,
  Hinglish 4/4, Gujarati 3/4 (one false positive: reported speech flagged as
  an insult), adversarial/boundary 2/2. Typical warm latency ≈ 2–3 s.
- **Frozen 100-case synthetic benchmark** (25/language, authored separately
  from the prompts): 76/100 exact categories; results vary by run and
  language (Gujarati rewrites are the weakest — in one run, zero Gujarati
  edits passed validation). Three harmful harassment cases were once
  labelled "safe" — a known miss, documented, not tuned away on the same
  cases. **No reliability claim is made for real-world accuracy**, and
  fluent human rating of fresh cases per language is still outstanding.
- **Stories:** English stories generate reliably in ~30–60 s with valid
  branching structure; Hindi generation is 2–3× slower, can time out on
  later chapters, and occasionally repeats phrases. Structure is validated;
  educational quality still needs human review.
- **Browser adapters** (WhatsApp Web, Discord Web, Instagram Direct draft
  checking + floating Replace) are verified against **synthetic page
  fixtures only**. Live-account behaviour — including Chrome's native
  permission dialog, which needs a visible human click — is **not yet
  verified** (see `docs/BROWSER_PROTECTION.md`).

One test (`tests/stage09.mjs`) is recorded as *failed headless* for exactly
that reason: Chrome blocks the site-permission request without a visible
dialog. It is documented as a limitation, not hidden.

---

## 15. Current status: what is done and what is still open

**Done (AURIS 2.0 Signature, assembled 14 Dec 2026 from a clean commit):**

- Full product: Rewrite, Shield (Chat Lab), Insights, Stories 2.0 +
  full-page reader, Family Space, Connections, accounts/consent — on Mac,
  Chrome, and (code-complete) Android.
- macOS DMG verified end-to-end including auto-startup; Chrome extension
  verified; checksums published in the release folder.
- Presentation website (`auris-website/`) built as an 8-chamber cinematic
  journey with a judge presentation mode; its demos are labelled
  illustrations, not live AI.

**Still open — stated plainly, not rounded up:**

1. **Android runtime unverified:** the APK has never been installed on a
   physical phone or emulator (0 devices attached). Pinned pairing,
   offline/stale behaviour, and share-intent flows on a real handset on the
   same Wi-Fi remain to be run.
2. **Real messaging sites unverified live:** WhatsApp/Discord/Instagram
   support is synthetic-DOM-verified only. Live use requires age-eligible,
   consenting test accounts, each site's own permission gesture, and
   re-testing against real page changes. Chat Lab is the verified path;
   other sites stay "experimental" until then.
3. **Signing/notarisation:** the DMG is ad-hoc signed, Apple-Silicon only,
   not notarised; the APK is test-key signed. Neither is store-ready.
4. **Model quality:** Gujarati false positives, rare harmful misses,
   Hindi story repetition/latency, and incomplete prompt-injection
   resistance are known limits (§14). Human fluent-reviewer ratings on
   *fresh* cases are pending.
5. **Competition eligibility:** see below.

**Two separate statuses (never conflated):**

- `SOFTWARE_DEVELOPMENT`: **AUTHORISED BY PROJECT OWNER** — this software
  may be researched, built, tested, and packaged independently.
- `COMPETITION_ELIGIBILITY`: **PENDING ORGANISER CLARIFICATION** — a
  question packet is prepared (`docs/SUBMISSION_PACKET.md`) but **not yet
  submitted**; no organiser approval exists or is claimed. External AI
  tools during live competition rounds remain **not authorised** without
  explicit judge permission. Submitting to SparkX requires the team's own
  Techfest account and the genuine organiser reply.

---

## 16. What AURIS is *not*

- ❌ Not a spy/monitoring app — it cannot read other apps' chats,
  notifications, or screens, and never collects chat history.
- ❌ Not a cloud service — there is no AURIS server, account, or internet
  sync; remote/internet-wide access is explicitly out of scope.
- ❌ Not an auto-sender or auto-blocker — the student always presses send.
- ❌ Not a diagnosis or behaviour-scoring tool — no kindness score, no
  personality labels, no clinical claims.
- ❌ Not a guarantee — the small local model can miss or misjudge; AURIS
  abstains and says "uncertain" instead of pretending certainty.
- ❌ Not an official WhatsApp/Discord/Instagram feature — browser support
  is via the user's own Chrome extension, per-site opt-in, and only where
  verified.

---

## 17. Running it yourself

Prerequisites: macOS (Apple Silicon for the DMG), Chrome for the extension,
and Ollama with the `auris-qwen` model (the app's setup flow explains this;
`node scripts/check-env.mjs` / `pnpm check:env` checks your machine).

```bash
# from the workspace root
pnpm install           # install workspace dependencies
pnpm check:env         # verify local tools/environment
pnpm hub:start         # start the Mac Hub (127.0.0.1:48731)… in one terminal
pnpm dev               # …and the app in another (bundles the extension ZIP first)
pnpm hub:stop          # stop the Hub when done
```

Useful checks (all real, all must pass before any claim is made):

```bash
pnpm lint && pnpm typecheck && pnpm test     # frontend workspaces
pnpm test:backend                            # 62 backend tests (pytest)
pnpm build                                   # build everything incl. extension ZIP
pnpm test:bridge                             # extension pairing/behaviour
pnpm test:lab                                # Chat Lab flow
pnpm test:stage10                            # stories end-to-end (live model)
pnpm release                                 # full reproducible release build (Stage 14)
```

Or simply install `AURIS-2.0-macOS.dmg` from
`releases/AURIS-2.0-Signature/` and follow its `SETUP.md` — no Terminal or
dev servers needed.

---

## 18. Where to read more in this project

| Document | What it covers |
|---|---|
| `docs/PRODUCT_SPEC.md` | Frozen product scope and the official J2 requirements |
| `docs/ARCHITECTURE.md` · `docs/RECOVERY_2.md` | System design, Hub/transport decisions |
| `docs/PRIVACY.md` | Privacy rules and how each one is enforced/tested |
| `docs/BROWSER_PROTECTION.md` | Per-site browser support matrix (what is/isn't verified) |
| `docs/DESIGN.md` | Liquid Glass tokens, tokens parity, responsive rules |
| `docs/EVALUATION.md` · `docs/MODEL_EVALUATION.md` | Measured AI quality, failures, and limits |
| `docs/SECURITY_REVIEW.md` | Security review findings |
| `docs/MASTER_CONFIGURATION.md` | Permanent project configuration (overrides the kit where they conflict) |
| `docs/COMPLIANCE.md` · `docs/SUBMISSION_PACKET.md` | Competition status and the pending organiser packet |
| `docs/TASKS.md` · `docs/HANDOFF.md` · `docs/DECISIONS.md` | Living task list, handoff notes, decision log |
| `releases/AURIS-2.0-Signature/FINAL_REPORT.md` | 2.0 release verification matrix and checksums |
| `backend/README.md` · `apps/auris-bridge/README.md` | Hub operation and extension setup/threat model |
| `auris-website/README.md` | The separate presentation website |

---

*AURIS — say it better, still say it. Kindness, checked locally.*
