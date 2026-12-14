# AURIS Design System (Source-Derived from Pinned Liquid Glass)

> **Status:** Stage 02 design system established under `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (`docs/DECISIONS.md` D-013).
> **Upstream source:** `https://github.com/bilalgursen/liquid-glass` pinned at commit `7780238992b64e7938f45a8273a42c84c7e68f1c` (MIT © 2026 Bilal Abdullah Gürşen), local clone in `references/liquid-glass/`.
> **Design rules:** Exact upstream palette, typography scale, radii, WebGL2 shaders, spring physics, and Sweep theme transition. No invented accent palette, no custom blur-only glass substitutes, no unrequested gradients, and original AURIS product layout & branding.

---

## 1. Upstream Installation Method & Package Boundary

Following `https://liquidglass.onemorethink.dev/docs/ai` and the reviewed official skill (`.agents/skills/liquid-glass/SKILL.md`, identical to `references/liquid-glass/skills/liquid-glass/SKILL.md` at `7780238992b64e7938f45a8273a42c84c7e68f1c`):

- **Target package:** `packages/ui` (`@auris/ui`), shared by all AURIS web/Tauri frontends.
- **Installation method:** Verbatim byte-for-byte copy of the complete `liquid-glass` registry bundle (`references/liquid-glass/public/r/liquid-glass.json` / `references/liquid-glass/src/components/liquid-glass/`) into `packages/ui/src/components/liquid-glass/` (40 source files: `index.ts`, `engine.ts`, `dom-snapshot.ts`, `glass-*.tsx/.ts`, and `controls/`).
  - *Why verbatim copy instead of `npx shadcn@4.24.1 add`:* The workspace is a pnpm monorepo where the shared UI package lives at `packages/ui` rather than `apps/auris-app`, and the pinned local clone is already verified at `7780238992b64e7938f45a8273a42c84c7e68f1c`. Comparing copied files with `cmp`/`diff -r` against `references/liquid-glass/src/components/liquid-glass/` guarantees byte-for-byte fidelity (including MIT attribution headers) with zero upstream modifications.
  - **Rule:** Never edit files inside `packages/ui/src/components/liquid-glass/`. Customise only via documented props, `className` (`bg-*`, `text-*`, sizes, position), and `--glass-tint`.
- **Pinned runtime dependencies:**
  - `@ui-sdk/core`: `0.1.0-beta.13` (exact pin matching `references/liquid-glass/package.json:32`)
  - `@ui-sdk/react`: `0.1.0-beta.13` (exact pin matching `references/liquid-glass/package.json:33`)
  - `@hugeicons/react` + `@hugeicons/core-free-icons` for clean inline SVG icons matching the upstream examples.
  - Note: `three` is no longer required by the pinned commit (`references/liquid-glass/AGENTS.md:10` — controls use plain WebGL2 in `controls/glass/runtime.ts`).
- **Import alias:** `@/components/liquid-glass` mapped in `packages/ui` and `apps/auris-app` TypeScript/Vite configs.

---

## 2. Measured Tokens (Source Evidence + Live Upstream Runtime)

All values below were verified both in the pinned upstream source files and by running the upstream Vite dev server locally (`PORT=4175`, Chromium with WebGL2 SwiftShader; full JSON in `docs/evidence/02/reference/measured-tokens.json`).

### 2.1 Light & Dark Surfaces, Foregrounds, Borders, and Accents

