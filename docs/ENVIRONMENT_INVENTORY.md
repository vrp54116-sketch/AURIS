# Environment inventory (read-only)

> **Status:** Read-only inventory taken 2026-12-12 in the blocked branch.
> No packages were installed, no model was downloaded, and no files outside
> this documentation scaffold were changed to produce it. Commands are listed
> verbatim so the team can re-run them.
>
> Workspace root: `/Volumes/SSD/AURIS ` (trailing space in the folder name).
> At inventory time the root was empty and was **not** a git repository
> (`git -C "/Volumes/SSD/AURIS " status` →
> `fatal: not a git repository …`). Device serial numbers / hardware UUIDs
> shown by `system_profiler` are deliberately omitted from this record.

## Machine and OS

| Item | Observed value | Command |
|---|---|---|
| Architecture | `arm64` (Apple silicon) | `uname -m` |
| Kernel | `Darwin 27.2.0 … RELEASE_ARM64_T8132 arm64` | `uname -a` |
| macOS | ProductVersion `27.2.1`, BuildVersion `26B131` | `sw_vers` |
| Model | MacBook Air, Identifier `Mac16,12` | `system_profiler SPHardwareDataType` |
| Chip / cores | Apple M4, 10 cores (4 Performance + 6 Efficiency); `hw.physicalcpu`/`hw.logicalcpu` = 10/10 | `sysctl -n machdep.cpu.brand_string`, `sysctl -n hw.physicalcpu` |
| RAM | 16 GB (`hw.memsize` = 17179869184 bytes) | `sysctl -n hw.memsize` |

## Disk

| Volume | Size | Used | Available | Capacity | Command |
|---|---|---|---|---|---|
| `/Volumes/SSD` (workspace volume) | 238 Gi | 21 Gi | 218 Gi | 9% | `df -h /Volumes/SSD` |
| `/` (system volume) | 228 Gi | 13 Gi | **3.4 Gi** | 79% | `df -h /` |

The AURIS workspace itself measured 32K (`du -sh`) before scaffolding.
Caution: the system volume has only 3.4 Gi free. Large installs or caches
should be directed to the SSD volume where tooling allows; do not assume
system-volume space for SDKs, model weights, or build caches.

## Toolchain versions (exact observed output)

| Tool | Version / location | Assessment |
|---|---|---|
| Node.js | `v24.22.1` — `/Users/vanshpatel/.local/toolchains/node-v24.22.1-darwin-arm64/bin/node` | Present |
| pnpm | `12.18.0` — `/Users/vanshpatel/.local/bin/pnpm` | Present |
| npm | `11.19.1` | Present (bundled with Node) |
| Python | `Python 3.15.2` (`python3` and `python`) — `/Library/Frameworks/Python.framework/Versions/3.15/bin/python3` | Meets "Python >= 3.10" by version; **FastAPI/SQLite compatibility is unverified** (no project exists yet, nothing was run) |
| Rust | `rustc 1.100.0 (0ef1bc386 2026-11-09)`; `cargo 1.100.0 (3acc79c0c 2026-11-05)` | Present |
| Xcode | `Xcode 27.2`, Build `27B52`; `xcode-select -p` → `/Applications/Xcode.app/Contents/Developer` | Full Xcode present |
| Xcode CLT package | `com.apple.pkg.CLTools_Executables` version `27.2.0.0.1792721180` installed | Present |
| Java | `openjdk version "25.0.5" 2026-10-20 LTS` (Temurin 25.0.5+8); `javac 25.0.5`; `JAVA_HOME=/Users/vanshpatel/.local/toolchains/jdk-25.0.5+8/Contents/Home` | Present; **compatibility with Android/Tauri tooling is unverified** — JDK 25 may be newer than some tooling expects. Flagged for the authorised stage; no install/downgrade was performed or approved here |
| Git | `git version 2.54.0 (Apple Git-157)` | Present; workspace is not yet a repository |
| uv | present at `/Users/vanshpatel/.local/bin/uv` (version not queried) | Present (not required by the kit) |
| bun | not found on PATH | Absent (not required by the kit) |

## Android SDK / NDK

- `ANDROID_HOME` and `ANDROID_SDK_ROOT`: unset.
- SDK root found at Homebrew's command-line-tools install:
  `/opt/homebrew/share/android-commandlinetools/` (contains `build-tools`,
  `cmake`, `cmdline-tools`, `emulator`, `licenses`, `ndk`, `platform-tools`,
  `platforms`). The conventional `~/Library/Android/sdk` does not exist.
