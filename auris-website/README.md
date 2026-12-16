# AURIS — The Moment Between (Cinematic 3D Observatory)

An isolated, Vercel-deployable 3D promotional & judge-presentation website for **AURIS 2.0 Signature**, built as a continuous 8-chamber spatial optical observatory rather than a marketing card stack.

## Key Capabilities & Routes
- `/` — Continuous 8-chamber Three.js + GSAP ScrollTrigger 3D journey (*Awakening → Unsent Word → Refraction → Network → Inner Core → Living Book → Product Gallery → Exit*) paired with verbatim `bilalgursen/liquid-glass` HUD controls and synthesized Web Audio soundscape (`OFF` by default).
- `/present` — Dedicated Judge Presentation Mode sharing the exact `SceneDirector`, starting muted with presenter notes hidden by default (`Space` / `ArrowRight` / `ArrowLeft` / `Home` / `End` / `N` / `M` / `F` / `Esc`), concluding with `Command–Tab` guidance into the installed desktop app.
- `/download` — Release centre & SHA-256 verification ledger for `AURIS-2.0-macOS.dmg` (arm64, ad-hoc signed, unnotarised), `AURIS-Bridge.zip` (Chrome MV3 unpacked extension), and `AURIS-2.0-Android.apk` (static-verified, hardware runtime untested).
- `/details` — Plain accessible technical topology, privacy guarantees, platform/adapter limits matrix, and factual claims ledger.
- `/credits` — Open-source dependencies, Liquid Glass attribution (`7780238`), fonts, and project boundaries (`D-013`).

## Local Development & Verification

Requires Node `>= 22` and `pnpm`.

```bash
pnpm install
pnpm run dev        # http://127.0.0.1:4180 (includes dev-only /__lab/material & /__lab/motion)
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build      # outputs production static bundle to dist/
pnpm run preview    # serves dist/ on http://127.0.0.1:4185
```

Inside the parent AURIS workspace, `pnpm run verify:glass` also checks byte parity of all 40 verbatim files under `src/components/liquid-glass/` against `../references/liquid-glass/src/components/liquid-glass`.

## Truthfulness & Boundaries
- All on-site interactive draft/story/network demos are static/deterministic illustrations labeled **`Illustrative demo • not live AI`** (no live Ollama or external inference runs in the website).
- Installer binaries (`DMG`, `APK`, `ZIP`) and AI weights (`models/*.gguf`) are excluded from this repository. Download buttons stay honestly disabled until `downloadUrl` entries in `src/data/releases.json` point to an owner-approved HTTPS host (or `VITE_LOCAL_RELEASE_BASE_URL` is configured for local rehearsal).
- Built under `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (`D-013`); `COMPETITION_ELIGIBILITY` remains `PENDING ORGANISER CLARIFICATION`.
