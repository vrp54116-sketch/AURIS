# DEMO_GUIDE.md — Judge Presentation & Local Rehearsal Guide

> **Status:** Complete (`T19`, `T27`). Rehearsed in Playwright production preview (`vite preview`) including offline traversal across all 8 chapters (`/present`) and client-side navigation to `/download`.

## 1. Presentation Route (`/present`)
- **Shared Scene Spine:** Uses the exact same `SceneDirector` and 8-chamber `ObservatoryEngine` as `/`, ensuring identical camera framing without webpage scroll bars.
- **Presentation Defaults:**
  - Audio starts **OFF (`Sound: Off`)** so judge rooms are never surprised by unexpected speaker playback.
  - Presenter narration notes start **hidden** (`aside[aria-label="Presenter narration notes"]` unmounted until toggled).
  - Visual quality starts at `high` (with Menu `Tier` selector to step down cleanly to `medium` or `low` on constrained laptops).

## 2. Keyboard Map (`/present`)
| Key | Action | Scope / Safeguard |
|---|---|---|
| `ArrowRight` or `Space` | Advance to next chamber (`01` → `08`) | `Space` yields to normal button/link activation when a control has keyboard focus; disabled inside form inputs |
| `ArrowLeft` | Return to previous chamber | Smooth or instant transition honoring `prefers-reduced-motion` |
| `Home` | Jump to Chamber `01` (*The Awakening*) | Instant reset to start |
| `End` | Jump to Chamber `08` (*The Exit*) | Lands directly on app handoff & route buttons |
| `N` | Toggle Presenter Narration Notes drawer | Hidden by default; reveals structured bullet + evidence provenance per chamber |
| `M` | Toggle Web Audio Soundscape (`Sound: On` / `Sound: Off`) | Requires user gesture; cancels active cues on mute |
| `F` | Toggle fullscreen presentation mode | Fallback gracefully ignored if blocked |
| `Esc` | Close Scene `05` Inspect Overlay or exit fullscreen | Never navigates away unexpectedly |

## 3. Recommended 3–5 Minute Pacing Script
1. **01 The Awakening (~20s):** Let the core ignite quietly. Emphasize the pause before impulse (*"Find kinder words"*).
2. **02 The Unsent Word (~25s):** Call out the smoked glass boundary holding back `"You never listen. You're ruining everything."` — drafted locally, zero servers involved.
3. **03 Refraction (~45s):** Toggle `Flagged` → click `Replace` to watch optical lens refraction into calmer wording; then switch to `Safe` → click `Replace` to demonstrate **`Not needed · draft kept`** (no unnecessary rewriting). Point out the mandatory `"Illustrative demo • not live AI"` label.
4. **04 The Network (~30s):** Toggle `Branch: Dark` / `Active`, clarifying verified scope (`Chat Lab`) vs synthetic DOM (`WhatsApp Web / Discord Web / Instagram Direct`) vs unsupported surfaces.
5. **05 The Inner Core (~35s):** Open `Inspect Layers` (`GlassDialog`) to walk through the architectural separation between transient local inference (`auris-qwen` loopback) and minimal 30-day aggregate counts; close with `Esc`.
6. **06 The Living Book (~35s):** Select `Ask what happened` or `Leave the group` on the branching book and explain `<5` complementary suppression for guardian summaries without exposing private chat logs.
7. **07 The Product Gallery (~40s):** Cycle through verified AURIS 2.0 macOS screenshots (`Today`, `Rewrite`, `Insights`, `Stories`, `Family`, `Bridge`), clicking `Inspect Shot` for full-resolution proof while noting Android APK hardware runtime remains unverified.
8. **08 The Exit & App Handoff (~20s):** Use the explicit **`Command–Tab`** reminder on Scene 08 to switch from Chrome/WebView directly into the locally launched `AURIS.app` for live local AI verification (avoiding unverified custom URL schemes).

## 4. Pre-Demo Offline Rehearsal Checklist
- Build clean preview locally inside `auris-website/`: `pnpm run build && pnpm run preview`.
- Verify `/present` deep-link refresh works with zero console errors.
- Keep `AURIS.app` and `Ollama` warmed beforehand if switching to the real app via `Command–Tab`.
- Keep truthful boundaries clear if asked by judges: macOS DMG is Apple Silicon ad-hoc signed (not notarised), Android APK runtime is unverified on hardware, live external chat integrations are synthetic DOM only, and SparkX competition eligibility remains `PENDING ORGANISER CLARIFICATION` (`D-013`).
