# Stage 13 Visual QA, Responsive, Performance, Accessibility & Branding Audit

> **Status:** Automated & screenshot audit complete (`pnpm test:stage13` passed, 40 routes, 56 screenshots, 0 console/page errors). **Team light/dark visual review + explicit approval** and **native macOS WKWebView / Android WebView device runtime checks** remain required before release (Stage 11/12 open gates preserved).
> **Governed by:** `AGENTS.md` (D-013 two-status model: `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER`; `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION`), `docs/MASTER_CONFIGURATION.md`, `docs/DESIGN.md`.

---

## 1. Platform & WebView Capability Separation

| Target Surface | Environment Tested | WebGL2 / Sweep Capability | Visual & Runtime Status |
|---|---|---|---|
| Desktop Web / Vite bundle (`apps/auris-app`) | Chromium (`Playwright` headless, `--use-gl=angle --use-angle=swiftshader-webgl`) on macOS `arm64` | WebGL2 available (SwiftShader software rasterizer); `startViewTransition` available; `TURN` / `PALETTE` Sweep active | **Verified** across 40 routes, 56 screenshots, 0 console/page errors |
| WebGL2-unavailable & `prefers-reduced-motion: reduce` | Chromium with `webgl2`/`webgl` mocked to `null` + `reducedMotion: 'reduce'` | GlassLayer/Sweep CSS fallback + `AurisSwitch` accessible CSS switch fallback (`data-auris-switch-fallback="css"`) | **Verified** (`settings-390-webgl-fallback-light.png`, `settings-390-webgl-fallback-dark.png`) |
| Chrome MV3 Bridge + Chat Lab | Chromium persistent context loading built unpacked `.output/chrome-mv3` + local Vite preview | Standard DOM + CSS surfaces + `--ring` focus rings | **Verified** (`bridge-popup-{light,dark}.png`, `chat-lab-1440-{light,dark}.png`; Chat Lab stays light-surface scoped) |
| Native macOS Shell (`AURIS.app`, WKWebView) | macOS `WKWebView` / Tauri 2 window | Native GPU WebGL2 / `startViewTransition` depends on WKWebView version & Metal compositor | **Not runtime-tested in Stage 13** (DMG/Tauri shell built/checked in Stage 11/12; native `WKWebView` visual/resize verification still required on hardware) |
| Native Android Client (`apps/auris-app/src-tauri/gen/android`, Android WebView) | Android System WebView + IME + system bars | Hardware WebGL2 varies by GPU/driver; CSS fallback applies when WebGL2 is unavailable | **Not device-tested in Stage 13** (AURIS icons + `adjustResize` manifest updates applied; Android APK rebuild + real device IME/safe-area/WebView verification required) |

---

## 2. Verbatim Upstream Parity & Measured Token Comparison

- **Verbatim upstream copy check:** `diff -rq -x '._*' references/liquid-glass/src/components/liquid-glass packages/ui/src/components/liquid-glass` exited `0` (40 files byte-for-byte identical, including `TURN`, `PALETTE`, GLSL shaders in `engine.ts` / `glass-sweep.ts` / `glass-wave-renderer.ts` / `controls/glass/shaders.ts`, spring constants, and CSS fallbacks).
- **Computed CSS token parity (`docs/evidence/13/tokens-comparison.json`):**
  - Measured in both Light (`data-theme="light"`) and Dark (`data-theme="dark"`) against `docs/evidence/02/reference/measured-tokens.json`: `--background`, `--foreground`, `--muted`, `--muted-foreground`, `--faint`, `--stage`, `--surface`, `--code`, `--border`, `--border-strong`, `--rail`, `--node`, `--brand`, `--ring`, `--kind-new`, `--kind-improved`, `--kind-fixed`, `--kind-removed`, `--font-sans`, `--font-display`, `--font-mono`, `--ease-out`, `--ease-in-out`, `--ease-drawer`, `--ease-css`.
  - **Result:** `lightDiffs: []`, `darkDiffs: []` (after adding `--ease-drawer` and `--ease-css` to `:root` in `packages/ui/src/styles/liquid-glass.css` so Tailwind v4 production builds do not strip them).

---

## 3. Defects Found by Inspection & Fixed in Stage 13