| Token | Source File & Line | Light (Source) | Light (Computed) | Dark (Source) | Dark (Computed) | Role |
|---|---|---|---|---|---|---|
| `--background` | `src/styles.css:42, 92` | `#fbfbfc` | `rgb(251, 251, 252)` | `#08090a` | `rgb(8, 9, 10)` | Page background & browser `theme-color` (`head-script.ts:11`) |
| `--foreground` | `src/styles.css:43, 93` | `#0b0b0c` | `rgb(11, 11, 12)` | `#f4f4f5` | `rgb(244, 244, 245)` | Primary text |
| `--muted` | `src/styles.css:44, 94` | `#f3f3f5` | `rgb(243, 243, 245)` | `#131416` | `rgb(19, 20, 22)` | Subtle panel / hover fill / active nav row |
| `--muted-foreground` | `src/styles.css:45, 95` | `#66666e` | `rgb(102, 102, 110)` | `#8e8f98` | `rgb(142, 143, 152)` | Secondary text (≥ 4.5:1 contrast) |
| `--faint` | `src/styles.css:47, 96` | `#6e6e75` | `rgb(110, 110, 117)` | `#7c7d85` | `rgb(124, 125, 133)` | Tertiary text (4.5:1 on `--background`/`--surface`, not on `--stage`) |
| `--stage` | `src/styles.css:50, 99` | `#ececee` | `rgb(236, 236, 238)` | `#121315` | `rgb(18, 19, 21)` | Component demo backdrop & `--glass-surface` (`styles.css:159`) |
| `--surface` | `src/styles.css:52, 101` | `#ffffff` | `rgb(255, 255, 255)` | `#0d0e10` | `rgb(13, 14, 16)` | Elevated card / chrome surface |
| `--code` | `src/styles.css:51, 100` | `#f6f6f7` | `rgb(246, 246, 247)` | `#0d0e10` | `rgb(13, 14, 16)` | Code blocks |
| `--border` | `src/styles.css:48, 97` | `rgba(0, 0, 0, 0.08)` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.075)` | `rgba(255, 255, 255, 0.075)` | Standard hairlines & card borders |
| `--border-strong` | `src/styles.css:49, 98` | `rgba(0, 0, 0, 0.14)` | `rgba(0, 0, 0, 0.14)` | `rgba(255, 255, 255, 0.14)` | `rgba(255, 255, 255, 0.14)` | Input borders & strong dividers |
| `--rail` | `src/styles.css:59, 105` | `rgba(10, 20, 40, 0.075)` | `rgba(10, 20, 40, 0.075)` | `rgba(220, 230, 255, 0.08)` | `rgba(220, 230, 255, 0.08)` | Column rails & full-bleed header/section dividers |
| `--node` | `src/styles.css:60, 106` | `rgba(10, 20, 40, 0.2)` | `rgba(10, 20, 40, 0.2)` | `rgba(220, 230, 255, 0.24)` | `rgba(220, 230, 255, 0.24)` | `.rivet` corner intersection markers (`styles.css:216-225`) |
| `--brand` | `src/styles.css:55, 103` | `#3291ff` | `rgb(50, 145, 255)` | `#3291ff` | `rgb(50, 145, 255)` | Selection blue & accent (`::selection` at 25%) |
| `--ring` | `src/styles.css:56, 103` | `#2788f5` | `rgb(39, 136, 245)` | `#3291ff` | `rgb(50, 145, 255)` | `:focus-visible` outline (`2px solid var(--ring)`, offset `2px`) |
| `--kind-new` | `src/styles.css:62, 108` | `#007044` | `rgb(0, 112, 68)` | `#4fd6a0` | `rgb(79, 214, 160)` | Positive / new / ready status semantic tone |
| `--kind-improved` | `src/styles.css:63, 109` | `#1b5bcc` | `rgb(27, 91, 204)` | `#7cb0ff` | `rgb(124, 176, 255)` | Info / updated semantic tone |
| `--kind-fixed` | `src/styles.css:64, 110` | `#954f00` | `rgb(149, 79, 0)` | `#f2c27b` | `rgb(242, 194, 123)` | Warning / fixed semantic tone |
| `--kind-removed` | `src/styles.css:65, 111` | `#b4234a` | `rgb(180, 35, 74)` | `#f58aa6` | `rgb(245, 138, 166)` | Error / destructive semantic tone (`--destructive`) |

### 2.2 Canvas Control Tokens (`controls/glass/tokens.ts:17-40`)

