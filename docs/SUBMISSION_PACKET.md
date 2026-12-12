# Submission packet — Techfest Doubt section (ready to submit by the team)

> **Status: PREPARED, NOT SUBMITTED.** Prepared 2026-12-12 (second pass)
> from `TECHFEST-CHECK.md`. An agent cannot submit this for the team: the
> official channel requires the team's own registered Techfest account, and
> credentials/passwords must never be shared with an agent. Nothing in this
> file claims a submission was sent or a reply received.
> Gate remains: `BLOCKED_PENDING_APPROVAL` (see `docs/COMPLIANCE.md`).

## Why this packet exists (official statement, verified by extraction)

Official SparkX statement (13 pp., SHA-256
`12ea7bc6af5eb459657e8daedf8053989c5beaa6847ab9500f4b0ba7d0cfb30a`;
extracted read-only 2026-12-12 — see `docs/COMPLIANCE.md` addendum):

- p. 12, General Rule 1: "All teams must register on techfest.org to receive
  an official Team ID for tracking and submissions." Team size maximum 4.
- p. 13, General Rule 6: "All contest queries must be submitted through the
  official portal's Doubt section." — the required channel for this question.
- p. 12, General Rule 4: "Submissions must represent the team's original
  work. Using external AI tools during live rounds is strictly prohibited
  unless explicitly authorized by judges." (Pre-competition agent-written
  code is **not** settled by the statement; that is what the question asks.)
- p. 13, General Rule 5: hardcoded test-passing solutions "will be flagged
  during manual review and penalized or disqualified."
- p. 12: "Maximum total prototype/project cost must not exceed ₹5,000 INR"
  with a bill of materials presented at evaluation.

## Team steps (in order)

1. Register the team on techfest.org; record the official Team ID here:
   `Team ID: ____` (max 4 members; one registration per person — p. 12
   Rule 2 disqualifies duplicate registrations).
2. Open the portal's Doubt section; choose the category the portal offers
   for this query (SparkX / Junior Generative AI / J2 KindSpace, if listed).
3. Paste the exact question text below (no edits to meaning; adding Team ID
   / grade category if the form asks is fine).
4. Submit. Record: `Submitted by / date-time / channel / reference-id (if any): ____`
5. When the reply arrives, save it **unedited** (export/screenshot + verbatim
   text) in this project and append it to `docs/COMPLIANCE.md`; record any
   narrower terms in `docs/DECISIONS.md`. Never fabricate a submission,
   reference id, date, or reply.

## Exact question text (verbatim from TECHFEST-CHECK.md)

> We are developing AURIS for SparkX J2 KindSpace. We intend to combine contextual text rewriting and personalised educational stories, use MIT-licensed Liquid Glass UI components with attribution, and run Qwen3 4B locally through Ollama without internet or paid AI APIs. Our team plans to use AI-assisted coding tools (Kilo Code, Codex, Antigravity) during preparation, review and understand all code, and document its provenance. Are these tools permitted for pre-competition implementation, including agent-written code, and are these open-source dependencies and the integrated offline model allowed? Is our Python backend with React/Tauri UI and Chrome extension acceptable under the listed generative AI environment stack? Can the completed offline model run during the live demonstration? We will not use external coding assistants during live rounds without explicit judge authorisation. Please clarify any limits or required disclosures.

Context the team may add only if the portal invites it (all from the kit):
fixed local-first stack (React/Tauri/WXT/FastAPI/SQLite, Ollama `qwen3:4b`
on loopback, no hosted/paid APIs); ₹5,000 budget cap with BOM; original-work
intent with provenance documentation.

## On receipt of the reply

- [ ] Reply saved unedited in `docs/COMPLIANCE.md` with issuer/date/channel.
- [ ] Narrower terms extracted into `docs/DECISIONS.md` and enforced over
      the kit where they conflict.
- [ ] `docs/TASKS.md` unblocked only for the scope the reply actually permits.
- [ ] If refused/no reply: team-authored route only (specification guides
      team-authored work; no coding agents for competition implementation,
      none during live rounds without explicit judge authorisation).
