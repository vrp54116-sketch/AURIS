# Attributions and provenance (scaffold)

> **Status: scaffold only — `BLOCKED_PENDING_APPROVAL`.** No third-party
> code has been copied, cloned, installed, or bundled in this workspace.
> Entries below record intended dependencies and their kit-stated sources;
> licences and commits must be verified from the actual upstream sources
> during the authorised stages before any use.

## Intended third-party components (none present yet)

| Component | Intended use | Kit-stated source | Licence / commit status |
|---|---|---|---|
| Liquid Glass (bilalgursen/liquid-glass) | UI palette, physics, components (MIT-licensed per `TECHFEST-CHECK.md`) | https://github.com/bilalgursen/liquid-glass ; https://liquidglass.onemorethink.dev/ | **Unverified** — repo not cloned in this blocked stage; commit and licence text to be recorded at Stage 01/02 from the pinned clone in `references/liquid-glass/` |
| Ollama 0.40.22 + local Qwen3-4B-Instruct-2507 GGUF registered as `auris-qwen` | Local-only inference on loopback — the **only** model for all AI features (team config 2026-12-12; no download, no cloud API) | https://ollama.com/library/qwen3:4b ; https://docs.ollama.com/capabilities/structured-outputs | Present (team-provided file, not downloaded by this agent): GGUF SHA-256 `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc`, Ollama ID `d277a5c4ad0b`. **Source/licence unrecorded — team must supply before any use in a release or redistribution**; kit: keep model installed separately, do not redistribute unless licensed and needed. Weights git-excluded (`.gitignore`), preserved untouched |
| React 19, Vite, TypeScript, Tailwind v4, Tauri 2, WXT, FastAPI, SQLite | Application stack (fixed decisions) | Kit fixed decisions; Tauri: https://v2.tauri.app/distribute/ ; Chrome: https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world | Not installed; versions to be pinned with lockfiles only in the authorised Stage 01 |

No arbitrary unreviewed agent skills may be installed. The Liquid Glass
skill (`npx skills add bilalgursen/liquid-glass`) may only be installed
after reviewing the official skill in the authorised stage; if
incompatible, copy the official documentation into local references and
follow it.

## Build-kit provenance (this scaffold's source)

Kit location at scaffold time: `/Users/vanshpatel/Downloads/build-kit/`
(extracted from `/Users/vanshpatel/Downloads/AURIS_Build_Kit.zip`).
All 17 files were read in full. SHA-256 (computed 2026-12-12):

| File | SHA-256 |
|---|---|
| `01-foundation.txt` | `dac53a9dc41f78f49109bc9ca05e6649859012cc63ed1d63e6c4f8e42fad7be1` |
| `02-design.txt` | `5c9ee65ff6b19a2b68203db7722d3de2cc0c0ebf9c00c263cc658b503fe97752` |
| `03-app-shell.txt` | `a732d9435f4dde8346331b51e8584bf29d87b18dbad4c17b13c55b711c643d60` |
| `04-local-hub.txt` | `3d0315569c361a5d2e4236ce2ae39e5a7da660dd4e0d50f61b32c2ff0733ea97` |
| `05-ai-engine.txt` | `5b48c3ce03ca932b28e8d62d03c54151e1c81855403538ae3a403cc37164591d` |
| `06-extension-core.txt` | `79ea16ea68c5c430ef2bc5d2d9ab66c27d8cd9ce82fd16ae71fe78779400a8ef` |
| `07-chat-adapters.txt` | `3e90e95f0b349f854176cd5d3ed3df62fdf67e23f15d6896d23921bb5957a92c` |
| `08-connections.txt` | `1ca77673caa4b491ec80ac8c8fb559c5c0719f5787e8c7f041621bc42ab70eb2` |
| `09-insights-family.txt` | `a37278415c485b250cf5250689ba1cc86dc76874873f88c814c5ddcb93332382` |
| `10-stories.txt` | `ad510875298b422388ac51d69b916ad0c48277ba54867ac8ab19b0d5cb9ba550` |
| `11-native-mobile.txt` | `bd1aeca2c707e501de029023c2660afbb3fd1b43abfb5f73115c6ca847b79a3d` |
| `12-evaluation.txt` | `b2105efd3e36cdac49fa16c801b1774be685debff434365b881d7523870bb704` |
| `13-visual-polish.txt` | `b49905ff9a91eb4f5fd4e1a463cd10b1d4aaeaa1558460088001d3db4e27ca07` |
| `14-packaging.txt` | `e0a56be3594762463b2bfd39e23b790d8a680d84da804332ba98b7e51ddf1076` |
| `15-final-gate.txt` | `9aa15f60a1a071b30a67194ecf75f8bf07263936c3c770330f942d81fbc17594` |
| `README.md` | `316fcb33a27330054930232a64c0d09215fc23de17f9cf35f26f7ac10025e2b4` |
| `TECHFEST-CHECK.md` | `e0fec4308eb9177dc5f4447cd246fff2fdb56992331ad175bbc6bc7aeba50559` |

A combined prompt file also exists at
`/Users/vanshpatel/Downloads/AURIS_15_Master_Prompts.md`; it was used only
as a cross-check in the approval search.