Used by the WebGL2 canvas controls (`RangeSlider`, `Switch`, `Checkbox`):

| Token | Light | Dark |
|---|---|---|
| `surface` | `#dedfe2` | `#17181c` |
| `track` | `#c6c5c9` | `#34353b` |
| `accent` | `#3291FF` | `#3291FF` |
| `accentDeep` | `#02458f` | `#02458f` |
| `frostCenter` | `#f9fafc` | `#2a2c31` |
| `frostEdge` | `#e2e4e9` | `#1c1d21` |
| `text` | `#1d1d1f` | `#f5f5f7` |
| `textMuted` | `#6e6e75` | `#8d8d95` |
| `well` | `rgba(0, 0, 0, 0.055)` | `rgba(255, 255, 255, 0.06)` |

### 2.3 Typography & Local Font Bundling

- **Upstream source:** `src/routes/__root.tsx:28` loads Google Fonts (`Cal Sans`, `Geist` 300/400/500/600, `Geist Mono` 400/500). `src/styles.css:7-28` defines:
  - `--font-sans`: `'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif` (measured body: `16px / 24px`)
  - `--font-display`: `'Cal Sans', 'Geist', ui-sans-serif, system-ui, sans-serif` (measured `h1`: `40px / 42px`, `font-weight: 400`, `letter-spacing: -0.4px` — never pair with `font-semibold`)
  - `--font-mono`: `'Geist Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace`
- **AURIS local bundling (no external font CDN calls):**
  - `@fontsource/cal-sans` (SIL OFL 1.1) — weight `400`
  - `@fontsource/geist` (SIL OFL 1.1) — weights `300`, `400`, `500`, `600`
  - `@fontsource/geist-mono` (SIL OFL 1.1) — weights `400`, `500`
  - All three are bundled locally inside `@auris/app` / `@auris/ui` CSS imports (verified offline-safe; satisfies "Use only local assets").
- **Type scale (`src/styles.css:15-28`):**
  - `--text-micro`: `0.6875rem` (11px, lh 1.5)
  - `--text-caption`: `0.75rem` (12px, lh 1.5)
  - `--text-ui`: `0.8125rem` (13px, lh 1.5)
  - `--text-body-sm`: `0.875rem` (14px, lh 1.5)
  - `--text-body`: `0.9375rem` (15px, lh 1.7)
  - `--text-lead`: `1.0625rem` (17px, lh 1.6)
  - `--text-title`: `1.375rem` (22px, lh 1.25)

### 2.4 Radii, Chrome Dimensions, and Motion Curves

- **Radii (measured & source-verified):**
  - Buttons / Tabs / Select triggers / Nav dock pill: `rounded-full` (computed `3.35544e+07px` / capsule)
  - `GlassCard` default: `rounded-[28px]` (`glass-card.tsx:84`)
  - Component gallery / stage tiles: `rounded-[28px]` (`component-grid.tsx:106`)
  - `GlassDialogContent` pane: `rounded-[38px]` (`glass-dialog.tsx:113`; buttons `14px` inset + `24px` capsule radius)
  - `GlassToast`: `rounded-[22px]` (`glass-toast.tsx:77`)
  - `GlassSelect` popover: `rounded-3xl` (24px), items `rounded-2xl` (16px) (`glass-select.tsx:66, 76`)
  - Sidebar / menu rows: `rounded-lg` (8px) (`doc-page.tsx:59`, `header.tsx:109`)
  - Inline code: `rounded-[5px]` (`chrome.tsx:21`)
  - Rivet: `7px × 7px`, `border-radius: 2px` (`styles.css:219-221`)
- **Chrome geometry:**
  - Column max width: `1320px`, `w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)]`, `border-x border-rail` (`chrome.tsx:146`)
  - Header height: `64px` (`h-16` + `1px` bottom border = `65px` computed, `header.tsx:416, 426`)
