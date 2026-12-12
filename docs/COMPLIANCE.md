# Compliance

> **`SOFTWARE_DEVELOPMENT`: `AUTHORISED BY PROJECT OWNER`** (independent,
> non-competition research, learning and software development across Stages
> 01–15; `docs/DECISIONS.md` D-013).
> **`COMPETITION_ELIGIBILITY`: `PENDING ORGANISER CLARIFICATION`.** No
> genuine Techfest organiser approval has been recorded in this workspace.
> This file preserves the evidence of that absence and is where the real
> response must be saved when it exists. **Never fabricate approval or
> misrepresent authorship.**

## Approval record

| Field | Record |
|---|---|
| Genuine organiser approval of pre-competition AI-assisted implementation | **ABSENT** |
| Approval date / channel / issuer | _none recorded_ |
| Narrower terms | _none recorded_ |
| Round-specific instructions saved in project | _none saved_ |
| Live-round coding-agent permission | _none recorded (explicit judge authorisation required by the kit)_ |

## Evidence for "absent" (searches performed 2026-12-12)

1. **Workspace root** `/Volumes/SSD/AURIS ` — empty at inventory time
   (32K, no files), and not a git repository. No approval document exists
   there.
2. **Kit** `/Users/vanshpatel/Downloads/build-kit/` (extracted from
   `AURIS_Build_Kit.zip`; 17 files) — read in full. The only authorisation
   material is `TECHFEST-CHECK.md`, which instructs the team to submit a
   question and "Save the real response and round-specific instructions in
   the project; never fabricate approval." No response is included in the
   kit or the zip.
3. **Full-text search** of the kit plus
   `/Users/vanshpatel/Downloads/AURIS_15_Master_Prompts.md` for `approv`,
   `organiser`, `organizer`, `authoris`, `authoriz`, `permission`, `SparkX`,
   `Techfest`, `Doubt section`, `judge` — hits are only the instructions to
   obtain approval and unrelated uses of "permission" (browser/extension
   permissions). No organiser grant.
4. **Filename searches** under Downloads, Desktop, Documents, and the
   AURIS root for names containing approval/organiser/organizer/techfest/
   sparkx/authoris/authoriz/response — the only relevant hit is
   `build-kit/TECHFEST-CHECK.md`. Unrelated `*response*` files on Desktop
   belong to other projects and contain no SparkX/Techfest approval.

Conclusion: the approval gate in Stage 01 is **not met**. The authorised
implementation branch must not run. This scaffold is the maximum output the
kit permits in this state.

## What `TECHFEST-CHECK.md` says (verbatim)

> # Competition authorisation — team action required
>
> Submit through the official Techfest Doubt section. Save the real response and round-specific instructions in the project; never fabricate approval.
>
> > We are developing AURIS for SparkX J2 KindSpace. We intend to combine contextual text rewriting and personalised educational stories, use MIT-licensed Liquid Glass UI components with attribution, and run Qwen3 4B locally through Ollama without internet or paid AI APIs. Our team plans to use AI-assisted coding tools (Kilo Code, Codex, Antigravity) during preparation, review and understand all code, and document its provenance. Are these tools permitted for pre-competition implementation, including agent-written code, and are these open-source dependencies and the integrated offline model allowed? Is our Python backend with React/Tauri UI and Chrome extension acceptable under the listed generative AI environment stack? Can the completed offline model run during the live demonstration? We will not use external coding assistants during live rounds without explicit judge authorisation. Please clarify any limits or required disclosures.
>
> Official PDF states that submissions must be original team work, external AI tools in live rounds require explicit authorisation, and hardcoded test-passing workarounds may be penalised or disqualified. It lists AI coding guidance as a reference but does not settle the proposed degree of agent implementation. The project budget cap is ₹5,000 and a bill of materials is expected. Additional round rules may apply. The kit does not certify compliance.

The kit also states (README.md, "Start here"): "Do not proceed with
AI-authored implementation unless the organisers confirm that your intended
development workflow is permitted. If not permitted, use the specification
only to guide team-authored work. Never use coding agents during a live
round unless judges explicitly allow it."

## Source references (from build-kit/README.md, verbatim)

- Official problem statement: https://techfest.org/media/compiProbStatement/SparkX_Techfest_2026_6bRZw7R.docx_5_compressed.pdf (J2 p. 4–5; required deliverables p. 2; rules p. 12–13)
- Liquid Glass: https://liquidglass.onemorethink.dev/ ; https://github.com/bilalgursen/liquid-glass ; https://liquidglass.onemorethink.dev/docs/ai ; https://liquidglass.onemorethink.dev/docs/sweep ; https://liquidglass.onemorethink.dev/docs/action-button
- Ollama: https://ollama.com/library/qwen3:4b ; https://docs.ollama.com/capabilities/structured-outputs
- Chrome: https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world ; https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions
- Tauri: https://v2.tauri.app/distribute/ ; https://v2.tauri.app/distribute/dmg/

## Addendum 2026-12-12 (second pass) — attachment re-checked, statement extracted

- The team re-attached `TECHFEST-CHECK.md`; its SHA-256
  (`e0fec4308eb9177dc5f4447cd246fff2fdb56992331ad175bbc6bc7aeba50559`)
  matches the kit copy exactly. It contains **no organiser response** — it
  is the question to submit. Filename re-searches of the AURIS root,
  Downloads, Desktop, and Documents again found no approval record.
  Approval remains **absent**; gate unchanged.