1. **Production CSS ease tokens pruned:** `--ease-drawer` and `--ease-css` were inside `@theme inline` and omitted when unreferenced by utilities -> declared explicitly on `:root` in `packages/ui/src/styles/liquid-glass.css`.
2. **`Switch` WebGL2 fallback gap:** Upstream `controls/Switch.tsx` renders an invisible/empty slot when WebGL2 is unavailable -> created `AurisSwitch` in `packages/ui/src/brand/AurisSwitch.tsx` (without touching verbatim `controls/`) which renders verbatim upstream `Switch` when WebGL2 is available (1 probed context immediately released with `loseContext()`) and an accessible 44px-tall CSS toggle (`#3291FF` active / `--stage` track, white knob) when WebGL2 is missing (`settings-390-webgl-fallback-{light,dark}.png`).
3. **`GlassDateReel` invisible off-fold on compact screens:** Default `intro={true}` kept reels at `opacity: 0` when scrolled below the fold on `320x640` / `390x420` -> passed `intro={false}` and added labelled `.auris-date-group` wrappers (`Start date` / `End date`) in `apps/auris-app/src/Insights.tsx`.
4. **Insights bar chart collapsed height:** `.auris-chart` lacked an explicit height under flex rules and rendered without numeric labels -> added `height: 136px`, framed `.auris-chart-card`, value labels, and period labels in `shell.css` + `Insights.tsx`.
5. **Family Space Insights CORS preflight + masked error bug:** `backend/app/security.py` rejected `OPTIONS` preflight requests carrying `Authorization` on `/v1/family/*/summary` and `/v1/stories/suggest` with HTTP `400` before `CORSMiddleware`, AND `GuardianSpace` in `Insights.tsx` resolved a synthetic empty `Summary` when `qs === ''` that masked offline/error alerts -> allowed `OPTIONS` alongside `GET` in `security.py` and rejected properly in `GuardianSpace`.
6. **Compact/landscape IME & Android safe-area overlap:** Fixed bottom `.dock` (`position: fixed`) overlapped form buttons on short landscape/IME viewports and `.workspace` bottom padding risked clipping -> unfixed `.dock` at `@media (max-width: 700px) and (max-height: 460px)`, increased `.workspace` bottom padding to `calc(92px + env(safe-area-inset-bottom))`, and added `android:windowSoftInputMode="adjustResize"` in `AndroidManifest.xml`.
7. **Toast `<ol>` decimal marker (`1.`):** Visual inspection of `today-1440-light.png` / `today-320-light.png` caught `.auris ol { list-style: decimal }` leaking a `"1."` list numeral onto `GlassToaster`'s `<ol>` -> scoped decimal numbering to `.auris main ol` in `shell.css` and verified `"1."` gone in updated captures.
8. **320px Story slide-to-delete truncation & ActionButton error/pending contrast:**
   - Updated saved-story rows to wrap cleanly (`auris-story-actions` + `auris-story-slide` with `GlassSlideToConfirm size="md"` matching 48px row height).
   - Fixed copy-paste `"Remove start-at-login"` text on `HubPanel.tsx`'s LAN disable slider (`"Slide to turn phone off"`).
   - Fixed invalid nested `<button>` inside `<p>` on Student Family help withdraw row (`Account.tsx`).
   - Switched `Create story` `GlassActionButton` in `Stories.tsx` from `material="tinted"` + conflicting dark utility classes (which caused low contrast on `Try again` and `Creating story…` seen in screenshots) to `material="clear"` so `data-[glass-tone]` maintains legible contrast across idle, pending, success, and error states in both themes.
9. **Branding & Touch Targets:**
   - Generated original AURIS PNG icons for Android mipmaps (`mdpi`–`xxxhdpi`), updated Android `ic_launcher_background.xml` / `ic_launcher_foreground.xml` / `colors.xml`, and generated Chrome MV3 extension icons (`16/32/48/128.png`) wired in `apps/auris-bridge/wxt.config.ts`.
   - Enlarged checkbox hit area via `.agreement input::after { inset: -11px }` (`44×44` px target) and ensured `min-height: 44px` + `--ring` focus rings in Chat Lab and AURIS Bridge popup.

---

## 4. Measured Benchmarks, Context/Leak Hygiene & Error-Path Results (`metrics.json`)