- **CSS easing (`src/styles.css:31-34`):**
  - `--ease-out`: `cubic-bezier(0.23, 1, 0.32, 1)`
  - `--ease-in-out`: `cubic-bezier(0.77, 0, 0.175, 1)`
  - `--ease-drawer`: `cubic-bezier(0.32, 0.72, 0, 1)`
  - `--ease-css`: `cubic-bezier(0.25, 0.1, 0.25, 1)`

---

## 3. Shader Settings, Springs & Theme Transition (`Sweep`)

### 3.1 WebGL2 Engine (`engine.ts` & `controls/glass/runtime.ts`)
- Single shared WebGL2 context across `GlassLayer`-backed surfaces (`engine.ts:1-17`), copying each rendered lens into its host's 2D `<canvas>` (`DESIGN_HEIGHT = 120` at line `934`); a second shared WebGL2 context renders canvas controls (`Switch`, `Checkbox`, `RangeSlider`).
- **Idle-zero cost:** render loop stops completely when springs are at rest and nothing is dirty (`engine.ts:9-12`).
- **Springs (`engine.ts:512-528`):**
  - `press`: `{ omega: 16, zeta: 0.6 }`
  - `hoverX`: `{ omega: 17, zeta: 0.42 }`, `hoverY`: `{ omega: 12, zeta: 0.34 }`
  - `dropletOut`: `{ omega: 5, zeta: 0.72 }`, `dropletIn`: `{ omega: 13, zeta: 0.7 }`
  - `slide`: `{ omega: 14, zeta: 0.75 }`, `drag`: `{ omega: 40, zeta: 0.999 }`
- **Light (`engine.ts:494-509`):** `strength: 0.3` (light), `strengthDark: 0.16` (dark), `size: 0.9` (`36..180px`), `rise: 0.24s`, `fade: 0.42s`.
- **Card / Overlay Optics (`glass-card.tsx:44-70`, `glass-dialog.tsx:95-98`):**
  - `GlassCard`: `bendMode: 'radial'`, `saturation: 1.5`, `blur: 3`, `tint: 0.85` (light white) / `0.62` (dark `#282828` with `#ffffff` 45% border and `#000000` 17% outline).
  - `GlassDialog` / `GlassToast`: `tint: 0.6` (`#000000` dark), `blur: 10.25`, `frostMix: 0.89`, `frostEdge: 1.15`, `borderAlpha: 0.08` (light) / `0.79` (dark).

### 3.2 Theme Provider & `Sweep` Theme Transition (`src/site/theme.ts`, `head-script.ts`, `glass-sweep.ts`)
- **Persistence & FOUC prevention:** Inline `<head>` script reads `localStorage` (`auris-theme`), falls back to `prefers-color-scheme: dark`, sets `<html data-theme="light|dark">`, `colorScheme`, and `<meta name="theme-color">` (`#fbfbfc` / `#08090a`) before first paint. Also listens to OS `prefers-color-scheme` changes when no explicit stored preference exists (or updates smoothly).
- **Exact `TURN` & `PALETTE` settings (`src/site/theme.ts:34-56`, preserved verbatim):**
  - `TURN`: `{ look: 'band', gather: 620, hold: 1, strike: 1, snap: 440, release: 220, run: 2700, tight: 28, curve: 0.12, alpha: 1.1, brightness: 1.15, dim: 1.15, swell: 0.15, tones: 0, soft: 1.2, dusk: 0.09 }`
  - `PALETTE.dark`: `{ a: [0.6845, 0.4668, 0.5485], b: [0.3523, 0.3275, 0.4449], c: [0.5, 0.5, 0.5], d: [0.8777, 0.2144, 0.525] }`
  - `PALETTE.light`: `{ a: [0.2145, 0.5587, 0.8347], b: [0.258, 0.2285, 0.173], c: [0.5, 0.5, 0.5], d: [0.3511, 0.9302, 0.6401] }`
  - Triggered via `sweepFrom(control, 'center')` and `sweepPage({ at, keep, above, from: 'top', colors: null, tune: { ...TURN, palette: PALETTE[t] }, work: Promise.resolve(), change: () => setTheme(t) })`.
  - After `setTheme(t)`, a `ResizeObserver` finishes active `CSSTransition`s in the frame before paint (`theme.ts:96-100`) so colours swap cleanly under the band without smearing.
