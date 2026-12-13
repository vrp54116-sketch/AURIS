# Stage 09 verification · 2026-12-13

AI-assisted implementation and automated checks on macOS using a disposable
Hub database, synthetic fixture accounts, the real unpacked Chrome MV3
extension, and the live local `auris-qwen` model in the first-party Chat Lab.
All test text and screenshots are **labelled synthetic**; no real minor's
messages were used.

## What was built

- Consented aggregate events only (`category` + `outcome` columns, migration
  `006.sql`): outcomes distinguish `draft_flagged`, `suggestion_accepted`,
  `suggestion_dismissed`, `confirmed_sent` (student-confirmed choice only),
  and `unknown`. Server-side recording in `/v1/analyze` and signed
  `/v1/bridge/check`, plus signed extension choice events via
  `/v1/bridge/event` (Chat Lab “Use suggestion”, “I will not send this”,
  “I will send as written”). Recording is checked server-side at ingestion;
  when off, nothing is written. Message text never reaches SQLite or logs.
- Student Insights (`GET /v1/insights`) and guardian Family Space
  (`GET /v1/family/{link_id}/summary`): day/Monday-week buckets in the
  supplied timezone, explicit denominator + 30-day retention note,
  protection status with last seen/change and uncertainty. Guardian buckets
  use **bucket + complementary-cell suppression below 5** and only the
  student-chosen per-link breakdowns (`share_outcomes/share_platform/
  share_direction/share_safety`); guardian safety breakdown excludes
  `safe`/`distress`/`uncertain` (only insult, exclusion, harassment, threat).
- Per-link student-controlled sharing (`PUT /v1/family/{id}/sharing`),
  student-initiated help requests only (`POST/GET /v1/family/help`,
  withdraw student-only; distress never auto-posts), manual event purge
  (`DELETE /v1/events/bulk`), 30-day retention purge in `Store.transaction()`.
- Frontend: `Insights.tsx` (glass date reel + tabs, restrained chart,
  5 s polling with offline/stale states), guardian space, per-link sharing
  toggles, help composer, consent/delete explanations. Chat Lab labelled
  synthetic.

## Checks executed and observed results

| Check | Outcome | Evidence |
| --- | --- | --- |
| Backend privacy/access suite (`backend/tests/test_insights.py`, 9 tests): consent-at-ingestion, idempotency + key-conflict 409, text-field rejection 422, student vs guardian aggregates, two-student isolation, stranger/unlinked 404, role bypass 403, suppression <5 + flag gating, revoked link/recording-cut, timezone midnight + Monday-week boundary (Asia/Kolkata vs UTC), no-data/bad-query 422 + duplicate-param 400, help student-only + withdraw, purge + 30-day retention, analyze-records-without-text (marker absent from DB bytes) | `pnpm test:backend` — 36 passed (includes updated legacy identity/storage tests) | `backend/tests/test_insights.py` |
| Real extension E2E: pairing → desired-lab → popup grant → live-model Chat Lab check (unsafe → `draft_flagged`, “Use suggestion” → signed `suggestion_accepted`, safe → `unknown`) → student Insights shows `chat_lab` counts → linked guardian sees publishable bucket (cells ≥5) with no `distress`/marker text → negative paths (401/403/404/422) → help send/read/withdraw → revoke link 404 | `pnpm test:stage09` — **PASSED (labelled synthetic fixture)** | [01-student-insights-synthetic.png](stage09/01-student-insights-synthetic.png), [02-guardian-family-space-synthetic.png](stage09/02-guardian-family-space-synthetic.png) |
| Chat Lab regression with required product flow (desired_lab set in app before popup grant; earlier harness omission correctly cleared by beat-sync) | `pnpm test:lab` — PASSED (grant, rewrite/apply/undo, safe/uncertain, incoming blur, composition/URL/navigation, withdrawal, Hub offline) | `tests/lab.mjs` |
| Bridge regression (non-lab) | `pnpm test:bridge` — PASSED earlier this stage | — |
| Lint / typecheck / unit / build | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` — PASSED 2026-12-13 | — |
| Playwright matrix | `pnpm exec playwright test` — 10 passed, 1 skipped (`AURIS_TEST_MODEL`-gated). First run failed `account.spec.ts` guardian empty-state (spec on `#parent/link` instead of `#parent/family`); fixed navigation + GuardianSpace visibility refetch, targeted re-run passed, full matrix re-run passed | `tests/e2e/` |

## Honest limits

- `confirmed_sent` records the student's own confirmed choice action; it is
  **not** server proof a message was delivered to any person. Chat Lab
  “Post locally” posts only inside the synthetic page.
- Guardian breakdowns are complementary-suppressed: a bucket may publish a
  total while a breakdown stays hidden if any cell <5 (by design — prevents
  subtraction disclosure).
- Discord and all non-Chat-Lab sites remain unsupported; Android is
  manual/share-to-AURIS only (later stages). Model semantic quality limits
  from Stage 05 still apply (recorded in `docs/MODEL_EVALUATION.md`).
