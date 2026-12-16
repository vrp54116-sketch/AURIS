# AURIS 2.0 Signature (`v2.0.0`) — Installation, Verification & Rollback Guide

> **Authorisation & Scope Notice**
> - `SOFTWARE_DEVELOPMENT`: **AUTHORISED BY PROJECT OWNER** (Stages 01–15 independent development & packaging, `docs/DECISIONS.md` D-013).
> - `COMPETITION_ELIGIBILITY`: **PENDING ORGANISER CLARIFICATION** (see `docs/COMPLIANCE.md`; no organiser approval is claimed).
> - **Architecture & Signing Limits:**
>   - `AURIS-2.0-macOS.dmg` is **Apple Silicon (`arm64` / `aarch64-apple-darwin`) only** (Intel `x86_64` Macs are unsupported). It is **ad-hoc linker-signed (`Signature=adhoc`) with no Apple Developer ID certificate and no Apple notarisation**.
>   - `AURIS-2.0-Android.apk` is **`arm64-v8a` only**, signed (`v2`/`v3`) with a local test keystore (`CN=Android Debug`), and **runtime-unverified on hardware/emulator** (`adb devices -l` = 0 attached, 0 emulator AVDs).
>   - `AURIS-Bridge.zip` / `AURIS-Bridge/` (`v2.0.0`, Extension ID `njoigpbnempdikkbjkghnpmoegpffkcp`) is for **desktop Google Chrome** via Developer mode Load unpacked.

---

## 0. Verify Release Checksums First

```sh
cd releases/AURIS-2.0-Signature
shasum -a 256 -c CHECKSUMS.sha256
```

Inspect `release-manifest.json` for build timestamp, commit SHA, toolchain versions, and artifact hashes.

---

## 1. Prerequisite: Separate Local AI Installation (macOS)

AURIS does **not** bundle, download, or redistribute Ollama or the GGUF model weights.

1. Install **Ollama** (`0.40.22` or compatible) manually from <https://ollama.com>.
2. Place the team's local weights (`Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, SHA-256 `8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc`) and `models/Modelfile` either:
   - Already registered in Ollama as `auris-qwen:latest` (`ollama create auris-qwen -f models/Modelfile` from `models/`), **or**
   - In `~/Library/Application Support/AURIS/models/` (or set `AURIS_MODEL_DIR`) so the Mac Hub can discover and register `auris-qwen` automatically on launch.
3. Optional verification:

```sh
ollama list
# Expected: auris-qwen:latest (digest d277a5c4ad0b...)
```

---

## 2. Clean Install: macOS App (`AURIS-2.0-macOS.dmg`)

### Unsigned / Ad-hoc Local Build Disclosure

`AURIS-2.0-macOS.dmg` is **not signed with an Apple Developer ID and is not notarised**. When opened on another Mac or with quarantine metadata, macOS Gatekeeper will warn that the developer cannot be verified. **Do not disable Gatekeeper globally** (never run `spctl --master-disable`).

### Install & First Launch Steps

1. Open `AURIS-2.0-macOS.dmg` (or mount with `hdiutil attach AURIS-2.0-macOS.dmg`).
2. Drag **`AURIS.app`** into **`/Applications`** (or another folder on an APFS volume).
3. Eject the disk image.
4. **First launch:**
   - Open `/Applications` in Finder, **Control-click (right-click) `AURIS.app` → Open → Open**.
   - If macOS still blocks the first open, open **System Settings → Privacy & Security**, scroll to the notice for **`AURIS`**, click **Open Anyway**, and authenticate for that app only.
5. **Automatic startup behaviour (no Terminal needed):**
   - Opening `AURIS.app` automatically starts the bundled `auris-hub` sidecar on `127.0.0.1:48731` (schema v10), detects Ollama, starts `ollama serve` on loopback `127.0.0.1:11434` if stopped, verifies/registers `auris-qwen`, and warms the model.
   - Check the menu-bar tray icon (**AURIS Hub**) or open **Settings → Diagnostics / Mac Hub** to confirm `Running`, `Ollama running`, and `Model auris-qwen` readiness.
6. **Onboarding & Chrome Extension Saving:**
   - Create or sign in to a local student or parent account (session tokens stored in macOS Keychain under service `in.auris.app`; Hub SQLite DB under `~/Library/Application Support/AURIS/Hub`).
   - On **Connections → Connect Chrome**, choose **Continue without extension** (Rewrite, Stories, and Insights work standalone) or click **Download extension ZIP** / **Extract to folder…** to export the exact bundled `AURIS-Bridge.zip` (`298,809` bytes, SHA-256 `2d5487bee4de341983c3068ffe24659c4fbe5f9c612b062b48d490c37cb6052b`).