- **Fallback behaviour:** When `document.startViewTransition` is unavailable, WebGL is unavailable, `document.hidden` is true, or `prefers-reduced-motion: reduce` is active, `sweepPage(...)` returns `false` (`glass-sweep.ts:1025, 1124-1132`) and `turnTheme` immediately executes `setTheme(t)` directly (`theme.ts:75-77`).
- **Component fallback behaviour:** Without WebGL2 (or before first frame), every component retains its documented CSS `fallback` styling (`backdrop-blur`, borders, neutral/tinted backgrounds) and `data-glass-tone` text legibility; under `prefers-reduced-motion: reduce`, springs freeze cleanly at target (`engine.ts:13-14`).

---

## 4. AURIS Brand Identity (Original Assets)

- **Wordmark & Vector App Icon:** Designed originally for AURIS using the reference monochrome palette (`currentColor` `#0b0b0c` / `#f4f4f5`) and `--brand` (`#3291ff`) / `#02458f` accents — an acoustic resonance / protective aura lens mark paired with Cal Sans-proportioned `AURIS` wordmark (never copying the upstream "Liquid Glass / more think" hand/wordmark).
- **Exported assets:**
  - `packages/ui/src/brand/AurisBrand.tsx` (React SVG `AurisMark` & `AurisWordmark`)
  - `apps/auris-app/public/auris-icon.svg` & `apps/auris-app/public/auris-wordmark.svg`
  - `apps/auris-app/src-tauri/icons/` (`icon.png` 512×512, `128x128.png`, `128x128@2x.png`, `32x32.png`, `icon.icns`, `icon.ico`) generated from the vector SVG and wired in `tauri.conf.json`.

---

## 5. Development-Only Component Gallery & Visual Verification Scope

- The Stage 02 component gallery in `apps/auris-app` is visibly labelled **Development-Only Design System Gallery** and contains real, interactive upstream controls (`GlassButton`, `GlassActionButton` with real promise success/error transitions, `GlassTabs`, `GlassBadge`, `GlassSlideToConfirm`, `GlassCard`, `GlassButtonGroup`, `Switch`, `Checkbox`, `RangeSlider`, `GlassSelect`, `GlassPopover`, `GlassInput`, `GlassDateReel`, `GlassDialog`, `GlassToaster`, and Sweep `turnTheme` control).
- No production mock dashboard metrics, fake AI replies, or unexplained decorative pills are included.
- Screenshot regression suite runs at `360`, `390`, `768`, `1024`, `1440`, and `1920` CSS px in both light and dark modes, plus keyboard focus-visible and `prefers-reduced-motion: reduce` checks, saved under `docs/evidence/02/`.

---

## 6. Stage 02 Visual Verification, Differences & Limitations

