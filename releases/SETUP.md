# AURIS v0.1.0 — Installation, Verification & Rollback Guide

> **Authorisation & Scope Notice**
> - `SOFTWARE_DEVELOPMENT`: **AUTHORISED BY PROJECT OWNER** (Stages 01–15 independent development & packaging).
> - `COMPETITION_ELIGIBILITY`: **PENDING ORGANISER CLARIFICATION** (see `docs/COMPLIANCE.md`).
> - **Architecture limits:** `AURIS-macOS-arm64.dmg` is **Apple Silicon (`arm64` / `aarch64-apple-darwin`) only** (not universal; Intel `x86_64` Macs are not supported). `AURIS-Android-arm64.apk` is **`arm64-v8a` only**, locally test/debug-signed (`CN=Android Debug`), and **runtime-unverified** (no physical Android device or emulator was attached during build verification).

---

## 0. Verify Release Checksums First

Before installing any artifact, verify every checksum in `releases/`:

```sh
cd releases
shasum -a 256 -c SHA256SUMS
```

Inspect `release-manifest.json` for exact versions, commit SHA, build timestamp, architecture/ABI, signing identity, and verification status.

---

## 1. Prerequisite: Separate Local AI Installation (macOS)

AURIS does **not** bundle, download, or redistribute Ollama or the GGUF model weights.

1. Install **Ollama** (`0.40.22` or compatible) manually from <https://ollama.com>.
2. Place the team's local weights (`Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, SHA-256 `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc`) and `models/Modelfile` either:
   - Already registered in Ollama as `auris-qwen:latest` (`ollama create auris-qwen -f models/Modelfile` from `models/`), **or**
   - In `~/Library/Application Support/AURIS/models/` (or set `AURIS_MODEL_DIR`) so the Mac Hub can discover and register `auris-qwen` automatically on first launch if Ollama is running or installed.
3. Verify locally (optional):

```sh
ollama list
# Expected: auris-qwen:latest (ID d277a5c4ad0b...)
```

---

## 2. Clean Install: macOS App (`AURIS-macOS-arm64.dmg`)

### Unsigned / Ad-hoc Local Build Disclosure

`AURIS-macOS-arm64.dmg` is **unsigned / locally ad-hoc signed** (no paid Apple Developer ID certificate and no Apple notarisation). On another Mac or after downloading with a quarantine attribute, macOS Gatekeeper will warn that the developer cannot be verified. **Do not disable Gatekeeper globally** (never run `spctl --master-disable`).

### Install & First Launch Steps

1. Open `AURIS-macOS-arm64.dmg` (or mount with `hdiutil attach AURIS-macOS-arm64.dmg`).
2. Drag **`AURIS.app`** into **`/Applications`** (or another chosen folder on APFS).
3. Eject the disk image.
4. **First launch:**
   - Open `/Applications` in Finder, **Control-click (right-click) `AURIS.app` → Open → Open**.
   - If macOS still blocks the first open, open **System Settings → Privacy & Security**, scroll to the notice for **`AURIS`**, click **Open Anyway**, and authenticate for that app only.
5. **Automatic startup behaviour (no Terminal needed):**
   - Opening `AURIS.app` automatically starts the bundled `auris-hub` sidecar on `127.0.0.1:48731`, detects Ollama, starts `ollama serve` on loopback `127.0.0.1:11434` if stopped, verifies/registers `auris-qwen`, and warms the model.
   - Check the menu-bar tray icon (**AURIS Hub**) or open **Settings → Diagnostics / Mac Hub** to confirm `Running`, `Ollama running`, and `Model auris-qwen` readiness before using **Rewrite** or **Stories**.
6. **Onboarding & Chrome ZIP save:**
   - Sign in or create a local student/guardian account (credentials stored in macOS Keychain under service `in.auris.app`, Hub data under `~/Library/Application Support/AURIS/Hub`).
   - On **Connections → Browser extension**, you can either choose **Continue without extension** (standalone Rewrite, Stories, and Insights work immediately) or click **Download AURIS-Bridge.zip** / **Extract** to save the verified extension archive embedded inside `AURIS.app`.

---

## 3. Install Chrome MV3 Extension (Unpacked Developer Mode)

AURIS uses Chrome's supported unpacked installation path (no `.crx` file or Chrome Web Store listing is required).

1. Obtain the unpacked extension folder containing **`manifest.json` at its root**:
   - Either use `releases/AURIS-Bridge/` directly, **or**
   - Extract `AURIS-Bridge.zip` (or use **Save / Extract** from `AURIS.app`) into a permanent local folder and confirm `manifest.json` sits directly inside that folder.
