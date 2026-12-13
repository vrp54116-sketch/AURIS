# Third-Party Notices & Model Provenance (AURIS v0.1.0)

This file accompanies AURIS release artifacts (`AURIS-macOS-arm64.dmg`, `AURIS-Android-arm64.apk`, `AURIS-Bridge.zip`, and `AURIS-Bridge/`). Full dependency inventories and pinned lockfiles live in `docs/ATTRIBUTIONS.md`, `pnpm-lock.yaml`, `apps/auris-app/src-tauri/Cargo.lock`, and `backend/requirements-sidecar.txt`.

## 1. Local AI Model (`auris-qwen`) — Not Redistributed

- **Model weights (`Qwen3-4B-Instruct-2507-Q4_K_M.gguf`):** 2,497,280,448 bytes, SHA-256 `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc`, Ollama manifest digest `d277a5c4ad0bc699d4c27341c7183ef86dccf5f83475924a13e70c08e8e40c3c` (`auris-qwen:latest`).
- **Redistribution policy:** **NOT redistributed** in `AURIS-macOS-arm64.dmg`, `AURIS-Android-arm64.apk`, `AURIS-Bridge.zip`, or `releases/`. Upstream source/licence provenance for this team-provided GGUF file remains unrecorded in `docs/ATTRIBUTIONS.md`; per project rules, model weights remain installed separately on the user's Mac via Ollama (`0.40.22`) and are never bundled into release installers.
- **Modelfile (`models/Modelfile`):** 92 bytes, SHA-256 `be1f930749f84a65579656b9df2b84937e08fef81c2b5e99372826db68f65df8` (`FROM ./Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, `temperature 0.4`, `num_ctx 4096`).

## 2. Upstream UI System (Liquid Glass)

- **Source:** `https://github.com/bilalgursen/liquid-glass` (pinned commit `7780238992b64e7938f45a8273a42c84c7e68f1c`)
- **Licence:** MIT License (`Copyright (c) 2026 Bilal Abdullah Gürşen`)
- **Notice:** Verbatim components under `packages/ui/src/components/liquid-glass/` preserve embedded MIT headers from upstream ports (Glass HQ `liquid-glass` 0.0.2, Jakub Antalik `libraries.dev/waves`, Noman Ijaz `glimm.dev`, Arc UI, HorizonX, Transitions.dev, Chánh Đại, Glisse).

```text
MIT License

Copyright (c) 2026 Bilal Abdullah Gürşen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 3. Bundled Fonts (SIL Open Font License 1.1)

Bundled locally inside the application assets (no external font CDN requests):

- `@fontsource/cal-sans` (`5.3.1`) — OFL-1.1
- `@fontsource/geist` (`5.3.1`) — OFL-1.1
- `@fontsource/geist-mono` (`5.3.1`) — OFL-1.1

## 4. Production JavaScript Libraries

- `react` (`19.3.1`), `react-dom` (`19.3.1`), `scheduler` (`0.28.0`) — MIT
- `@hugeicons/react` (`1.1.11`), `@hugeicons/core-free-icons` (`4.5.0`) — MIT
- `@ui-sdk/core` (`0.1.0-beta.13`), `@ui-sdk/react` (`0.1.0-beta.13`) — Apache-2.0
- `@tauri-apps/api` (`2.13.0`) — MIT OR Apache-2.0
- `wxt` (`0.20.27`, build tool for Chrome MV3 extension) — MIT

## 5. Frozen Python Sidecar (`auris-hub`) Dependencies

Frozen into `AURIS.app/Contents/MacOS/auris-hub` from `backend/requirements-sidecar.txt` using Python `3.12.16` (PSF-2.0):

- `fastapi==0.168.0`, `pydantic==2.14.4`, `pydantic_core==2.50.5`, `anyio==4.16.0`, `h11==0.16.0`, `annotated-doc==0.0.7`, `annotated-types==0.8.0`, `typing-inspection==0.4.5`, `altgraph==0.17.5`, `macholib==1.16.4`, `setuptools==84.2.1` — MIT
- `uvicorn==0.56.0`, `starlette==1.10.0`, `httpx==0.29.0`, `httpcore==1.0.9`, `click==8.5.1`, `idna==3.22` — BSD-3-Clause
- `certifi==2026.11.20` — MPL-2.0
- `opentelemetry-api==1.46.1` — Apache-2.0
- `packaging==26.4` — Apache-2.0 OR BSD-2-Clause
- `typing_extensions==4.16.0` — PSF-2.0
- `pyinstaller==6.16.0` — GPLv2-or-later with special bootloader exception permitting non-GPL distribution of frozen applications; `pyinstaller-hooks-contrib==2026.11` — Apache-2.0 / GPL-2.0-or-later

## 6. Rust / Tauri Native Shell & Android Dependencies

- **Tauri 2 (`2.13.0`) & Rust crates (`apps/auris-app/src-tauri/Cargo.lock`):** MIT, Apache-2.0, BSD-3-Clause, MPL-2.0, ISC, Zlib, Unicode-3.0 (exact crate graph recorded via `cargo metadata --locked --offline`).
- **AndroidX & Material (`apps/auris-app/src-tauri/gen/android/app/build.gradle.kts`):**
  - `androidx.webkit:webkit:1.14.0`, `androidx.appcompat:appcompat:1.7.1`, `androidx.activity:activity-ktx:1.10.1`, `androidx.lifecycle:lifecycle-process:2.10.0`, `com.google.android.material:material:1.12.0` — Apache-2.0.
