# ASSET_REGISTER.md — Sanitized Assets, Models, Fonts & Licenses

Last verified: 2026-12-15T12:13:00+05:30 (`T02`)

## 1. Security & Privacy Gate (Read-Only Parent Inspection)
- **Zero excluded secrets copied:** No `.gguf` model weights (`models/`), no SQLite databases, no `.env` files, no personal chat logs, no developer filesystem paths, and no release binaries (`DMG` / `APK` / `ZIP`) are bundled inside `auris-website/`.
- **Screenshot sanitization inspection:** Every PNG copied from `/Volumes/SSD/AURIS /docs/evidence/13/` was visually inspected via `read_file`. All use synthetic Stage 13 test accounts (`s13_student`, `s13_guardian`), zero real personal names/emails, zero private IPs, zero API tokens, and synthetic/local-test text only.

## 2. Copied Parent Brand Assets (Exact Byte Parity)
Source directory (read-only): `/Volumes/SSD/AURIS /apps/auris-app/public/`

| Website Path | Source Origin | SHA-256 | License / Provenance | Status |
|---|---|---|---|---|
| `public/brand/auris-icon.svg` | `apps/auris-app/public/auris-icon.svg` | `35f197faeba24667226b7401a7efdbeb17430819254093a569924bf8a2a86215` | Original AURIS project mark | Verified byte-exact |
| `public/brand/auris-wordmark.svg` | `apps/auris-app/public/auris-wordmark.svg` | `4bf1a53ea9e25833612df001f0e7a0608875c5664c4e0798a2634c758a994e77` | Original AURIS wordmark | Verified byte-exact |
| `public/brand/favicon.svg` | `apps/auris-app/public/favicon.svg` | `564c4e9e96f189f4e32222cbea312fce020d4f33bf5279ce595dcd25f49876a6` | Original AURIS favicon | Verified byte-exact |

### Exact SVG Logo Geometry (Derived Source for 3D Sculptures)
From `auris-icon.svg` (`viewBox="0 0 512 512"`):
- Outer protective arc: `M136 376 A176 176 0 1 1 376 376`, stroke `#f4f4f5`, stroke-width `38`
- Inner resonance arc: `M195.2 320 A92.8 92.8 0 1 1 316.8 320`, stroke `#f4f4f5` at `0.72` opacity, stroke-width `34`
- Central optical core: `cx="256" cy="248" r="44"`, fill `#3291ff`

## 3. Inspected Parent Product Screenshots (Scene 07 Gallery)
Source directory (read-only): `/Volumes/SSD/AURIS /docs/evidence/13/`

| Website Path | UI Subject | Dimensions / Mode | Honest Label for Scene 07 | Inspection Status |
|---|---|---|---|---|
| `src/assets/screenshots/today-1440-dark.png` | Student Today workspace (`s13_student`) | 1440×900 dark | Verified macOS / WebView screenshot (synthetic account `s13_student`) | Visually inspected, sanitized |
| `src/assets/screenshots/rewrite-1440-dark.png` | AURIS Rewrite dark workspace (`Local model · AI ready · auris-qwen`) | 1440×900 dark | Verified UI screenshot (`auris-qwen` loopback flow) | Visually inspected, sanitized |
| `src/assets/screenshots/rewrite-result-1440-light.png` | AURIS Rewrite classification output (`Local AI · insult`) | 1440×900 light | Verified Stage 13 output screenshot (synthetic prompt) | Visually inspected, sanitized |
| `src/assets/screenshots/insights-1440-dark.png` | Student Insights (aggregate counts, zero transcripts) | 1440×900 dark | Verified UI screenshot (real test-session counts) | Visually inspected, sanitized |
| `src/assets/screenshots/stories-reader-1440-dark.png` | Interactive Stories Reader (`After the Text`, Ch 1 of 3) | 1440×900 dark | Verified UI screenshot (fictional local story output) | Visually inspected, sanitized |
| `src/assets/screenshots/family-1440-dark.png` | Guardian Family Space (`s13_guardian` viewing `s13_student`) | 1440×900 dark | Verified UI screenshot (`<5` suppression & opt-in sharing rules) | Visually inspected, sanitized |
| `src/assets/screenshots/connections-1440-dark.png` | Connections & Chrome protection overview | 1440×900 dark | Verified UI screenshot (`Discovery unavailable` shown honestly) | Visually inspected, sanitized |
| `src/assets/screenshots/bridge-popup-dark.png` | Chrome MV3 Bridge Extension popup (`Disconnected` / `Sites`) | 1440×900 dark | Verified Chromium MV3 screenshot (`AURIS Bridge v2.0.0`) | Visually inspected, sanitized |
| `src/assets/screenshots/today-390-dark.png` | Mobile responsive `Today` screen (`390px` viewport) | 390×844 dark | Responsive WebView UI preview (`Android APK runtime unverified on hardware`) | Visually inspected, sanitized |