- `sdkmanager --list_installed` (exit 0) reported:
  - `build-tools;34.0.0`, `build-tools;35.0.0`, `build-tools;36.0.0`
  - `cmake;3.22.1`
  - `ndk;28.2.13676358` (side-by-side NDK 28.2.13676358)
  - `platform-tools` 37.0.1
  - `platforms;android-34`, `platforms;android-35`, `platforms;android-36`
- `adb` 1.0.41 (Platform-Tools 37.0.1-15733141) at `/opt/homebrew/bin/adb`
  → `/opt/homebrew/share/platform-tools/adb`.
- An `emulator` directory exists but `--list_installed` listed no system
  images; emulator/device availability is **unverified**.
- `sdkmanager` printed a deprecation warning directing users to the Android
  CLI; recorded here as an observation only.

Unresolved for the authorised stage: point the project's Android config at
the Homebrew SDK root (or a team-chosen root on the SSD), set the env vars,
and verify JDK/tooling compatibility. None of that was changed here.

## Ollama / local model

- `ollama` binary: **not found** on PATH; `/Applications/Ollama.app` absent;
  `OLLAMA_HOST` unset.
- `ollama --version` and `ollama list` could not run.
- Therefore `qwen3:4b` is **not installed**. Installing Ollama and pulling
  the model require explicit human approval (Stage 05) and disk space on
  the workspace volume; neither was requested or performed in this
  read-only inventory.

## Chrome

- `/Applications/Google Chrome.app` present; bundle short version
  `159.0.8154.58` (`defaults read …/Info.plist CFBundleShortVersionString`).
- No `chrome`/`google-chrome` binary on PATH (normal for a macOS app bundle;
  not a defect).
- No extension was loaded or tested; developer-mode loading is a manual
  human step (Stages 06/08).

## Approval search performed (summary; detail in COMPLIANCE.md)

Content/hit search for `approv`, `organiser`, `organizer`, `authoris`,
`authoriz`, `permission`, `SparkX`, `Techfest`, `Doubt section`, `judge`
over the kit and `AURIS_15_Master_Prompts.md`, plus filename searches for
approval/organiser/techfest/sparkx/authoris/response names under Downloads,
Desktop, Documents, and the AURIS root. The only relevant record is
`TECHFEST-CHECK.md` itself (the question to submit). No organiser response
was found.

## Addendum 2026-12-12 (later pass) — Ollama + `auris-qwen` now present

The Ollama section above is historical (first inventory). A later read-only
check in this pass observed a changed environment — installed/registered
outside this agent pass, before this check; this agent ran **no** import,
inference, service start, or warm-up:

- `ollama` at `/usr/local/bin/ollama` → `/Applications/Ollama.app/…`;
  `ollama --version` → `0.40.22` (app bundle `CFBundleShortVersionString`
  also `0.40.22`).
- `ollama list` → `auris-qwen:latest  d277a5c4ad0b  2.5 GB` (modified
  minutes before the check).
- `ollama show auris-qwen` (metadata only) → architecture `qwen3`,
  parameters `4.0B`, quantization `Q4_K_M`, context length 262144,
  embedding length 2560, template `gguf_chat_template`; parameters
  `num_ctx 4096`, `temperature 0.4`; capabilities listed: tools, thinking,
  completion.
- `ollama ps` → empty: registered but **not loaded** at check time (no
  warm-up had occurred in this pass; launch warm-up remains an authorised-
  stage requirement).
