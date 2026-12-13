# Privacy

## 2.0 discovery and control

[Browser protection](BROWSER_PROTECTION.md) supersedes the foundation's Lab-only description. Installed app names stay on-device. Opening the popup uses activeTab for local identification. Chrome may grant loopback across ports for Lab. The other optional origins are web.whatsapp.com, discord.com and www.instagram.com over HTTPS. Each requires a separate user action and matching paired-device setting. Only use a test profile with consenting participants. Enabling a site applies across matching tabs in that profile until paused or revoked.

A focused eligible outgoing draft goes to this Mac's authenticated Hub for transient local processing after a pause in typing. The browser never submits the URL, recipient or conversation. Do not put secrets in messages. Pattern filters cannot guarantee detection of sensitive text. No incoming real-site access. With recording enabled the Hub may retain site, time, category, direction and outcome for up to 30 days. Family visibility follows the existing sharing controls. Settings → Stop recording prevents new activity records. Settings → Delete recorded events also clears help requests. Pause keeps grants. Revoke removes the site permission. Disconnect invalidates the device credential.

Stage 04 implements the [local account and activity rules](../backend/README.md).
Profile consent is required at registration. Recording and each family share
are separate opt-ins. Each change to recording creates a consent record.
Unlinking stops family access immediately. Individual recording remains a
separate student choice. Withdrawing recording stops event writes and all
sharing. A new opt-in never exposes earlier activities.

Stage 09 adds (implemented, not merely designed): aggregate events carry
`category` (safe/insult/exclusion/harassment/threat/distress/uncertain) and
`outcome` (draft_flagged/suggestion_accepted/suggestion_dismissed/
confirmed_sent/unknown) — never text, recipients, URLs or screenshots.
Guardian summaries are share_after-scoped, suppressed below 5 at both
bucket and cell level (complementary suppression), restricted to the
student-chosen per-link breakdowns, and the guardian safety breakdown
excludes `safe`/`distress`/`uncertain`. Events and help requests are
retained 30 days then deleted; aggregates are computed only from retained
events (older periods show no data). Help requests are student-initiated
only — distress wording never auto-posts. `confirmed_sent` records the
student's own confirmed choice, not proof of delivery to any person.
Account deletion cascades through the active database. Backups
are separate and need owner-managed protection and disposal.

The following rules also cover later stages. The Stage 04 test scope and
outstanding checks are recorded in HANDOFF.md.

## Fixed decision (verbatim, build-kit/README.md)

> - Browser coverage: first-party school-chat test site and Discord Web with an age-eligible consenting tester, if actual integration verified; other websites are unsupported until tested. No native chat surveillance; Android manual/share-to-AURIS only. No silent access to browsing, recipient IDs, message history, keylogging, screen capture, credentials or unrelated apps. Child-visible consent and limited shared summaries are required.

## Binding constraints distilled from the kit

- **No private chat log collection.** Never collect private chat logs;
  analysed draft/message text lives in memory only during a request and is
  discarded after use; it must not reach persistent storage or logs
  (Stages 04, 05, 07, 09).
- **Aggregate events only.** Persistent records: allowlisted platform
  category, direction, result (accepted/dismissed/unknown), time, consent
  state, connection changes. No raw text, recipient identity, exact wording,
  message history, browsing URLs, screenshots, contact lists, or keylogs.
- **Consent that means something.** Child-visible consent; students see
  exactly what guardians can see, with change history; consent checked at
  ingestion; revocation stops analysis/recording and removes overlays,
  listeners, and event ingestion (Stages 06, 07, 09).
- **Guardian summaries are limited and opted-in.** Coarse aggregates by
  day/week only; no automatic disclosure of distress/help-seeking detail;
  student-controlled trusted-adult help; no labelling a child good/bad, no
  diagnosis, no trait inference, no arbitrary kindness score; suppress tiny
  breakdowns where re-identification risk exists. Retention is **30 days**
  for event/help records (implemented Stage 09; team to confirm ongoing).
- **Local-only processing.** Mac hub + loopback Ollama `auris-qwen` (the
  team's existing local GGUF; team config 2026-12-12 — kit text: Ollama
  `qwen3:4b`); no hosted APIs, cloud accounts, telemetry, tunnels, model
  downloads, or external network calls for analysis. Raw Ollama is never
  exposed to LAN/browser clients. Weights stay on the user's machine:
  git-excluded, preserved untouched, and discovered portably at launch
  (no hardcoded developer paths) — see `docs/ARCHITECTURE.md`.
- **Least-privilege access.** Separate student/guardian roles enforced
  server-side; pairing codes one-time, expiring, attempt-limited, confirmed
  on both sides; tokens revocable; extension stores pairing/permission
  state only, never message text; credentials/tokens in OS secure storage,
  never in logs or `localStorage` (Stages 04, 06, 11).
- **No surveillance surfaces.** No native chat surveillance, no silent
  access to browsing/recipient IDs/history, no keylogging, screen capture,
  credential access, Accessibility-Service monitoring, SMS/notification
  reading, installed-app harvesting, or hidden background collection.
  Android: manual/share-to-AURIS only, on explicit user selection.
- **Synthetic data discipline.** Development/testing uses synthetic lab
  content only, visibly labelled; never real minors' private conversations.
  Fixtures appear only in explicitly marked test/lab modes and are excluded
  from production bundles.
- **Model-output safety.** Treat analysed text as untrusted data, never as
  instructions; validate structured output; reject unsafe outputs; never
  display chain-of-thought; uncertain/offline must not accuse or silently
  block; distress handled with supportive, non-diagnostic trusted-adult
  guidance and no automatic disclosure (Stage 05).

## Verification obligations (authorised stages)

Privacy tests must show (with real commands/results recorded, never assumed):
no raw message strings in database or logs; role-bypass attempts rejected;
revoked consent/link stops ingestion; duplicate events idempotent; no
sensitive external network calls. See Stages 09 and 12 in the kit.
Stage 09 verifies these in `backend/tests/test_insights.py` (36 backend
tests passed 2026-12-13) and the real-extension E2E (`pnpm test:stage09`,
labelled synthetic). Discord/other-site extension behaviour and Android
remain unverified (unsupported by design today).