- **Token & Typography Parity:** Computed measurements in `docs/evidence/02/gallery-metrics.json` match the upstream demo (`docs/evidence/02/reference/measured-tokens.json`): `--background` `rgb(251, 251, 252)` / `#08090a`, `--stage` `rgb(236, 236, 238)` / `#121315`, `--brand` `rgb(50, 145, 255)`, `--ring` `#2788f5`, and locally bundled `Cal Sans` + `Geist` + `Geist Mono` fonts loaded without network calls.
- **Side-by-Side Reference Comparison:** `docs/evidence/02/comparison-side-by-side-light.png` and `comparison-side-by-side-dark.png` compare upstream `/docs` (1440×900) with AURIS's Stage 02 Gallery. Layout chrome, rails, `.rivet` nodes, Press-style stage grids, and glass refraction match the upstream aesthetic while keeping original AURIS branding (`AurisMark` / `AurisWordmark`) and no copied upstream brand/sidebar content.
- **Observed Differences & Upstream Limitations (reported honestly):**
  1. **`controls/` WebGL2 fallback gap:** In `gallery-1440-webgl-fallback.png` (with `webgl2`/`webgl` mocked to `null`), all `GlassLayer`-backed controls (`GlassButton`, `GlassActionButton`, `GlassTabs`, `GlassCard`, `GlassDialog`, `GlassSelect`, `GlassPopover`, `GlassInput`, `GlassSlideToConfirm`, `GlassToaster`) and `turnTheme` fall back cleanly to their documented CSS styles and remain usable; however, upstream canvas-drawn `Switch`, `Checkbox`, and `RangeSlider` (`controls/glass/runtime.ts`) do not draw a DOM fallback track/box when WebGL2 is missing. Because upstream files under `packages/ui/src/components/liquid-glass/` must stay verbatim, Stage 03+ can add an accessible wrapper fallback if targeting non-WebGL2 environments.
  2. **`GlassDateReel` scroll-triggered intro:** With default `intro={true}`, `GlassDateReel` waits for its `IntersectionObserver` before spinning wheels into opacity `1`. Below-the-fold full-page captures must scroll it into view first.
  3. **Headless GPU vs. native hardware:** Playwright verification used Chromium SwiftShader WebGL2 (`theme-sweep.webm` captures the Sweep theme transition); native macOS WKWebView / GPU frame-budget profiling belongs to Stage 13.

---

## 7. Stage 13 Visual QA & Fallback Implementation

- **Full Stage 13 audit report & 56 screenshots:** `docs/evidence/13/stage13.md`, `docs/evidence/13/metrics.json`, `docs/evidence/13/tokens-comparison.json`.
- **Resolutions applied without altering verbatim `packages/ui/src/components/liquid-glass/`:**
  1. Declared `--ease-drawer` and `--ease-css` on `:root` in `packages/ui/src/styles/liquid-glass.css` so Vite/Tailwind v4 production builds preserve computed token parity (`lightDiffs: []`, `darkDiffs: []`).
  2. Added `AurisSwitch` (`packages/ui/src/brand/AurisSwitch.tsx`) wrapping verbatim `Switch` with a one-shot cached `webgl2` probe (`loseContext()`) and an accessible 44px CSS fallback (`data-auris-switch-fallback="css"`) when WebGL2 is absent.
  3. Scoped decimal list styling to `.auris main ol` in `apps/auris-app/src/shell.css` so `GlassToaster`'s `<ol>` never shows a decimal numeral; switched `Stories.tsx` `Create story` `GlassActionButton` to `material="clear"` so `data-[glass-tone]` preserves legible contrast across idle, pending, success, and `Try again` states; fixed compact/landscape `.dock` IME clearing, `GlassDateReel` `intro={false}` off-fold visibility, `.auris-chart` height + numeric labels, and original AURIS Android/Chrome extension icons.

## AURIS Signature refinement (2026-12-13)

Signature is an application brand layer over the verbatim upstream glass
system, not a replacement. Core tokens and Sweep palette remain byte-exact;
`--sig-*` tokens (see `packages/ui/src/styles/liquid-glass.css`) carry canvas,
elevated surfaces, hairlines, focus, selected state, chart ramp
(Glacier->Electric), disabled states and glass edge highlights in both themes.

- Dark: Deep Midnight -> Carbon canvas with a restrained fixed blue light
  field; Graphite/Titanium elevated surfaces; porcelain type.
- Light: Porcelain canvas -> `--background` with pearl elevated surfaces and
  cobalt accents; no pure-white glare invert.
- Display tracking eased from `-0.025em` to `-0.017em` (welcome `-0.02em`,
  `1.04` leading) per upstream measured `-0.01em` at 40px; Cal Sans/Geist,
  logo and wordmark unchanged.
- Paper plane: identical geometry; Glacier highlight, Electric main facet,
  Deep keel, CSS halo + soft brand shadow.
