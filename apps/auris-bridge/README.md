# AURIS Bridge for desktop Chrome

[Current capability matrix and test evidence](../../docs/BROWSER_PROTECTION.md). Chat Lab is a synthetic demo. WhatsApp Web, Discord Web and Instagram Direct have opt-in outgoing trials only. Use a disposable Chrome profile and consenting test accounts. No real website is verified. No native chat access.

## Install and pair locally

1. Open AURIS 2.0 on the Mac and sign in as a student. The packaged
   Hub starts automatically. For web development only, quit the packaged
   app and use `pnpm hub:start` with `pnpm dev`. The packaged Hub rejects
   development origins.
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
5. Refresh the popup. Pairing starts paused. Turn off **Pause all protection** to resume. For a messaging trial, open **Sites**, review recording and choose **Allow** beside one site. Chrome prompts for that origin. Choose **Revoke** to stop and remove permission. The updated source Hub is required. Older packaged Hubs lack the signed web capability. Enable Chat Lab on this Chrome device in the app and refresh the popup. **Pause** keeps sending pause status.
   App status updates every five seconds while viewing the panel.
6. Start `pnpm --filter @auris/chat-lab dev` in another terminal. Choose
   **Allow access** in the popup and open or reload
   http://127.0.0.1:5174/chat-lab/ . Use fictional examples only.
   **Check draft** focuses the composer and checks it once. **Use suggestion**
   edits in place. Undo with Command-Z on Mac. **Post locally** updates a
   disposable preview. There is no delivery, report submission or sent event.
   **Allow incoming checks** enables a separate button for the currently
   visible example. Blur is manual and reversible. Uncheck to clear it.
   **Remove access** tears down the card and stops checks across open tabs.
   Pause keeps the grant. **Revoke Chrome host access** removes Chrome's
   optional loopback permission. Chrome grants all ports on 127.0.0.1.
   The extension accepts only the exact Lab URL for checks. Resume and reload to
   reattach after a pause or interruption.
7. **Disconnect** in the app revokes that installation immediately. The
   worker forgets its credential on the next rejected heartbeat. Remove
   the extension in Chrome if no longer needed. Revoke lost installations
   in the app even if the browser profile was already deleted.

## Boundaries and protocol

- The extension has storage for per-install pairing state, a monotonic
  counter and pause setting, plus alarms for one-minute heartbeats. Only
  trusted extension contexts can read storage. No sync, message history,
  external messaging or remote executable code.
  The popup uses the existing glass tabs and pause switch. The messaging overlay uses isolated CSS glass to avoid page-wide renderer listeners and WebGL loops.
- The activeTab lookup stays local. A site requires an explicit per-pair opt-in, its Chrome grant and a signed unpaused Hub heartbeat. Dynamic registration covers new navigations. Already open tabs receive a targeted injection. The worker checks the frame and sender origin and signs the site into check and choice proofs. Unregistering alone does not remove running scripts, so port disconnection also tears down the editor and cancels inference. A shared timer checks revocation every three seconds while ports are open.
- The Lab keeps its own grant, exact URL and device setting.
- The isolated shadow root uses an inert extension frame for the original
  tinted GlassCard. The frame receives no text. Its renderer and global
  listeners disappear on unmount. Inline CSS is allowed for the glass
  stylesheet. Scripts are restricted to bundled files.
- Only the bundled popup URL and matching sender ID may issue exact worker
  commands. The CSP restricts connections to http://127.0.0.1:48731.
  Pairing needs no host permission. The Hub checks Host and separates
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
  access arbitrary model endpoints or act as a parent.
- POST beat authenticates timestamp, increasing sequence, version, pause
  and a legacy Discord bit fixed to false. The worker reserves the counter before sending and
  verifies a signed acknowledgement bound to that proof and state.
  The server rejects duplicates, clock skew over 15 seconds, unknown fields
  and revoked devices. Hub limits include 8 KiB bodies, 240 requests/minute
  and 15 shared code operations/minute. SQLite retains only latest presence
  and replay counters per device. Revocation deletes the row. User deletion cascades.
- Startup, permission changes, popup actions and alarms reconnect. An
  unreachable Hub or heartbeat older than 150 seconds means unknown.
  Suspension or an absent browser tells us nothing about intent.
- Trust the local OS, Chrome profile, app and Hub installation. Loopback
  HTTP provides no confidentiality against a compromised host. A stolen
  profile or copied credential can impersonate presence and request checks until revoked.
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


## Reproduce the Chat Lab gate

Use free ports 4173, 5174 and 48731 with the local auris-qwen registration.
Use `pnpm test:permissions` for the visible grant and revocation test.
Approve loopback in the disposable window to exercise the positive path.
Run `pnpm test:lab` on Mac with a visible browser and approve the same prompt. Repeat with `AURIS_NO_GL=1 pnpm test:lab` for
the CSS fallback and Hub device revocation. The normal run stops the test
Hub to check offline behaviour. Both use a disposable student, real
production analysis and a test-only request counter. Screenshots under
`docs/evidence/stage07-*.png` contain synthetic fixtures only. IME and
paste events are simulated. No personal browser profile is opened.

Migration 004 adds only a replay counter. POST /v1/bridge/check authenticates
the direction, text and sequence with the device key and consumes a sequence
once. A signed response binds the result to that request. The Hub releases
SQLite before awaiting the same Analyzer.run used by /v1/analyze and checks
for disconnection, pause and revocation during inference and before returning.
Only consented categorical events may be recorded. No message or draft proof is stored. This relies on the trusted local
host and Chrome profile. The eligibility filter rejects common links, codes and
credential patterns but cannot identify all sensitive content in free text.