---

## 3. Install Chrome MV3 Extension (`AURIS-Bridge.zip` / `AURIS-Bridge/`)

1. Obtain the unpacked folder containing **`manifest.json` at its root**:
   - Either use `releases/AURIS-2.0-Signature/AURIS-Bridge/` directly, **or**
   - Extract `AURIS-Bridge.zip` (or use **Extract to folder…** in `AURIS.app`) and select the folder that directly contains `manifest.json`.
2. Open desktop **Google Chrome** and navigate to **`chrome://extensions`**.
3. Turn **Developer mode** ON (top right).
4. Click **Load unpacked** and select that folder.
5. Verify the extension card:
   - Name: **AURIS Bridge**
   - Version: **`2.0.0`**
   - ID: **`njoigpbnempdikkbjkghnpmoegpffkcp`**
6. **Pair & grant site access:**
   - In `AURIS.app` (**Connections**), click **Connect extension** to generate a 20-character pairing code (expires in 2 minutes).
   - Open the **AURIS Bridge** toolbar popup in Chrome, enter the code, and click **Connect**.
   - Compare the 8-character verification string in both windows, then click **Confirm match** in `AURIS.app`.
   - Toggle **Pause all protection** off in the popup to move from `Paused` to `Connected`.
   - Grant per-site Chrome permission only by explicit click inside the popup (**Allow access** for synthetic Chat Lab, or **Sites → Allow** for consenting test sessions on supported outgoing adapters).

---

## 4. Install Android Client (`AURIS-2.0-Android.apk`)

> **Important Runtime Notice:** `AURIS-2.0-Android.apk` (`in.auris.app` v`2.0.0`, `versionCode 2000000`, `arm64-v8a`, `minSdk 24`, `targetSdk 36`, `usesCleartextTraffic=false`, `apksigner` v2/v3 verified with local test keystore `CN=Android Debug`) has **NOT** been executed on a physical Android device or emulator (0 devices attached, 0 AVDs configured). Do not treat Android runtime or same-LAN pairing as verified until tested on an `arm64-v8a` Android handset on the same trusted LAN.

### Install via ADB (`arm64-v8a`, Android 7.0+)

```sh
adb devices -l
adb install -r releases/AURIS-2.0-Signature/AURIS-2.0-Android.apk
```

### Same-LAN Pairing Steps

1. Connect both the Mac and the Android phone to the **same trusted private Wi-Fi/LAN** where mDNS resolves `auris.local` to the Mac.
2. On the Mac inside `AURIS.app`: sign in, open **Connections** (or **Settings → Diagnostics / Mac Hub**), select a private IPv4 address (`10.x.x.x` / `172.16–31.x.x` / `192.168.x.x`), and enable **Phone connection (HTTPS on port 48732)**.
3. Start phone pairing on the Mac to display the pairing payload (`AURIS-PAIR:v1 host=auris.local port=48732 pin=... challenge=...`) and SHA-256 certificate fingerprint.
4. On the Android phone: scan or enter the pairing payload, **compare the SHA-256 certificate fingerprint character-for-character with the Mac**, submit credentials over TLS-pinned HTTPS, and confirm the named account on the Mac.
5. The desktop Chrome extension (`AURIS-Bridge`) does **not** run in Android Chrome, and AURIS does **not** perform native Android messaging interception (manual/share-to-AURIS text intake only).

---

## 5. Clean Uninstall & Rollback

### macOS App & Hub Data
1. Quit **AURIS** from the menu-bar tray (**Quit AURIS (stops Hub)**).
2. If Launch-at-Login was enabled, disable it in **Settings → Diagnostics** first (or remove `~/Library/LaunchAgents/in.auris.app.hub.plist`).
3. Move `/Applications/AURIS.app` to Trash.
4. To remove local Hub database, TLS certificates, saved stories, and Keychain token completely:
   - Delete `~/Library/Application Support/AURIS/`
   - Open **Keychain Access**, search for `in.auris.app`, and delete `hub-session-v1`.

### Chrome Extension
1. Open `chrome://extensions`, click **Remove** on **AURIS Bridge**, and delete the unpacked folder.
2. In `AURIS.app` (**Connections**), disconnect any paired extension device if needed.

### Android APK
```sh
adb uninstall in.auris.app
```