- `AurisArt` (brand) supplies small cohesive empty-state motifs; content
  surfaces/charts stay unglassed and legible.
- Measured contrast (2026-12-13): light fg 17.9:1, muted 5.2-5.7:1; dark fg
  18.1:1, muted 5.6-6.2:1 on canvas/graphite.


## Signature Motion (2026-12-13) — cinematic motion & living glass

Complements the visual refinement above. Motion is an original additive
brand layer (`packages/ui/src/brand/AurisMotion.tsx`, CSS in
`liquid-glass.css` + `apps/auris-app/src/shell.css`); the 40 verbatim
upstream Liquid Glass files remain byte-identical (`diff -rq` clean) and
all glass controls still use the genuine shared engine (WebGL refraction,
springs, selection lens, morphing Action Button, GlassSwitch/GlassTabs,
dialogs/popovers, original Sweep shader). No new animation framework, no
new WebGL surfaces (launch/readiness/thought/connection art is SVG/CSS).

### Principles

- **Bound to real state.** Every animation is driven by genuine backend
  outcomes (Hub `ModelStatus`, analysis promise settlement, story
  generation promise, verified pairing state). No fake percentages, no
  artificial delays, no success motion on failure.
- **Short and calm.** Entrance/transition motion uses the existing
  `--ease-out`/`--ease-in-out` tokens; no bounce presets, no cursor
  trails, no page-wide theatrics for routine navigation.
- **Freezable.** `prefers-reduced-motion` renders static final states;
  motion subtrees pause off-screen or while the document is hidden
  (IntersectionObserver + visibilitychange, callback-ref based).

### Timing budget

| Motion | Duration | Notes |
|---|---|---|
| Launch logo sequence | 1250 ms (`LAUNCH_MS`) | Outer arc draws, inner arc +180 ms, centre resolves +450 ms, optical sweep +680 ms, wordmark letters from +550 ms; 240 ms crossfade out. Session restore + model polling start in parallel underneath; splash never waits for the model and dismisses immediately on click/Enter/Space/Escape. Reduced motion: static logo for 450 ms (`LAUNCH_STATIC_MS`). Plays once per app load, never on window reactivation. |
| Page transitions | 280 ms | Keyed `main` fade/rise (`auris-page-in`); route, focus-to-heading, scroll, and back-button behaviour unchanged. |
| Story chapter enter | 420 ms | Reader content only, keyed by chapter. |
| Rewrite thought line | trace 2.2 s, resolve 1.1 s | Tangled line always visible; bright trace draws while analysing; on validated success tangled fades (700 ms transition) as one smooth curve draws. Error/timeout/cancelled keep the tangled line (muted) and never draw the smooth curve. |
| Readiness arcs | rotate 3.2 s / reverse 4.8 s while pending | Pending = slow aperture rotation of the logo's concentric arcs; `ready` swaps to a one-time draw-in only when the Hub reports `ready`. Error/offline/timeout = static muted arcs + hollow centre. |
| Story pending flow | 2.8–3.8 s alternate | Three flowing brand lines + concentric arcs, only while the genuine generation promise is pending. Reveal uses the upstream Sweep via supported config only (`from:'top'`, brand `colors` Deep→Electric→Signature→Glacier); upstream timing/shader unchanged. |
| Pairing arcs | approach 1.9 s alternate (pending); settle 0.9 s (connected) | Halves only come together in the `connected` state, passed solely after verified family/extension pairing. |
| Paper-plane flight | draw 1.7 s once, lift 1.5 s once | Dotted trail retained; one solid glacier draw + gentle single lift on appearance. No looping flight. |
| Chart bars | 650 ms scaleY grow, ≤400 ms stagger | Heights unchanged (real values); transform-only entrance. |
| Micro-presses | 140–180 ms | Sidebar/plain-button `:active` scale(0.98–0.985), row hover translateX(2px); all disabled under reduced motion. |

### Behaviour notes / honest limits