- The official statement was downloaded read-only from the URL above
  (193,586 bytes, 13 pages, SHA-256
  `12ea7bc6af5eb459657e8daedf8053989c5beaa6847ab9500f4b0ba7d0cfb30a`) and
  its text extracted in temporary space (pypdf installed only to a temp
  target, not into this project or system-wide). Verified findings:
  - J2 "The system should" (p. 5) lists **four** requirements (analyse/
    transform text/chats/images to detect cyberbullying, misinformation,
    emotional distress; generate context-aware uplifting educational
    responses; embed safeguards/content filters; raise awareness via
    text/visuals/interactive stories) — **not six**. The kit's "six
    features" phrase still has no verbatim referent and remains unverified.
  - p. 12 Rule 4: original work; external AI tools in live rounds strictly
    prohibited unless explicitly authorized by judges. p. 13 Rule 5:
    hardcoded test-passing responses penalised/disqualified. p. 13 Rule 6:
    all contest queries via the official portal's Doubt section. p. 12:
    register for a Team ID; max 4 members; ₹5,000 cap + BOM. p. 2–3 stack
    lists Python 3.10+/LangChain/HF/Streamlit/Vertex/OpenAI-Gemini APIs —
    whether the kit's local-only Ollama stack is acceptable is precisely
    what the submitted question asks; the statement does not settle
    pre-competition agent-written code.
  - J2 resources (p. 5) include "Guide on using AI for coding" as a
    reference video only — not an authorisation.
- A ready-to-submit packet was prepared: `docs/SUBMISSION_PACKET.md`.
  Submission must be made by the team through its own registered account;
  no submission has been sent and no reply received by an agent.

## Model-configuration note (team direction ≠ organiser approval)

The team's `auris-qwen` configuration (2026-12-12, `docs/DECISIONS.md`
D-007) records *which local model* the work must use. It is not an
organiser response and does not change the status above: no genuine
approval has been recorded, the submitted-question packet
(`docs/SUBMISSION_PACKET.md`) is still unsubmitted, and the official
statement (extracted above) still does not settle pre-competition
agent-written code or whether the local-only Ollama stack / offline live
demo are acceptable. Those questions remain exactly as asked. When/if a
reply arrives, its terms govern this configuration too (e.g. if organisers
require a different stack or disclosures, D-007 must be revised).

## When approval arrives — record it here

Append, unedited: issuer, date, channel, exact terms/limits, permitted
tools and degree of agent-written code, disclosure duties, live-round and
offline-model conditions, and any expiry/round scope. Then record the
enforced terms as a decision in `docs/DECISIONS.md` and unblock
`docs/TASKS.md`. Until then this file's status stays
`BLOCKED_PENDING_APPROVAL`.

## Addendum 2026-12-12 (master recovery) — corrected three-status model

The previous blanket `BLOCKED_PENDING_APPROVAL` conflated competition
eligibility with ordinary technical preparation. The official
statement (re-downloaded this recovery; 193,586 bytes, SHA-256
`12ea7bc6…cfb30a` — unchanged) restricts: original work, no external
AI tools **during live rounds** unless explicitly judge-authorised
(p.12 R4), no hardcoded test-passing solutions (p.13 R5), Doubt-section
queries (p.13 R6), Team ID/₹5,000 BOM (p.12). It contains no rule
against development-environment setup, open-source inspection, or
local model testing, and does not settle pre-competition agent-written
code. Project-owner correction recorded (Decisions D-008):

| Status | Value |
|---|---|
| Preparation (env setup, deps, reference inspection, model validation) | AUTHORISED BY PROJECT OWNER — Stage 01 preparation executed |
| Organiser clarification | **PENDING** (`docs/SUBMISSION_PACKET.md`, unsubmitted) |
| Submission eligibility / agent-led competition implementation | **NOT YET CONFIRMED** |
| External AI in live rounds | **NOT AUTHORISED** |

No organiser approval is claimed. Per owner instruction this recovery
did not search unrelated personal Downloads/Desktop/Documents; only
explicitly provided evidence was considered (none new). Technical
readiness and competition authorisation are tracked separately from
here on.

## Addendum 2026-12-12 — Permanent Development Scope Clarification (D-013)

Project-owner instruction permanently separates two independent statuses:

| Status | Value | Scope |
|---|---|---|
| `SOFTWARE_DEVELOPMENT` | **AUTHORISED BY PROJECT OWNER** | Independent, non-competition research, learning, design implementation, technical integration, testing, and packaging (Stages 01–15). Proceeds sequentially on technical acceptance gates without repeatedly blocking on pending organiser clarification. |
| `COMPETITION_ELIGIBILITY` | **PENDING ORGANISER CLARIFICATION** | Techfest competition submission and live-round participation remain subject to genuine organiser reply (`docs/SUBMISSION_PACKET.md`), official SparkX rules, team authorship, and provenance disclosures. Live-round external AI remains **NOT AUTHORISED**. |

Nothing in this clarification constitutes organiser approval, waives
official competition rules, or permits fabrication of approvals,
authorship, or test results. All technical acceptance gates, privacy
protections, security boundaries, and third-party attributions remain
mandatory.