2. Open desktop **Google Chrome** and navigate to **`chrome://extensions`**.
3. Toggle **Developer mode** ON (top right).
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Confirm the loaded card shows:
   - Name: **AURIS Bridge**
   - Version: **`0.1.0`**
   - ID: **`njoigpbnempdikkbjkghnpmoegpffkcp`**
6. **Pair & grant site access:**
   - In `AURIS.app` (**Connections → Chrome protection**), click **Connect extension** to generate a 20-character pairing code (valid 2 minutes).
   - Open the **AURIS Bridge** toolbar popup in Chrome, enter the code, and click **Connect**.
   - Compare the 8-character verification string in both windows, then click **Confirm match** in `AURIS.app`.
   - Click **Resume** in the popup to move from `Paused` to `Active`, and click **Allow access** only when using the first-party Chat Lab (`http://127.0.0.1:5174/chat-lab/`). Discord Web and all other websites remain unsupported.

---

## 4. Install Android Client (`AURIS-Android-arm64.apk`)

> **Important Runtime Notice:** This APK was compiled and signature-verified (`arm64-v8a`, `in.auris.app` v`0.1.0` / `versionCode 1000`, `usesCleartextTraffic=false`, R8-minified with JNI rules) and signed with a locally held test keystore (`CN=Android Debug`, SHA-256 `58:79:BF:05:7F:AF:3A:F4:92:7F:2C:CF:24:69:54:09:C0:D1:6E:7C:86:C8:95:45:CD:D3:5D:D9:92:11:04:AF`). **Runtime installation on a physical Android phone or emulator has not yet been executed** because no device or emulator was attached. Do not treat the Android client as runtime-verified until tested on an actual `arm64-v8a` phone on the same trusted LAN.

### Install via ADB (with USB Debugging enabled on an `arm64-v8a` Android 7.0+ phone)

```sh
adb devices -l
adb install -r releases/AURIS-Android-arm64.apk
```

### Same-LAN Pairing Steps (Manual)

1. Connect both the Mac and the Android phone to the **same trusted private Wi-Fi/LAN** (ensure mDNS resolves `auris.local` to the Mac, or verify on your local network).
2. On the Mac inside `AURIS.app`: sign in, open **Settings → Diagnostics / Mac Hub** (or **Connections → Phone**), choose a private IPv4 address (`10.x.x.x` / `172.16–31.x.x` / `192.168.x.x`), and enable **Phone connection (HTTPS on port 48732)**.
3. Start pairing on the Mac to display the QR/pairing payload (`AURIS-PAIR:v1 host=auris.local port=48732 pin=... challenge=...`) and SHA-256 certificate fingerprint.
4. On the Android phone: scan/enter the pairing payload, **compare the SHA-256 pin fingerprint character-for-character with the Mac**, submit your account credentials over pinned HTTPS, and confirm the named account on the Mac.
5. Verify offline/stale behaviour by toggling Wi-Fi off: the phone must display offline/stale status rather than falling back to cleartext or cached fake answers.

---

## 5. Clean Uninstall & Rollback

### macOS App & Hub Data
1. Quit **AURIS** from the menu-bar tray (**Quit AURIS (stops Hub)**) to stop `auris-hub` cleanly.
2. If Launch-at-Login was enabled, disable it in **Settings → Diagnostics** first (or remove `~/Library/LaunchAgents/in.auris.app.hub.plist` and run `launchctl unload` if present).
3. Move `/Applications/AURIS.app` to Trash.
4. To remove local Hub database, TLS certificates, and Keychain session token completely:
   - Delete `~/Library/Application Support/AURIS/`
   - Open **Keychain Access**, search for `in.auris.app`, and delete the `hub-session-v1` entry.
5. To roll back to a previous DMG release: install the previous `AURIS.app` and verify `SHA256SUMS`; note schema migration `009.sql` invalidates legacy Stage 11 phone pairings (re-pair phones after upgrade/rollback).

### Chrome Extension
1. Open `chrome://extensions`, click **Remove** on **AURIS Bridge**, and delete the extracted folder.
2. In `AURIS.app` (**Connections**), revoke any paired browser installation if needed.

### Android APK
```sh
adb uninstall in.auris.app
```
(Or uninstall **AURIS** from Android Settings → Apps; Keystore keys and encrypted `SharedPreferences` are removed on uninstall.)
