# AURIS 2.0 Signature — Judge Demonstration Guide

> **Demonstration Integrity Rules**
> - Use **only fictional demonstration conversations and controlled synthetic test accounts** (never real minors' chats or unsuspecting third parties).
> - **Chat Lab** (`http://127.0.0.1:5174/chat-lab/`) must be explicitly introduced as a **controlled synthetic environment**.
> - Never claim live verification on third-party platforms (WhatsApp Web, Discord Web, Instagram Direct) unless genuinely tested with an age-eligible consenting test account; otherwise demonstrate outgoing adapters in **Chat Lab** (or clearly labelled synthetic DOM test).
> - Never hardcode or simulate AI outputs; show genuine local `auris-qwen` latency and honest readiness/error states.
> - **Competition notice:** `SOFTWARE_DEVELOPMENT: AUTHORISED BY PROJECT OWNER` (D-013); `COMPETITION_ELIGIBILITY: PENDING ORGANISER CLARIFICATION` (`docs/COMPLIANCE.md`). Do not imply organiser approval or use unauthorised external coding assistants during restricted live rounds.

---

## Pre-Demo Checklist (5 Minutes Before)

1. Confirm Ollama is installed and `auris-qwen:latest` is present (`ollama list`), or verify weights exist in `models/` for automatic registration.
2. Quit any prior `AURIS` / `auris-hub` processes so port `48731` is free (`lsof -i :48731`).
3. Ensure `AURIS.app` (installed from `AURIS-2.0-macOS.dmg`) has passed first-run Gatekeeper approval (**Control-click → Open**).
4. Have desktop **Google Chrome** open to a clean **test profile** (no personal chats/accounts).
5. If demonstrating Chat Lab, have the local synthetic Chat Lab page served (`http://127.0.0.1:5174/chat-lab/`), clearly labelled as synthetic.

---

## Step-by-Step Walkthrough (23 Points)

### 1. The Problem AURIS Addresses
- Explain the SparkX J2 KindSpace challenge: young people encounter cyberbullying, peer pressure, exclusion, and distress online, yet existing moderation tools either rely on invasive cloud surveillance (uploading private chats to remote servers) or punitive blocking that ignores context, humour, and Indian multilingual expression (English, Hindi, Hinglish, Gujarati).
- AURIS pairs **KindFilter** (local-first contextual draft reflection and incoming shield) with **NarraSafe / AURIS Stories** (personalised, non-judgemental interactive fiction) and privacy-preserving **Family Space** — running **100% locally on the student's Mac**.

### 2. Native Application Launch (Cinematic Startup)
- Open **`AURIS.app`** from `/Applications` (no Terminal commands).
- Point out the **cinematic LaunchSplash** (`LaunchLogo` SVG line-draw + `ModelReadinessMark`) and show that the UI remains responsive and dismissible without blocking on model warm-up.
- Toggle **Light / Dark theme** using the top-right theme button to show the original **Liquid Glass Sweep** transition (`turnTheme`).

### 3. Automatic Hub Startup
- Point to the menu-bar tray icon (**AURIS Hub**) and open **Settings → Diagnostics / Mac Hub** to show that `AURIS.app` automatically spawned the bundled `auris-hub` sidecar (`127.0.0.1:48731`, SQLite schema v10) with zero manual scripts.

### 4. Local Account Registration and Login
- Navigate to **Create account**, register a synthetic student account (e.g., `demo_student`, Grade 7, password ≥ 12 chars, explicit consent checkbox — activity recording and family sharing start **OFF**).
- Note that credentials are hashed locally with `scrypt` ($N = 2^{17}$) and the opaque session token is stored in **macOS Keychain**, never `localStorage`.

### 5. Student Dashboard (`Today`)
- Show the **Today** workspace: clear left-aligned laptop navigation rail, Liquid Glass surfaces, and quick entry points to **Rewrite**, **Story Library**, and **Check protection** (noting AURIS works standalone even without Chrome).

### 6. Local Qwen Model Operation
- Show the **Local model** readiness indicator transitioning to **`AI ready · auris-qwen`** (loopback Ollama `127.0.0.1:11434`, `OLLAMA_NO_CLOUD=1`, team's `Qwen3-4B-Instruct-2507-Q4_K_M.gguf`).
- Emphasise: no cloud API keys, no internet dependency for inference, and no raw Ollama exposure to browsers or LAN.

### 7. Saving the Chrome Extension
- Open **Connections → Connect Chrome**.
- Click **Download extension ZIP** (or **Extract to folder…**) to save the exact verified `AURIS-Bridge.zip` (`v2.0.0`) bundled inside `AURIS.app`, with zip-slip protection and SHA-256 verification.

### 8. Loading via `chrome://extensions`
- Open `chrome://extensions` in the test Chrome profile, enable **Developer mode**, click **Load unpacked**, and select the extracted `AURIS-Bridge/` folder (`manifest.json` at root).
- Confirm **AURIS Bridge v2.0.0** (`njoigpbnempdikkbjkghnpmoegpffkcp`) loads cleanly.

### 9. Explicit Website Permission
- Open the **AURIS Bridge** toolbar popup in Chrome (highlight the Midnight Liquid Glass hero card, `MAC HUB Online`, `Local AI · ready`, and `Overview` / `Sites` tabs).
- Show that **no websites have access by default** (`host_permissions` is empty; all sites are under `optional_host_permissions` and require an explicit Chrome user click).

### 10. Extension Pairing
- In `AURIS.app` (**Connections**), click **Connect extension** to generate a single-use 20-character pairing code.
- Paste it into the **AURIS Bridge** popup → click **Connect** → compare the **8-character verification code** on both screens → click **Confirm match** in `AURIS.app`.
- Show the popup lands in **`Paused`** by default (safe-by-default).

### 11. Connections and Individual Switches
- Show **Apps on this device** (local macOS LaunchServices discovery only — explicitly marked `Installed · Unsupported` or `Not detected`, never scanning message contents).
- Show **Master protection** switch in `AURIS.app` and **Pause all protection** in the popup, plus **Desired: Chat Lab** and the per-site **Sites** tab (`WhatsApp Web`, `Discord Web`, `Instagram Direct`).
- Resume protection in the popup and grant Chrome permission for the synthetic **Chat Lab** via explicit click.

### 12. Real Supported-Platform Draft Analysis
- Open the **synthetic Chat Lab** (`http://127.0.0.1:5174/chat-lab/`, clearly labelled as a synthetic test fixture).
- Type a harmful draft with a legitimate request (e.g., `"Give my notes back, idiot!"` or Hinglish `"Idiot, mujhe mera book do."`), wait for live local `auris-qwen` analysis, and inspect the result.
- Also demonstrate standalone **Rewrite** in `AURIS.app` across English, Hindi, Hinglish, or Gujarati.

### 13. Floating Replace Interaction
- Show the **Replace** interaction (and demonstrate the Floating Liquid Glass **Replace** capsule in the synthetic composer fixture / Chat Lab `Use suggestion` + `Meta+Z` undo):
  - Clicking **Replace** / **Use suggestion** updates the draft through browser editing transactions (`insertText`) and **never automatically sends the message**.
  - Pressing `Meta+Z` (or **Undo**) restores the original draft immediately.

### 14. Safe-Message Non-Interference
- Enter a **neutral disagreement** or harmless slang (e.g., `"I disagree with your idea for the project, let's compare both."` or `"That presentation was crazy good!"`).
- Confirm AURIS classifies it as **Safe** (`Looks respectful`) and **does NOT show Replace** or interfere with normal conversation.

### 15. Protection Pause
- Toggle **Pause all protection** (in the Chrome popup or **Master protection** in `AURIS.app`).
- Show that checks stop immediately, overlays disappear, and Chrome permissions remain remembered until explicitly revoked (**Revoke** removes Chrome host permission).

### 16. Visual Insights
- Enable **Activity recording** in **Settings** (`Consent` opt-in), run a few synthetic checks (accept one, dismiss one), then open **Insights**.
- Point out the KPI strip, `Acceptance rate` ring, SVG activity trend chart, outcomes donut, and platform/direction breakdowns — computed deterministically from real consented events (**never raw message text**).

### 17. Personalised Story Recommendation
- Open **Stories** (or click **Open in Stories** from **Insights**).
- Show the neutral **Recommended** topic card derived strictly from consented aggregate counts (or transparent starter pick when counts are below threshold), explaining *"Nothing about you is inferred"* and letting the student choose any of the 8 topics.

### 18. Interactive Story Generation
- Click **Create story** (upstream `GlassActionButton` showing real pending/success/error states).
- Local `auris-qwen` generates the story plan + Chapter 1, revealing via **Liquid Glass Sweep** only after schema & safety validation passes.
- Pick a choice in Chapter 1 to trigger progressive on-demand Chapter 2 generation (`POST /v1/stories/continue`) with distinct consequences.

### 19. Full-Page Reader and Minimise/Resume
- Click **Expand** to enter the distraction-free **full-page Portal reader** (`100vw × 100dvh`), adjust typography (`15–23px`, persisted in SQLite), save the story (`Save this story`), press `Escape` or **Close/Minimise**, and **Resume** from **Continue reading** in the persistent story library (surviving app restart).
- Demonstrate **Slide to delete** (`GlassSlideToConfirm`) to confirm student ownership of stored stories.

### 20. Guardian Pairing and Limited Sharing
- Register/sign in to a synthetic **Parent / Guardian** account (`demo_guardian`), generate a family invite code, claim & dual-confirm it from the student account.
- Enable selective sharing toggles (`Outcomes`, `Story lessons`) on the student account.
- In **Parent → Family Space**, show:
  - Coarse aggregated metrics only (`<5` complementary suppression hides small cells; **zero raw chat text**, **zero story titles or choices**).
  - Student-initiated **Help request** (`Ask for help`) vs voluntary withdrawal.

### 21. Android-to-Mac Connection (Status & Honest Boundary)
- Open **Connections → Phone** in `AURIS.app` to show the opted-in private-IPv4 TLS-pinned server (`https://auris.local:48732`, per-install SHA-256 certificate fingerprint, 5-minute single-use pairing).
- State honestly: `AURIS-2.0-Android.apk` (`arm64-v8a`, `usesCleartextTraffic=false`, `apksigner` verified) is packaged in `releases/AURIS-2.0-Signature/`, and the TLS-pinned Hub side passed 29/29 checks (`tests/stage11.mjs`), **while Android phone hardware/emulator runtime remains unverified** because no Android handset or emulator was attached during verification.

### 22. Privacy and Architecture
- Recap the local-first architecture: React 19 + Tauri 2 + WXT Chrome MV3 + Python FastAPI/SQLite + Ollama `auris-qwen` on loopback (`127.0.0.1`).
- Zero cloud APIs, zero raw chat storage (verify via **Settings → Delete recorded events**), strict role/origin/consent enforcement, and transparent local-only operation.

### 23. Limitations and Future Improvements
- **Model limits:** 4B Q4_K_M had 1 false positive on Gujarati reported speech in the 20-case multilingual check (and `0–4` FPs / `2–3` FNs in 100-row synthetic holdout runs); Gujarati rewrite coverage is limited (`0` edits in frozen holdout, `1/1` in targeted `gu_insult_req`); Devanagari story generation is slower (`~129–233 s`) than English (`~21–53 s`).
- **Platform limits:** WhatsApp Web, Discord Web, and Instagram Direct adapters are synthetic-DOM verified only (unverified on live accounts); Android APK runtime awaits an `arm64-v8a` handset; macOS DMG is Apple Silicon-only and ad-hoc signed / not notarised.

---

## Fallback Demonstration Plan (Model or Network Failure)

If Ollama or `auris-qwen` fails to load during a live demonstration (for example, thermal throttling or missing local weights):

1. **Honest offline behaviour (live):** Show that AURIS displays the real `Offline` / `Not found` readiness state and disables **Create story** / shows **Try again** rather than fabricating AI answers.
2. **Pre-recorded / previously verified evidence (clearly labelled as such):**
   - Show the recorded **launch video** (`docs/evidence/motion/launch-light.webm`) and verified screenshots in `docs/evidence/13/` (`rewrite-result-1440-light.png`, `stories-reader-1440-dark.png`, `insights-1440-light.png`, `family-1440-light.png`, `bridge-popup-light.png`) and `test-results/auris2-ext/floating-replace-discord-fixture.png`.
   - Explicitly tell judges that these captures are **previously verified evidence** from the `2026-12-14` release verification run, not live inference.
