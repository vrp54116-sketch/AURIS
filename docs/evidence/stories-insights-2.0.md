# AURIS 2.0 — Stories, Full-Page Reader, Visual Insights & Family Space Evaluation

- **Date:** 13 December 2026
- **Authorisation context:** `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (D-013); `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION`. No release installers built; stopped at the Stories, Insights, and Family Space acceptance gate.
- **Model evaluated:** Local `auris-qwen` (`Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, ID `d277a5c4ad0b`) via loopback Ollama only.

## 1. Architecture Summary

- **Schema migration (`backend/app/migrations/010.sql`):** Upgraded SQLite schema from v9 to v10 preserving existing rows: added `users.reader_font_size` (server-side typography preference, keeping client `localStorage` restricted to `auris-theme` only), recreated `stories` with `CHECK(theme IN ...)` supporting all 8 primary topics plus legacy themes, and added `story_data`, `active_path`, and `reading_pct`.
- **Intelligent Topic Recommendation (`backend/app/stories.py`):** Scores consented 30-day & 7-day aggregate counts plus completed stories across 8 primary topics (`managing frustration`, `friendship and trust`, `handling disagreements`, `understanding different perspectives`, `social exclusion`, `digital responsibility`, `respectful communication`, `online peer pressure`), surfaces neutral evidence-based reasons and a `"Recommended"` badge, allows manual override to any topic, and falls back to a transparent starter topic (`is_starter: true`) when evidence is below threshold or recording is off. Never classifies students negatively or reads raw messages.
- **Progressive Interactive Story Engine (`backend/app/stories.py`):** Replaces monolithic single-call generation with bounded multi-stage structured JSON steps (`PLAN_SCHEMA` + `CH1_SCHEMA`, followed by on-demand `POST /v1/stories/continue` using `CH2_SCHEMA` / `CH3_SCHEMA`), protagonist-POV prompts, Ollama schema grammar compatibility (omitting `minItems`/`maxItems` in `format` and validating lengths in Python), `IncompleteResponse` budget retry, anti-repetition checks, and explicit safety filtering (`BANNED` including self-harm imagery).
- **Full-Page Portal Reader & Cover Artwork (`StoryReader.tsx`, `StoryCoverArt.tsx`):** `createPortal(..., document.body)` renders the distraction-free reader across the full `100vw × 100dvh` viewport outside `.auris`'s `container-type: inline-size`, with Expand, Minimise, Resume, Close, Back, chapter pills, `15–23px` font size persisted in SQLite, theme toggle, Escape / Android back handling, unglassed prose surface, and topic-specific geometric `StoryCoverArt` SVGs.
- **Visual Insights & Guardian Family Space (`InsightsCharts.tsx`, `Insights.tsx`, `Stories.tsx`):** KPI summary strip, animated SVG area/bar trend chart (`ActivityTrendChart`), outcome donut (`OutcomesDonutChart`), circular progress rings (`Acceptance rate`, `Story completion`, guardian `Shared story progress`), theme/platform/direction bar charts, honest empty/unavailable/suppressed (`< 5`) states, Insights → Stories `"Open in Stories"` recommendation card, and Guardian Family Space with explicit sharing chips, help request visibility, and zero leakage of private chat text or story titles/choices.

## 2. Live `auris-qwen` Evaluation Results

Measured directly against local `auris-qwen:latest` on Mac loopback (`127.0.0.1:11434`):

| Run | Topic & Lang | Title | Initial Plan+Ch1 | Ch 2 Branches | Ch 3 Ending | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `story_eval_v2` | `online peer pressure` (`en`) | *The Closet Thread* | 53,181 ms | Branch A: 25,513 ms / Branch B: 58,336 ms | 87,470 ms | Coherent Grades 6–8 scenario; distinct Ch2 paths. |
| `story_eval_v2` | `managing frustration` (`en`) | *The Glowing Circuit* | 34,351 ms | — | — | Single-call initial + Ch1 valid JSON. |
| `story_eval_v2` | `social exclusion` (`en`) | *The Last Game* | 41,979 ms | — | — | Single-call initial + Ch1 valid JSON. |
| `story_eval_v2` | `digital responsibility` (`hi`) | *चित्र रोको* | 129,209 ms | Branch A: 72,549 ms / Branch B: 76,105 ms | `ReadTimeout` | Devanagari token density caused Ch3 timeout. |
| `story_eval_v3` | `handling disagreements` (`en`) | *The Lab Game Night* | 32,546 ms | Branch A: 42,854 ms / Branch B: 50,388 ms | 30,868 ms | Genuine branch divergence (`The Movie Night Plan` vs. `Safety First, Games Second`), Grades 6–8 dialogue. |
| `story_eval_v3` | `digital responsibility` (`hi`) | *चैट के बाहर* | 233,510 ms | — | — | Succeeded via bounded retry; minor Devanagari phrase repetition noted. |
| `tests/stage13.mjs` | `respectful communication` (`en`) | Live UI generation | 60,267 ms | — | — | Verified UI error recovery + `GlassActionButton` promise + `Sweep` reveal. |
| `tests/stage10.mjs` | `digital responsibility` (`en`) | Live UI generation | 46,827 ms | Live Ch2 branch | — | Verified full interactive UI + SQLite persist/resume across sign-out/sign-in + guardian count isolation. |

