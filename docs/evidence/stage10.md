# Stage 10 evidence — AURIS Stories (educational support, not judgement)

All accounts, events and stories in this evidence are **labelled synthetic
fixtures** on a disposable Hub (`AURIS_TEST_LAB=1`). Generation itself is real:
the local `auris-qwen` model (Ollama loopback) produced every story below.
No message text, names, recipients or other personal data were sent to the
model — generation input is exactly `{theme, language, grade}`.

## What was built

- **Neutral suggestion, no fabrication.** `GET /v1/stories/suggest` computes a
  suggestion server-side from the student's own consented aggregate event
  counts only (current Monday-start week, student role only). A topic is
  suggested only when a single pattern reaches **5 events** in an active week;
  below that, with recording off, or with mixed patterns, `suggested` is null
  and the explanation says so plainly. The student may pick any other topic
  or decline ("Not now").
- **Live structured generation.** `POST /v1/stories/generate` (student +
  explicit consent required) calls `auris-qwen` with a JSON schema requiring
  exactly 3 scenes. Output is validated and sanitised server-side: title,
  introduction, 3 scenes × 2 choices with a distinct consequence each,
  reflection, practical next step; grade 6–8 reading level; fictional
  names/settings; rumours separated from verified facts; forced apologies and
  tolerate-abuse phrasing rejected; HTML/link injection rejected; choice ids
  normalised positionally (live outputs arrive as `s2-1cb`/`s-2cb`).
  Token budget 900 (en) / 1600 (hi) — Hindi Devanagari JSON truncates at 900;
  story calls use a 110 s client timeout (the shared analyzer client is 30 s).
  Cancellation via disconnect polling → HTTP 409; a failed/cancelled creation
  keeps the previous story visible. No fake progress, no simulated responses.
- **Student-approved local storage.** Nothing is saved until the student
  presses "Save this story" (`POST /v1/stories`, migration 007). Progress and
  choices persist per story (`PUT /v1/stories/{id}/progress`); delete via
  slide-to-confirm; bulk event purge also removes stories. Stories are
  student-only: parents/students/strangers get 403/404.
- **Guardian sees coarse counts only, opt-in.** Per-link `share_lessons`
  (default off, student-controlled). `GET /v1/family/{id}/lessons` returns
  only `{student_grade, completed, approved, period}` for the last 30 days —
  never titles, choices, or content (asserted in tests and e2e).
- **Frontend.** `Stories.tsx`: suggestion card, topic/language selects
  (English / हिन्दी), genuine model-readiness gating, original upstream
  `GlassActionButton` — `onAction` returns the real generation promise,
  `pendingLabel="Creating story…"`, `successLabel="Story ready"`,
  `errorLabel="Try again"`, `resetAfter=2500` — with
  `sweep={{ from: 'top', change: revealStory }}` so the reader is revealed
  by the sweep's view transition only after validated success (the button's
  documented fallback still calls `change` under reduced-motion/no-WebGL).
  Interactive reader: choices show their consequence, back/continue/finish
  navigation, reflection + practical next step, save/discard, saved list.

## Verification (observed, 2026-12-13)

- `pnpm test:backend` — **44 passed** (8 new Stage 10 tests in
  `backend/tests/test_stories.py`: suggestion threshold/no-fabrication,
  content-safety validation incl. forced-apology/tolerate-abuse rejection,
  consent + role gating, invalid/offensive/offline generation, cancellation
  (409), save/progress/delete, parent opt-in lessons with no title/choice
  leakage, migration 007 upgrade).
- `pnpm test:stage10` — **PASSED**: seeded 6 consented aggregate events →
  suggestion `respectful disagreement`; chose the *novel* theme
  "checking before forwarding"; UI generation **15,445 ms**; branching
  choices + consequences rendered; story appeared in saved list only after
  explicit approval; guardian lessons `approved:1` with no title/choice ids;
  slide-to-delete (keyboard `End` — the component's documented path, same
  `commit()` as a full drag) removed it; mobile (320px) no horizontal
  overflow. Screenshots in `stage10/` (labelled synthetic).
- Live API (`tests/stage10-live.mjs`, real model): recording-off → no
  suggestion; "checking before forwarding" EN 200 in 28.4 s, "joining a
  group" EN 200 in 19.6 s (both saved); Hindi initially 503 (900-token
  truncation → fixed budget + timeout), then validated live (38.0 s);
  empathy EN validated (16.2 s). One intermittent safety-filter rejection on
  English "checking before forwarding" was correctly surfaced as
  "could not be created safely — try again"; retry validated (12.5 s).
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` — passed.

## Bugs found by live testing (fixed)

1. **One-scene grammar:** prediction schema `list[dict]` capped at 3 let
   Ollama stop after 1 scene (3/3 attempts). Fixed with a fixed 3-tuple of
   typed scenes/choices so the schema requires exactly 3.
2. **Hindi truncation:** Devanagari JSON hit the 900-token budget mid-object
   (`done_reason=length`) → 1600 budget + per-call 110 s timeout.
3. **Choice-id spelling:** model emitted `s2-1cb`/`s-2cb` → positional
   normalisation instead of rejection (content checks unchanged).

## Remaining / not claimed

- Headless Chromium took the sweep's no-WebGL/reduced-motion-style fallback
  path (`change` still called); the full visual sweep animation was not
  captured as video in this environment. Native Tauri WebGL sweep remains a
  Stage 11/14 packaged-app check.
- Story quality varies by generation (small local model); every output is
  schema- and safety-validated, and failures surface honestly for retry.
- Next technical stage is 11. Competition status unchanged
  (`PENDING ORGANISER CLARIFICATION`).
