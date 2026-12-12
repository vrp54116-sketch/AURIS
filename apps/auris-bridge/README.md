# AURIS Bridge for desktop Chrome

This MV3 build pairs with the Mac Hub and reports presence. It reads no page
or message data. A connection does not mean chat protection. There is no
Android Chrome, other browser or native chat support.

## Install and pair locally

1. Follow [Hub setup](../../backend/README.md). Run `pnpm hub:start` and
   `pnpm dev` from the workspace root. Open http://127.0.0.1:5173 and sign
   in as a student. The popup's Open local app link uses this development
   address. It cannot launch a stopped server or a packaged Mac app.
2. Choose **Connections → Chrome protection → Add browser extension**.
   Extract AURIS-Bridge.zip to a permanent folder. For development,
   `pnpm bridge:zip` produces both `apps/auris-app/public/AURIS-Bridge.zip`
   and the ready-to-load `apps/auris-bridge/.output/chrome-mv3` directory.
3. In desktop Chrome open `chrome://extensions`, enable Developer mode
   yourself, choose **Load unpacked** and select the folder directly
   containing manifest.json. Verify ID `njoigpbnempdikkbjkghnpmoegpffkcp`.
   Pin AURIS Bridge if desired. On rebuild use Reload on the extension card.
4. In the app choose **Connect extension**. Enter the 20-character code
   in the popup and press **Connect** within two minutes. Reopen the popup
   if Chrome closes it. Compare the eight characters in both windows.
   Only choose **Confirm match** in the signed-in app if they agree.
   Cancel unexpected requests. Replacing a code cancels the pending request.
5. Refresh the popup. Pairing starts paused. Choose **Resume** to enable
   presence with active status. **Pause** keeps sending pause status.
   App status updates every five seconds while viewing the panel.
6. Optional permission check with an eligible, consenting tester only.
   Choose **Allow access** for discord.com and respond to Chrome's prompt.
   Deny first and verify access remains absent. If desired, grant, verify
   **Remove access**, then remove it and check the last report in AURIS.
   No need to open Discord. A site grant is separate from pairing and
   persists across pause or disconnect until removed in Chrome.
7. **Disconnect** in the app revokes that installation immediately. The
   worker forgets its credential on the next rejected heartbeat. Remove
   the extension in Chrome if no longer needed. Revoke lost installations
   in the app even if the browser profile was already deleted.

## Boundaries and protocol

- The extension has storage for per-install pairing state, a monotonic
  counter and pause setting, plus alarms for one-minute heartbeats. Only
  trusted extension contexts can read storage. No sync, message history,
  content scripts, scripting, external messaging or remote executable code.
  Popup controls use native HTML and the shared palette in CSS to keep the
  transient MV3 document small and independent of React and WebGL.
- Only optional host `https://discord.com/*` is declared for the explicit
  permission flow. The popup requests or removes it on a click. Both
  contexts query Chrome's actual grants and listen for changes. No analysis
  path exists in this stage. Any future adapter must cancel immediately on
  permission loss, pause or consent withdrawal and recheck before processing.
- Only the bundled popup URL and matching sender ID may issue exact worker
  commands. The CSP restricts connections to http://127.0.0.1:48731.
  No loopback host permission is needed. The Hub checks Host and separates
  the exact extension Origin from the app origins. Other web origins are
  refused. The manifest key is public and fixes the ID. Neither the ID
  nor CORS authenticates a device. Local programs can forge HTTP headers.
- Under /v1/bridge the student session owns GET of the device list and
  POST code, confirm and revoke. Code generation uses a random device ID
  and the Hub installation key. Only the signed-in app gets the short-lived
  code. POST claim consumes its SHA-256 locator atomically with proof of
  possession over a random worker nonce. The returned Hub challenge (device
  ID) and nonce bind a per-install HMAC-SHA256 key to the code. Both sides
  derive the comparison value. The first signed beat proves the response
  to the challenge. Pending beats never count as connected. Only that
  student can confirm. Device keys cannot create sessions, read profiles,
  access the model or act as a parent.
- POST beat authenticates timestamp, increasing sequence, version, pause
  and actual grant. The worker reserves the counter before sending and
  verifies a signed acknowledgement bound to that proof and state.
  The server rejects duplicates, clock skew over 15 seconds, unknown fields
  and revoked devices. Hub limits include 8 KiB bodies, 240 requests/minute
  and 15 shared code operations/minute. SQLite retains only latest presence
  per device. Revocation deletes the row. User deletion cascades.
- Startup, permission changes, popup actions and alarms reconnect. An
  unreachable Hub or heartbeat older than 150 seconds means unknown.
  Suspension or an absent browser tells us nothing about intent.
- Trust the local OS, Chrome profile, app and Hub installation. Loopback
  HTTP provides no confidentiality against a compromised host. A stolen
  profile or copied credential can impersonate presence until revoked.
  A hostile process could disrupt service. Never pair an untrusted build.
  The worker never communicates with Ollama.

## Reproduce the gate

With ports 4173 and 48731 free, run `pnpm test:bridge` using the local
Playwright Chrome for Testing installation. It builds the app and ZIP,
loads the unpacked build into a disposable profile and uses a temporary
Hub with model startup disabled. It never installs into your everyday
profile. Run `pnpm test:backend` and `pnpm test` for denial, replay,
sender, grant change and mock alarm tests. The native grant dialog and
toolbar presentation require the manual check above.