### Observed Model Limitations (Honest Assessment)

1. **Latency variance:** English Plan+Ch1 generation completes in ~32.5–60.3 s warm (~46.8 s in Stage 10 E2E); Hindi (`hi`) Devanagari tokenizes ~2–3× denser, reaching 129–233 s and risking per-step HTTP timeouts on multi-step branches.
2. **Repetition on longer Hindi spans:** Occasional repeated Hindi bigrams/phrases still appear under 4B Q4_K_M sampling even with anti-repetition checks.
3. **Structured grammar constraints:** Ollama's llama.cpp GBNF compiler returns empty content when `minItems`/`maxItems` are included in JSON schemas (`format`), requiring schemas to omit those keys while enforcing exact array bounds in Python (`backend/app/stories.py`).
4. **Prompt sensitivity:** Concrete title examples in system prompts caused 4B Q4_K_M to echo the example phrasing; keeping prompt rules abstract resolved title copying cleanly in `story_eval_v3`.

## 3. Automated Verification & Visual QA

Verified after final edits:

- **Verbatim Liquid Glass parity:** `diff -rq -x '._*' references/liquid-glass/src/components/liquid-glass packages/ui/src/components/liquid-glass` → exit 0 (0 differences).
- **Monorepo checks:** `pnpm lint`, `pnpm typecheck`, `pnpm test` (`apps/chat-lab` 1/1, `packages/contracts` 1/1, `packages/ui` 3/3, `apps/auris-app` 7/7), and `pnpm build` → exit 0.
- **Backend suite:** `pnpm test:backend` → **62 passed** (including `test_stories.py`, `test_insights.py`, `test_storage.py` v10 upgrade/rollback, `test_health.py`, `test_lan.py`).
- **Stage 13 Visual & Design Token QA (`node tests/stage13.mjs`):** **PASSED** (`routesChecked: 40`, `screenshots: 56`, `activePersistentWebGL2: 4`, `storyErrorRecovered: true`, `storyGenerateMs: 60267`).
- **Playwright Core Suite:** `pnpm exec playwright test tests/e2e/account.spec.ts tests/e2e/app.spec.ts tests/e2e/shell.spec.ts --workers=1 --timeout=120000` → **10 passed, 1 skipped** (`manual check using local Qwen` gated behind `AURIS_E2E_MODEL=1`, covered live by `tests/stage10.mjs`).
- **Stories Live E2E (`node tests/stage10.mjs`):** **PASSED** (`UI generation 46827ms`, starter/personalised recommendation, manual override, full-page portal Expand/Escape/Minimise/Resume, Ch1→Ch2 progressive branching, Back navigation, Insights `"Open in Stories"`, sign-out/sign-in SQLite resume at `19px`, guardian lesson count privacy isolation, `GlassSlideToConfirm` deletion, `320px` zero horizontal overflow).
- **Synthetic Insights + Family Space + Full-Page Portal Reader QA:** Verified seeded metrics (`16` events, `11` offered, `6` accepted, `5` dismissed, `55%` acceptance rate, `1 of 2` / `50%` story completion), `1440×900` portal dialog bounds (`x:0, y:0, width:1440, height:900`), `320px` & `390px` zero overflow, light & dark modes, and guardian privacy isolation in `test-results/stories-insights-qa/` screenshots.
- **Pre-existing caveat (out of scope):** `tests/stage09.mjs` popup flow targets an older `#site` selector in `apps/auris-bridge` superseded by Browser Trials multi-site grants; `auris-bridge` was left unmodified.