Official SparkX statement (read-only extraction 2026-12-12, temp space
only; no copy retained in this workspace): 13 pages, 193,586 bytes,
SHA-256 `12ea7bc6af5eb459657e8daedf8053989c5beaa6847ab9500f4b0ba7d0cfb30a`,
URL in `docs/COMPLIANCE.md`. Extraction tooling (pypdf) was installed only
to a temporary target directory for this read and removed afterwards; it
is not a project dependency.

## Provenance rules going forward

- Record every upstream clone's commit hash, licence text location, and
  dependency tree at the stage that introduces it.
- Keep team-authored, AI-assisted, and library code distinguishable;
  never imply upstream UI was authored by the team (Stage 15).
- Package licence notices (including upstream and model) with releases;
  no model redistribution unless licensed and needed (Stage 14).

## Addendum 2026-12-12 (master recovery) — Liquid Glass pinned, skill installed, versions recorded

| Item | Record |
|---|---|
| Liquid Glass repo | `https://github.com/bilalgursen/liquid-glass` cloned to `references/liquid-glass/` (nested git, git-excluded from root history; restore: `git clone https://github.com/bilalgursen/liquid-glass references/liquid-glass` then `git -C references/liquid-glass checkout 7780238992b64e7938f45a8273a42c84c7e68f1c`) |
| Pinned commit | `7780238992b64e7938f45a8273a42c84c7e68f1c` — "Merge pull request #130 from bilalgursen/thriveondev-stays-gold", 2026-12-12 05:18:47 +0300 (`git log -1`) |
| Licence | MIT — `LICENSE`: "Copyright (c) 2026 Bilal Abdullah Gürşen" (full text in clone). Upstream `package.json` name `cheerful-coral`, private (docs-site repo; kit components under `src/components/liquid-glass/`) |
| Official skill | Reviewed `skills/liquid-glass/SKILL.md` (+ `references/components.md`, `layout.md`) **before** install. Installed via `npx -y skills add bilalgursen/liquid-glass -y` → project-local `.agents/skills/liquid-glass/`; `skills-lock.json` records same commit `7780238…`; `diff -r` vs clone's `skills/liquid-glass/` is empty (identical). Skills CLI security panel: Gen Safe / Socket 0 alerts / Snyk **MEDIUM (1 issue)** — recorded, not hidden; skill files are markdown instructions only, read in full. CLI `list` shows agents incl. Kilo-family detection (`+1 more`). Reuse path if a future agent lacks the skills CLI: read `references/liquid-glass/skills/liquid-glass/SKILL.md` directly. |
| Model (`auris-qwen`) | Unchanged: GGUF SHA-256 `8cdb57…82641fc` (2,497,280,448 B), Ollama ID `d277a5c4ad0b`, blob in `~/.ollama` (2.3 Gi). Source/licence still **unrecorded** (team to supply; blocks redistribution). Validation outcome: D-011. |

Workspace dependency versions actually installed (lockfile-pinned;
full detail in `docs/ENVIRONMENT_INVENTORY.md` addendum): react 19.3.1,
vite 6.4.6 / WXT-bundled 8.4.2, tailwindcss 4.3.5, typescript 5.9.3,
vitest 3.2.7, eslint 9.39.5, tauri cli/api 2.13.0, wxt 0.20.27,
playwright 1.66.0; backend fastapi 0.168.0, uvicorn 0.56.0, pydantic
2.14.4, pytest 9.2.0, httpx 0.29.0. All free/open-source; ₹0 spent.

## Addendum 2026-12-12 (Stage 02) — Shared UI Installation & Bundled Font Provenance

| Item | Record |
|---|---|
| `packages/ui/src/components/liquid-glass/` (40 files) | Verbatim byte-for-byte copy from `references/liquid-glass/src/components/liquid-glass/` @ `7780238992b64e7938f45a8273a42c84c7e68f1c` (MIT © 2026 Bilal Abdullah Gürşen; embedded MIT notices preserved for upstream ports including Glass HQ `liquid-glass` 0.0.2, Jakub Antalik `libraries.dev/waves`, Noman Ijaz `glimm.dev`, Arc UI, HorizonX, Transitions.dev, Chánh Đại, Glisse). Verified identical via `diff -rq -x '._*'`. |
| `@ui-sdk/core` & `@ui-sdk/react` | Exact pin `0.1.0-beta.13` (matching `references/liquid-glass/package.json`) installed in `packages/ui` and `apps/auris-app`. |
| `@hugeicons/react` & `@hugeicons/core-free-icons` | Installed in `apps/auris-app` (`pnpm-lock.yaml` pinned) for toolbar/control icons matching upstream examples. |
| `@fontsource/cal-sans`, `@fontsource/geist`, `@fontsource/geist-mono` | SIL Open Font License 1.1 (`OFL-1.1`), bundled locally as `.woff`/`.woff2` assets in `apps/auris-app` (`pnpm-lock.yaml` pinned); no external Google Fonts CDN calls at runtime. |
| Original AURIS brand assets | `packages/ui/src/brand/AurisBrand.tsx`, `apps/auris-app/public/auris-icon.svg`, `favicon.svg`, `auris-wordmark.svg`, and `apps/auris-app/src-tauri/icons/*` — original team/project SVG & native icon assets derived solely from the reference monochrome + `--brand` (`#3291ff`) palette. |