## 4. Parent Release Artifacts Inventoried Read-Only (`releases/AURIS-2.0-Signature/`)
Verified via `shasum -a 256 -c CHECKSUMS.sha256` on 2026-12-15 (`OK` for all 9 files):
- `AURIS-2.0-macOS.dmg`: `22,409,191` bytes, SHA-256 `148381dad3ae57c57f8be58c1a0ac8348994eef82dc10ab4a6dd8a195672d129`, `aarch64-apple-darwin` (Apple Silicon only), build `2026-12-14T10:41:25.412Z`, ad-hoc linker-signed (`Signature=adhoc`), not Apple notarised.
- `AURIS-2.0-Android.apk`: `14,002,600` bytes, SHA-256 `6b3393a75fcafd7a962d500621923f017de753bede084f50f0b0d0e0bb693d61`, `in.auris.app` v`2.0.0` (`versionCode 2000000`, `arm64-v8a`, `minSdk 24`, `targetSdk 36`), local test keystore `CN=Android Debug` (v2/v3), **runtime NOT TESTED on physical Android device or emulator**. Requires Mac Hub on same trusted LAN over TLS-pinned HTTPS.
- `AURIS-Bridge.zip`: `298,809` bytes, SHA-256 `2d5487bee4de341983c3068ffe24659c4fbe5f9c612b062b48d490c37cb6052b`, Chrome MV3 unpacked Developer-mode package (`v2.0.0`, Extension ID `njoigpbnempdikkbjkghnpmoegpffkcp`).

## 5. Upstream Liquid Glass & Font Provenance (Read-Only Verified)
- `references/liquid-glass/` pinned at commit `7780238992b64e7938f45a8273a42c84c7e68f1c` (MIT License, Copyright © 2026 Bilal Abdullah Gürşen); all 40 files under `src/components/liquid-glass/` verified byte-identical via `pnpm run verify:glass` (`diff -rq -x '._*'`).
- Fonts & Icons (`@fontsource/cal-sans`, `@fontsource/geist`, `@fontsource/geist-mono` — SIL OFL-1.1 / MIT; `@hugeicons/react` & `@hugeicons/core-free-icons` — MIT): installed locally in `auris-website/package.json`; zero runtime external font CDNs.
- 3D & Animation Runtime (`three@0.187.0` — MIT; `gsap@3.15.1` — Standard GSAP No-Charge License; `@ui-sdk/core@0.1.0-beta.13` & `@ui-sdk/react@0.1.0-beta.13` — MIT; `react@19.3.1` — MIT).

## 6. Website-Authored 3D Models, Textures & Audio (`T04`–`T17`)
| Asset Path | Authoring Source | Format / Size | Content & License |
|---|---|---|---|
| `public/models/auris-sculpture.glb` | `scripts/blender/generate_assets.py` (Blender 5.3.0) | `.glb` / `77,540` B | Custom dual-arc sculpture ribs, glass collar, inner core socket (MIT / Project-owned original) |
| `public/models/lens-rig.glb` | `scripts/blender/generate_assets.py` (Blender 5.3.0) | `.glb` / `128,800` B | Optical carriage rail, bevelled lens carrier bezel, optical biconvex lens mesh (Project-owned original) |
| `public/models/observatory-props.glb` | `scripts/blender/generate_assets.py` (Blender 5.3.0) | `.glb` / `45,948` B | Titanium waveguide splitter hub, optical shutter blade, book plinth, MacBook & phone gallery pedestals (Project-owned original) |
| `public/poster-observatory.svg` | Original authored SVG (`T05`) | `.svg` / procedural | High-contrast dark optical observatory fallback & initial paint poster (Project-owned original) |
| `src/scene/materials.ts` & `src/scene/textures.ts` | Procedural CanvasTextures (`T04`–`T14`) | Runtime procedural | Brushed titanium anisotropic normal/roughness maps, woven carbon albedo/normal/roughness maps, frosted etched glass decals, fake-aggregate & story canvas illustrations (zero external stock images) |
| `src/audio/SoundEngine.ts` | Synthesized Web Audio API (`T17`) | Runtime procedural | 16 original cues (`C01`–`C16`) via oscillators, biquad filters, seeded noise buffer, `DynamicsCompressorNode` (zero external MP3/WAV samples) |
