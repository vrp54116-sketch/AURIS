# Design (scaffold)

> **Status: scaffold only — `BLOCKED_PENDING_APPROVAL`.** No design system,
> component, screenshot, or token has been produced. The upstream Liquid
> Glass repository has **not** been cloned in this blocked stage, and no
> skill has been installed. This file records the kit's design constraints
> so the authorised Stage 02 can execute against them with evidence.

## Fixed decision (verbatim, build-kit/README.md)

> - Visual design: exact upstream palette and interaction physics from pinned Liquid Glass source; original AURIS product layout and branding. Do not clone the upstream site's content, branding, or unrelated sections. No custom AI-themed palette. Actual WebGL/animation capability verified on each platform; CSS/reduced-motion fallback is acceptable and must be stated.

## Sources (verbatim, build-kit/README.md)

- Liquid Glass: https://liquidglass.onemorethink.dev/ ; https://github.com/bilalgursen/liquid-glass ; https://liquidglass.onemorethink.dev/docs/ai ; https://liquidglass.onemorethink.dev/docs/sweep ; https://liquidglass.onemorethink.dev/docs/action-button

## What Stage 02 must evidence (from `02-design.txt`, not yet done)

- [ ] Inspect the pinned upstream repository: its `AGENTS.md`, CSS tokens,
      font loading, theme provider, component exports, examples, shader
      settings, and site theme-switching source. Record the exact upstream
      commit in `docs/ATTRIBUTIONS.md`.
- [ ] Record real computed light/dark backgrounds, foregrounds, borders,
      typography, and radii **with source file/line evidence** in this
      document. Do not guess hex colours or create a new accent palette.
- [ ] Follow https://liquidglass.onemorethink.dev/docs/ai ; install or copy
      compatible official registry source into a single shared UI package;
      preserve component code and notices; use wrappers/props/classes —
      never a blur-only clone or an invented API. Review the official skill
      before any `npx skills add bilalgursen/liquid-glass`; if incompatible,
      copy the official documentation into local references instead.
- [ ] Reuse the reference theme transition exactly (inspect the pinned
      implementation and https://liquidglass.onemorethink.dev/docs/sweep;
      preserve `sweepFrom`/`sweepPage`, TURN settings, wave palette, timing,
      and fallback behaviour). Do not replace it with a simple CSS fade.
      Persist preference; honour OS and reduced-motion settings.
- [ ] Bundle approved fonts locally; if licensing/redistribution is unclear,
      use the documented fallback and disclose it here.
- [ ] Original minimal AURIS wordmark and vector app icon in the reference
      palette (not the upstream brand); export SVG and native icon assets.
- [ ] Component gallery (labelled development-only) with real, functioning
      controls and action/error/success states; no real dashboard mock data
      in production.
- [ ] Screenshot regression checks at 360/390/768/1024/1440/1920 CSS px,
      light/dark, keyboard focus, reduced motion; side-by-side reference
      comparison and an actual theme-switch clip if tooling allows.
- [ ] No gradients except upstream effects, no generic dashboard template,
      no emoji logos, no unexplained pills, no fake glow. Accessible
      contrast; honest reporting of visual differences and performance
      limits instead of claiming pixel perfection.

## Recorded design tokens

_None yet — intentionally empty. Tokens must be measured from the pinned
upstream source in Stage 02, not invented here._

## Recovery inspection (2026-12-12; Stage 02 still NOT implemented)

Reference clone present: `references/liquid-glass` @
`7780238992b64e7938f45a8273a42c84c7e68f1c`, MIT (see ATTRIBUTIONS).
Inspected in this recovery: upstream `AGENTS.md`, `skills/liquid-glass/SKILL.md`
+ references, component file list (`src/components/liquid-glass/` incl.
`engine.ts` WebGL2, `glass-sweep.ts`/`glass-wave-*`, `glass-action-button.tsx`,
controls/), and token definitions in `src/styles.css`. Preliminary
observed tokens (Stage 02 must re-measure computed values — do not
treat as final): light `--stage #ececee`, `--foreground #0b0b0c`,
`--brand #3291ff`, `--ring #2788f5`; dark `--stage #121315`,
`--foreground #f4f4f5`, `--ring #3291ff`. Type per upstream AGENTS.md:
Cal Sans (display) + Geist (UI) — font licensing/bundling verified in
Stage 02. Skill hard rules adopted: install files verbatim, never
re-implement/edit upstream files, customise via props/`className`/
`--glass-tint`, no own fallbacks (components fall back themselves
without WebGL2 / under reduced motion). No component has been copied
into `packages/ui` yet and no screenshot exists — Stage 02 gate
unchanged.