- Launch readiness line: `/v1/model` requires a signed-in student, so a
  signed-out launch shows the resting mark labelled `Local AI ·
  auris-qwen` with no invented state; signed-in students see the live
  Hub state (`checking→starting→verifying→registering→loading→ready`,
  or error/offline/timeout with the Hub's reason + existing Retry).
- Launch-to-welcome is a coordinated crossfade (splash fades/scales out
  over the already-mounted app), not a FLIP shared-element morph.
- Performance: no `requestAnimationFrame` loops added; CSS animations
  pause when their subtree is off-screen/hidden; the splash subtree
  contains zero canvases (verified in harness). Headless SwiftShader
  timing measurements vary ±1 s; the design budgets above are enforced
  by construction (constants + tests), and `docs/evidence/motion/
  metrics.json` records observed values honestly.
- Evidence: `tests/motion.mjs` (disposable real Hub + local
  `auris-qwen`) → `docs/evidence/motion/` launch video/frames, dark +
  light, 320–1920 px, reduced-motion static launch, rewrite
  analysing/success/error/cancelled, story generating/revealed/chapter,
  theme-Sweep mid-band, family connected arcs, insights chart.

---

## AURIS 2.0 Responsive Integration & Extension Consistency (2026-12-14, D-021)

- **Laptop & desktop proportion correction (`apps/auris-app/src/shell.css`):**
  Removed left-margin auto centering inside `.workspace` that previously left
  116–190 px voids between the navigation rail and `<main>` on `1280×800`,
  `1366×768`, and `1440×900` laptops. `.workspace` uses
  `grid-template-columns: clamp(200px, 16vw, 228px) minmax(0, 1fr)` with
  `gap: clamp(24px, 2.5vw, 36px)`, left-aligned `<main>` (`max-width: 1040px`,
  `margin: clamp(16px, 2.8vh, 32px) 0 28px`), compact top header (`71 px` at
  `10px 0 12px` padding), fluid display scale (`clamp(32px, 3.2vw, 46px)`),
  and responsive 2-column `.auris-today-grid`, `.auris-rewrite-grid`,
  `.auris-settings-sections`, and `.auris-story-selects` layouts. Safe-area
  insets (`env(safe-area-inset-*)`) and IME height checks (`390×420`) remain
  clean with zero horizontal overflow (`320–1920 px`).
- **Launch composition without main-thread starvation (`App.tsx`):**
  Deferred mounting `<header>` and `<main>` WebGL2 Liquid Glass surfaces for
  620 ms during `LaunchSplash` (cancelled immediately on early dismissal or
  under `prefers-reduced-motion`) while session restore and Hub model status
  polling still start on mount. This keeps `LaunchSplash` WebGL-free
  (`splashCanvases: 0`) so `.launch-arc` (`auris-draw`) sweeps cleanly before
  the `AURIS` wordmark resolves (`motion.mjs` verified
  `arcDashoffset: "0.67302px"`, `launch-frame-0500ms.png`,
  `launch-frame-1100ms.png`).
- **Cohesive Liquid Glass & Extension polish (`Rewrite.tsx`, `Account.tsx`,
  `ChromePanel.tsx`, `Insights.tsx`, `apps/auris-bridge`):**
  Converted Rewrite direction toggles to `GlassTabs`, added distinct React
  `key`s on morphing `GlassButton`s to eliminate `<GlassSwap>` label smear,
  relocated SHA-256/extension-ID metadata into collapsible
  `<details class="auris-tech-details">`, added actionable Hub recovery
  controls to Chrome/Insights/Family offline cards, restyled the Chrome popup
  with `--sig-*` tokens and `Allow access` guidance, and upgraded the
  shadow-DOM Floating Replace control to an AURIS Midnight capsule with an
  inline `AurisMark` SVG and `cubic-bezier(0.23, 1, 0.32, 1)` entrance.
- **Verbatim core parity:** `diff -rq -x '._*'
  references/liquid-glass/src/components/liquid-glass
  packages/ui/src/components/liquid-glass` exits `0` across all 40 files.
