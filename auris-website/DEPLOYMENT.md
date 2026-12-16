# DEPLOYMENT.md — Standalone Export & Vercel Deployment Guide

> **Status:** Complete architecture (`T22`). Clean standalone copy verification outside `/Volumes/SSD/AURIS ` scheduled in `T22`/`T28` verification pass.

## 1. Governance & Hosting Rules
- **No unapproved deploy/push:** Do **not** deploy to Vercel or push to any remote git repository without explicit project-owner authorisation.
- **Standalone isolation:** `auris-website/` has its own `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `vite.config.ts`, `tsconfig.json`, and `vercel.json`. It imports nothing from the parent AURIS app at build/runtime.
- **No excluded secrets or heavy weights:** `.gguf` weights, SQLite databases, developer paths, private test logs, and installer binaries (`DMG` / `APK` / `ZIP`) are never copied into `auris-website/`.
- **Dev labs tree-shaken out:** `src/labs/MaterialLab.tsx` and `src/labs/MotionLab.tsx` are behind `import.meta.env.DEV` lazy imports and excluded from `dist/`.

## 2. Vercel Project Settings (`vercel.json`)
`auris-website/vercel.json` is preconfigured for root-directory deployment on Vercel:
- **Root Directory (in Vercel dashboard):** `auris-website` (or project root if exported standalone)
- **Framework Preset:** `Vite` (`vite`)
- **Install Command:** `pnpm install --frozen-lockfile`
- **Build Command:** `pnpm run build`
- **Output Directory:** `dist`
- **Scoped SPA Rewrites:**
  - `/(present|download|details|credits)` → `/index.html`
  - Deliberately scopes SPA HTML fallback to valid client routes so missing `/assets/*`, `/models/*`, or `/brand/*` paths continue returning genuine HTTP `404` responses on Vercel rather than masked `index.html` documents.
- **Immutable Cache Headers:** `/assets/(.*)` and `/models/(.*)` serve `public, max-age=31536000, immutable`.

## 3. Publishing Real Binary Downloads (`/download`)
Public download links are controlled by `src/data/releases.json` (`downloadUrl` per artifact) and validated in `src/routes/DownloadRoute.tsx`:
1. Host `AURIS-2.0-macOS.dmg`, `AURIS-Bridge.zip`, and `AURIS-2.0-Android.apk` on an owner-approved direct HTTPS release host (verifying exact SHA-256 checksums match `releases.json`).
2. Populate each artifact's HTTPS `downloadUrl` in `src/data/releases.json` (and update `status` only after runtime/host verification — never mark Android hardware-verified unless tested on a real device).
3. Rebuild (`pnpm run build`) and deploy when ready.
4. **Local Offline / Rehearsal Testing:** Setting `VITE_LOCAL_RELEASE_BASE_URL=http://127.0.0.1:4190` during a local Vite build/dev session wires download buttons directly to a local static file server serving the verified `releases/AURIS-2.0-Signature/` folder without modifying production `releases.json`.

## 4. Clean Standalone Verification Procedure
Run on a clean temporary copy outside `/Volumes/SSD/AURIS ` (excluding `node_modules`, `dist`, `artifacts`, `._*`):
```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
```
Note: `pnpm run verify:glass` expects the parent repository's `../references/liquid-glass/` directory and runs inside the AURIS workspace; standalone exports outside the repo verify via `typecheck`, `lint`, `test`, and `build`.