| Metric | Measured Result | Conditions / Notes |
|---|---|---|
| Routes audited (`auditLayout`) | **40** checks, **0** horizontal overflows (`overflow: false`), **0** console/page errors | Widths `320`, `360`, `390`, `768`, `1024`, `1440`, `1920`, `568×320` landscape, `844×390` landscape, resize sequence (`1440 -> 700 -> 360 -> 1100`), `200%` zoom, `390×420` IME |
| Theme Sweep (`toDark` / `toLight`) | `toDark`: `3927 ms`, `128` frames, avg `30.84 ms` (`p95 66.7 ms`, ~`32.4 fps`)<br>`toLight`: `3596 ms`, `116` frames, avg `31.16 ms` (`p95 66.6 ms`, ~`32.1 fps`) | Chromium SwiftShader software rasterizer (not GPU hardware); native GPU Metal/Vulkan runs faster; both completed cleanly with `0` lingering sweep/lean canvases |
| Keyboard Focus Ring (`Tab`) | `outlineWidth: "3px"`, `outlineStyle: "solid"` on focused `<a>` | Verified with `Tab` navigation in Welcome/App |
| Onboarding completion | `1330 ms` (`Continue without extension` -> `#student/today`) | Clean transition without stuck loading state |
| Connection Action (`Connect extension`) | `278 ms`, `codeRequestsSent: 1` | Exactly 1 backend `/v1/devices/code` request issued (no duplicate requests); button restored cleanly |
| Local Qwen Rewrite (`auris-qwen`) | `1334 ms` | Real local backend + Ollama `auris-qwen` call; surfaced `Local AI · insult` safety card |
| Local Qwen Story error recovery & generation | Error recovery: `true` (`503` surfaced alert, preserved `A Calm Reply in Group Chat`, button enabled as `Try again`)<br>Real Qwen Story generation: `16698 ms` | Generated Scene `Part 1 of 3` with two interactive choices in Light & Dark (`stories-reader-1440-{light,dark}.png`) |
| Offline / Hub-unreachable state | Verified in Light & Dark at `390×844` | Shows explicit `Insights unavailable offline` card with zero fabricated numbers |
| WebGL2 Contexts & Leak Checks | Active persistent WebGL2: **4** (`<= 4` upstream singletons: engine, controls runtime, gather, wave renderer); `newContextsAcrossSixRouteChanges: 0`; `lostContexts: 1` (single startup `AurisSwitch` probe released immediately) | `resizeObserversCreated: 86`, `resizeObserversDisconnected: 84` (remaining 2 are active mounted components on Today); `bodySweepCanvasesRemaining: 0` (excluding upstream `Wave` 2D hidden `visibility: hidden` cache); `idleRafCalls1s: 0`, `idleWebGLDraws1s: 0` |

---

## 5. Evidence Index (`docs/evidence/13/`) & Explicit Team Review Gate

- **Machine-readable evidence:** [metrics.json](file:///Volumes/SSD/AURIS%20/docs/evidence/13/metrics.json), [tokens-comparison.json](file:///Volumes/SSD/AURIS%20/docs/evidence/13/tokens-comparison.json).
- **Selected visual pairs for team Light / Dark review (56 PNGs total in `docs/evidence/13/`):**
  - Welcome & Sign-in: `welcome-1440-{light,dark}.png`, `signin-1440-light.png`
  - Today Responsive Matrix: `today-{320,390,768,1440,1920}-{light,dark}.png`, `today-568x320-landscape-{light,dark}.png`, `today-844x390-landscape-{light,dark}.png`, `today-zoom-200.png`
  - Rewrite & IME: `rewrite-1440-{light,dark}.png`, `rewrite-390x420-ime-{light,dark}.png`, `rewrite-result-1440-light.png`
  - Stories, Error Recovery & Reader: `stories-{1440,320}-{light,dark}.png`, `stories-error-1440-light.png`, `stories-reader-1440-{light,dark}.png`
  - Insights & Parent Family Space: `insights-{1440,320}-{light,dark}.png`, `family-{1440,390}-{light,dark}.png`, `student-family-390-{light,dark}.png`
  - Chrome Setup, Settings, WebGL-Off Fallback, Diagnostics & Offline: `connections-1440-{light,dark}.png`, `chrome-390-{light,dark}.png`, `settings-1440-{light,dark}.png`, `settings-390-webgl-fallback-{light,dark}.png`, `diagnostics-1440-{light,dark}.png`, `offline-error-390-{light,dark}.png`
  - Chat Lab & Bridge Popup: `chat-lab-1440-{light,dark}.png`, `bridge-popup-{light,dark}.png`
- **Upstream fallbacks explicitly used & listed:**
  1. `GlassLayer` / `GlassButton` / `GlassActionButton` / `GlassCard` / `GlassDialog` / `GlassSelect` / `GlassToast`: upstream Tailwind/CSS `backdrop-filter` + opaque surface fallbacks when WebGL2 is unavailable.
  2. `Switch` (`AurisSwitch`): upstream `controls/Switch.tsx` requires WebGL2; when `probeWebGL2()` is `false`, `AurisSwitch` falls back to an accessible 44px CSS pill toggle (`#3291FF` track / `#e5e5ea` or dark `--stage` track).
  3. `turnTheme` & `GlassActionButton` `sweep`: when `document.startViewTransition`, WebGL2, or `prefers-reduced-motion: no-preference` is absent, upstream `sweepPage` returns `false` and applies the state/theme update immediately with CSS transition termination via `ResizeObserver`.

**Required for final human/team Stage 13 closure:** Team review of the light/dark screenshots above + explicit sign-off, and device runtime verification of `AURIS.app` (`WKWebView` Metal GPU & window resize) and the rebuilt Android APK (`WebView`, system bars, IME) before release.
