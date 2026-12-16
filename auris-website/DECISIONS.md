# DECISIONS.md — Website Engineering & Design Decisions

| ID | Date | Decision | Rationale |
|---|---|---|---|
| W-001 | 2026-12-15 | Strict child isolation in `/Volumes/SSD/AURIS /auris-website/` | Parent AURIS app, workspace, backend, models, and releases remain completely unmodified; website installs and builds cleanly standalone. |
| W-002 | 2026-12-15 | Create full doc & task ledger before source implementation (T01) | Ensures deterministic multi-session resumability (`AGENTS.md`, `TASKS.md`, `HANDOFF.md`) and strict claims governance. |
| W-003 | 2026-12-15 | Direct Three.js (`three@0.187.0`) + `SceneDirector` + GSAP (`gsap@3.15.1` ScrollTrigger) | Gives deterministic frame-independent `evaluate(progress)` control for both `/` scroll and `/present` discrete chapters, bounded `WebGLRenderTarget` optical refraction in Scene 03, single persistent WebGL canvas, and zero per-frame React state churn. GSAP Standard no-charge license documented in `/credits`. |
| W-004 | 2026-12-15 | Verbatim copy of 40 `bilalgursen/liquid-glass` files (`7780238`, MIT) | Preserves exact shader constants and UI SDK ergonomics (`@ui-sdk/core@0.1.0-beta.13`, `@ui-sdk/react@0.1.0-beta.13`) without modifying upstream glass internals; uses `material="tinted"` or backed DOM panels where WebGL canvas compositing limits direct background refraction. |
| W-005 | 2026-12-15 | Blender 5.3.0 procedural Python asset scripts (`scripts/blender/`) + local `.glb` bundle | Generates beveled architectural meshes (`auris-sculpture.glb`, `lens-rig.glb`, `observatory-props.glb`) rather than raw primitives; scripts retained alongside outputs for reproducibility. |
| W-006 | 2026-12-15 | Zero remote assets or fonts; locally bundled `@fontsource/*` + Web Audio API SFX | Guarantees offline presentation capability on `/present`, sub-5MB initial payload target, and immediate poster render while WebGL hydrates. |