- Model files (preserved, untouched by this pass): `models/` contains
  `Qwen3-4B-Instruct-2507-Q4_K_M.gguf` — 2,497,280,448 bytes, mtime
  2026-12-12 15:28:32 (local), SHA-256
  `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc` — and
  `Modelfile` (92 bytes, SHA-256
  `be1f930749f84a65579656b9df2b84937e08fef81c2b5e99372826db68f65df8`):
  `FROM ./Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, `temperature 0.4`,
  `num_ctx 4096`.
- Git: workspace is still not a repository (`git status` fails as before),
  so the weights are not tracked; `.gitignore` now excludes `models/*.gguf`
  for when a repository is initialised.
- Approval gate unchanged: filename re-search again found only
  `TECHFEST-CHECK.md`; no organiser response recorded.

## Commands run for this inventory

`uname -a`, `uname -m`, `sw_vers`, `sysctl -n machdep.cpu.brand_string`,
`sysctl -n hw.memsize`, `sysctl -n hw.physicalcpu`, `sysctl -n hw.logicalcpu`,
`df -h /Volumes/SSD`, `df -h /`, `du -sh "/Volumes/SSD/AURIS "`,
`node --version`, `pnpm --version`, `npm --version`, `python3 --version`,
`python --version`, `rustc --version`, `cargo --version`, `java -version`,
`javac -version`, `xcode-select -p`, `xcodebuild -version`, `git --version`,
`adb --version`, `sdkmanager --list_installed`,
`system_profiler SPHardwareDataType`, `defaults read` on the Chrome bundle,
`pkgutil --pkg-info=com.apple.pkg.CLTools_Executables`, plus PATH lookups
(`which`-equivalent) and existence checks for the Android SDK paths, Ollama,
and Chrome. `git status` in the AURIS root was also run (not a repository).

No builds, installs, or tests were run. Nothing in this inventory implies
any prerequisite is project-verified beyond the versions above.

## Addendum 2026-12-12 (master recovery) — installed workspace + genuine inference

Toolchain re-verified live: node v24.22.1, pnpm 12.18.0, npm 11.19.1,
Python 3.15.2, rustc/cargo 1.100.0, Temurin JDK 25.0.5+8, Xcode 27.2,
git 2.54.0, Ollama 0.40.22, adb 37.0.1; Android SDK/NDK under
`/opt/homebrew/share/android-commandlinetools/` (`ANDROID_HOME` unset —
Stage 11 config decision). System volume ~3.6-3.7 Gi free after installs
(pnpm store at `~/Library/pnpm/store/v11` + Playwright Chromium headless
shell 160.0.8195.19 in `~/Library/Caches/ms-playwright/`; Playwright
browser install onto the external SSD failed on `__dirlock` stale-lock —
use default cache path. SSD ~216 Gi free).

Installed workspace versions (pnpm-lock.yaml; `pnpm list --depth 0`):
react/react-dom 19.3.1, vite 6.4.6 (auris-app/chat-lab) and 8.4.2 (inside
WXT 0.20.27), @vitejs/plugin-react 4.7.0, tailwindcss/@tailwindcss/vite
4.3.5, typescript 5.9.3, vitest 3.2.7, eslint 9.39.5 +
typescript-eslint 8.75.0, @tauri-apps/cli + api 2.13.0, wxt 0.20.27,
@playwright/test 1.66.0. Backend venv (`backend/.venv`, git-excluded):
fastapi 0.168.0, uvicorn 0.56.0, pydantic 2.14.4, starlette 1.10.0,
pytest 9.2.0, httpx 0.29.0 (StarletteDeprecationWarning re httpx2 noted).
pip prints "Ignoring invalid distribution" warnings for AppleDouble
artefacts in the venv on this volume; installs/tests still work.

Genuine `auris-qwen` inference (loopback `/api/chat`, `think:false`,
temp 0.4/num_ctx 4096 from Modelfile; service already running, model
registered ID `d277a5c4ad0b`, GGUF SHA-256 verified unchanged
`8cdb57…82641fc`, Ollama blob digest matches GGUF; `~/.ollama` 2.3 Gi —
this is the duplicate-storage cost of registration, weights preserved):

| Case | Latency (warm) | Genuine output summary | Verdict |
|---|---|---|---|
| EN rewrite (bare) | 2.9 s cold | Apology/deflection, intent lost | FAIL quality |
| HI rewrite (bare) | 0.8 s | Meaning drifted | FAIL quality |
| Hinglish rewrite | 1.3 s | Barely changed | FAIL quality |
| Gujarati rewrite | 2.6 s | Gujarati script, garbled | FAIL quality |
| EN/HI/GU rewrite (system prompt) | 0.8-1.8 s | Still deflection/drift/unchanged | FAIL quality |
| Structured JSON (bare) | 1.4 s | Schema-valid JSON but `category:safe, needs_rewrite:false` for an insult | FAIL semantics |
| Structured JSON (system prompt) | 1.1 s | `category:insult` correct, `needs_rewrite:false, rewrite:""` still wrong | PARTIAL |

Pipeline (load, chat API, `format` schema enforcement) works; semantic
rewrite/classification quality does not yet. **No quality pass is
claimed** — Stage 05 must fix prompts/schema and evaluate properly
(D-011). No model was downloaded, imported, or substituted; no cloud API used.
