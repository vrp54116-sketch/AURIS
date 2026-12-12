# Team-authored-development checklist

> **Statuses (2026-12-12, `docs/DECISIONS.md` D-013):**
> - `SOFTWARE_DEVELOPMENT`: **AUTHORISED BY PROJECT OWNER** (Stages 01–15
>   independent research, learning and software development; Stage 01
>   complete, Stage 02 in progress).
> - `COMPETITION_ELIGIBILITY`: **PENDING ORGANISER CLARIFICATION**.
> This checklist still records what the *team* must do (Doubt-section
> submission via its own Techfest account, then save the real reply)
> before competition submission/participation. Nothing here is organiser
> approval. See `docs/MASTER_CONFIGURATION.md` §1.

## A. Obtain and record genuine organiser approval (blocking)

- [ ] Submit the exact question in the kit's `TECHFEST-CHECK.md` through the
      official Techfest Doubt section. The kit text to submit is:

  > We are developing AURIS for SparkX J2 KindSpace. We intend to combine contextual text rewriting and personalised educational stories, use MIT-licensed Liquid Glass UI components with attribution, and run Qwen3 4B locally through Ollama without internet or paid AI APIs. Our team plans to use AI-assisted coding tools (Kilo Code, Codex, Antigravity) during preparation, review and understand all code, and document its provenance. Are these tools permitted for pre-competition implementation, including agent-written code, and are these open-source dependencies and the integrated offline model allowed? Is our Python backend with React/Tauri UI and Chrome extension acceptable under the listed generative AI environment stack? Can the completed offline model run during the live demonstration? We will not use external coding assistants during live rounds without explicit judge authorisation. Please clarify any limits or required disclosures.

- [ ] Save the **real response** and the round-specific instructions in this
      project (suggested: append to `docs/COMPLIANCE.md` and keep the original
      message/screenshot/export unedited alongside it). Record date, channel,
      and who submitted/received it. **Never fabricate approval.**
- [ ] Read the response for narrower terms (permitted tools, degree of
      agent-written code, disclosure/provenance duties, live-round limits,
      offline-model limits). If narrower terms exist, enforce them over the
      kit; record them in `docs/COMPLIANCE.md` and `docs/DECISIONS.md`.
- [ ] Confirm the current official problem statement and round rules
      (kit reference: J2 p. 4–5; deliverables p. 2; rules p. 12–13) and the
      ₹5,000 budget cap / bill-of-materials expectation noted in
      `TECHFEST-CHECK.md`. *(Agent extracted the official statement
      read-only on 2026-12-12 — J2 has four "system should" bullets, p. 13
      Rule 6 requires Doubt-section queries; see `docs/COMPLIANCE.md`
      addendum and `docs/SUBMISSION_PACKET.md`. Team confirmation/sign-off
      is still required here.)*
- [ ] Confirm — in writing, from the official statement — the pack's six
      features. The kit files in `build-kit/` do not enumerate a numbered
      six-item list (see `AGENTS.md` §4); the team must supply the
      authoritative enumeration before Stage 01 is re-run. Do not let an
      agent invent it.

## B. Team-authored development while approval is pending

The kit's stated route if AI-authored implementation is not permitted:
"If not permitted, use the specification only to guide team-authored work."
While approval is unresolved, the team may:

- [ ] Use `docs/PRODUCT_SPEC.md`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`,
      and `docs/PRIVACY.md` as a written specification for team-authored
      work (no code exists yet; these are scaffolds, not a build).
- [ ] Draft the synthetic evaluation cases, consent wording, and test plan
      on paper/in docs, keeping team authorship and dates honest.
- [ ] Keep a provenance note: who wrote what, when, and what (if anything)
      an AI tool later contributed. Update `docs/DECISIONS.md`.
- [ ] **Not** run coding agents for competition implementation, and never
      during a live round without explicit judge authorisation.
- [ ] **Not** use real minors' private conversations for development or
      testing (Stage 07/12 constraint). Synthetic, labelled lab data only.

## C. Human-only steps (never delegated silently)

From the kit: "Human steps: competition authorisation, tool/SDK installation
approvals, Ollama model download, Chrome developer-mode installation and
website permission approvals, device pairing, Android APK installation and
actual device checks. Do not give agents unrestricted system permissions,
passwords, payment credentials or permission to disable OS security."

Specific items for this machine (from `docs/ENVIRONMENT_INVENTORY.md`):

- [x] Model source fixed by team decision (2026-12-12): use the existing
      local GGUF (`models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf`) as Ollama
      `auris-qwen`; **do not download another model or use cloud APIs**.
      Later read-only check: Ollama 0.40.22 present and `auris-qwen`
      already registered (ID `d277a5c4ad0b`), not loaded (`ollama ps`
      empty) — registration pre-existed this agent pass.
- [ ] Team to record the GGUF's upstream source + licence (currently
      unrecorded) before any release use/redistribution; keep the file
      preserved/untouched and git-excluded.
- [ ] Authorised stage only: implement portable discovery + automatic
      detect/start/import-if-missing/warm-up + genuine readiness UI.
      No silent installs; any Ollama install needs explicit approval.
- [ ] Decide the Android SDK root / env vars (`ANDROID_HOME` currently
      unset; SDK lives under Homebrew's cmdline-tools directory) and verify
      JDK 25 compatibility with the Android/Tauri tooling before relying on
      it. Any JDK/SDK install or downgrade needs explicit human approval.
- [ ] Note the system volume has only ~3.4 Gi free; keep large caches/SDKs
      and model weights on `/Volumes/SSD` where possible.
- [ ] Chrome developer-mode "Load unpacked" and any website permission
      grants are manual browser actions by the tester.
- [ ] No paid services, no remote push, and no privileged installs are
      authorised by this scaffold.

## D. After approval is recorded (re-run Stage 01 authorised branch)

Only when §A is complete and recorded:

- [ ] Re-read `AGENTS.md` + all `docs/` + the recorded approval (enforce
      narrower terms), inspect existing files and `git status` first.
- [ ] Then, and only then, create the pnpm workspace exactly as Stage 01
      specifies (`apps/auris-app`, `apps/auris-bridge`, `apps/chat-lab`,
      `packages/ui`, `packages/contracts`, `backend/`, `scripts/`, `docs/`,
      `tests/`, `releases/`), pinned versions + lockfiles, smallest honest
      shell, baseline builds.
- [ ] Clone `https://github.com/bilalgursen/liquid-glass` into
      `references/liquid-glass`, recording commit, license, and dependency
      provenance; review the official skill before any
      `npx skills add bilalgursen/liquid-glass`; if incompatible, copy the
      official documentation into local references instead. No arbitrary
      unreviewed agent skills.
- [ ] Define root scripts for lint, typecheck, tests, builds, and release;
      unavailable targets must fail clearly.
- [ ] Local git checkpoint only after reviewable work; no remote push.
      Update `docs/TASKS.md` and `docs/HANDOFF.md` after every stage, and
      never mark an unrun test passed.

## E. Sign-off record

| Field | Value |
|---|---|
| Approval question submitted (date/channel/by) | _not recorded_ |
| Organiser response received (date/channel) | _not received_ |
| Terms / narrower limits | _none recorded_ |
| Six features confirmed from official statement (date/by) | _not confirmed_ |
| Team acknowledgement that implementation is blocked until §A completes | _pending team sign-off_ |
