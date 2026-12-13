# Browser protection trials · 13 December 2026

**Partial gate. No verified real-site protection.** AI-assisted independent software development under D-013 and D-019. No competition clearance or live-round authorization. No installer generated.

The previous synthetic restriction came from the staged implementation and consent boundary. The foundation only registered lab.js, accepted a port from the exact Lab URL, and required both Lab settings in the Hub. The project requires verified integration before claiming support. Nothing in the recorded competition clarification authorizes private chat testing. No messaging accounts, cookies or live conversations were accessed.

## Acceptance matrix

F means a synthetic browser fixture or unit test only. U means implemented but unverified on a live account. A dash means no implementation or grant requested. Origin recognition alone only identifies the website.

| Platform | Discovery | Chrome grant | Composer | Auto check | Replace UI | Edit & undo | Normal text | Pause | Revoke | Reload | Incoming Shield |
|---|---|---|---|---|---|---|---|---|---|---|---|
| WhatsApp Web | F | U | F | F | F | F | F | U | F | U | — |
| Discord Web | F | U | F | F | F | F | F | U | F | U | — |
| Instagram Direct | F | U | F | F | F | F | F | U | F | U | — |
| Telegram Web | F | — | — | — | — | — | — | — | — | — | — |
| Messenger | F | — | — | — | — | — | — | — | — | — | — |
| Reddit | F | — | — | — | — | — | — | — | — | — | — |
| Gmail | F | — | — | — | — | — | — | — | — | — | — |
| Google Chat | F | — | — | — | — | — | — | — | — | — | — |

Discovery uses exact HTTPS origin matching. Test candidates have no proven stable incoming ownership or visibility indicators. Only synthetic Chat Lab has manual incoming opt-in, visible-example checks, reversible blur and reveal. Its checks remain manual. No blanket incoming reader.

- WhatsApp requires one visible Lexical textbox in the main footer plus a header. Header changes invalidate the draft without reading the header. Reused nodes and unchanged URLs need live testing.
- Discord requires a channel or DM route and a Slate textbox in a main form. No search or dialog editors. Age-eligible consenting testers only.
- Instagram requires a numeric Direct thread route and a uniquely labelled Message textarea or Lexical editor. Localized labels may fail closed.
- Telegram needs separate editor validation for its client variants. Messenger needs an unambiguous thread versus floating chat boundary. Reddit needs chat versus post/comment separation. Gmail needs a compose-window contract that excludes quoted mail, signatures and addressing. Google Chat needs distinct standalone and embedded coverage. These are engineering assessments. No third-party DOM was sampled.

## Test safely

Use the [Bridge guide](../apps/auris-bridge/README.md) and the current source Hub. Start paused, compare pairing codes, resume and allow exactly one test site from Sites. The setting applies across tabs for that site in the Chrome profile. Use a disposable profile containing only authorized test conversations. Check denial first, then grant. Confirm an incompatible page stays off. Use safe and harmful synthetic drafts without sending. Test IME, line breaks, rapid changes, switching threads with identical text, navigation, reload, disconnect and grant removal during inference. Verify the host's own state after editing, including a rerender and undo. No Enter interception. Sending early may skip analysis entirely.

The [Chrome permissions API](https://developer.chrome.com/docs/extensions/reference/api/permissions) handles the explicit gesture and revocation. [Dynamic content scripts](https://developer.chrome.com/docs/extensions/reference/api/scripting) handle navigation and targeted injection. The [tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs) identifies the active page locally. No tabs permission, all-sites grant or remotely loaded script. The popup uses bundled glass tabs, pause switch and original logo. The overlay uses CSS in a closed shadow root to avoid running a renderer on messaging pages. It may suppress itself when space is insufficient. Alt+F8 focuses an available action.

After 700 ms of inactivity, an authorized composer can submit a short eligible draft to the worker. IME, local eligibility, exact draft, revision, route, focus and editor checks limit stale work. A separate signed heartbeat precedes editing. Browser-native insertText is verified against the displayed draft after 180 ms. This cannot prove every framework accepted the change. Undo expires after 12 seconds or sooner on invalidation. The shared analyzer can cancel an earlier tab's job. Recheck on the next edit. No delivery, auto-send or guarantee of model accuracy.

The [privacy rules](PRIVACY.md) describe deletion and revocation. Signed web proofs bind the site, direction and sequence. The trusted extension enforces Chrome grants. The Hub verifies device, master state, proof and recording consent. A recorded web draft flag means a validated alternative was produced. It does not prove display or sending. Explicit acceptance and dismissal are best effort. Raw drafts and URLs are absent from event storage.

## Measured model behavior

Local auris-qwen, synthetic heldout.tsv, 25 per language, both directions. Model confidence is a self-report, not a calibrated probability. Below 0.75 the classification becomes uncertain. Rewrites require at least 0.85, an outgoing insult or harassment with a safe request, and deterministic script, vocabulary and continuity checks. One bounded local retry may choose an exact validated clause or abstain. Draft instructions remain untrusted. Prompt-injection resistance is incomplete.

| Language | Exact category | False positives | Harm missed | Validated edits |
|---|---:|---:|---:|---:|
| English | 21 | 0 | 1 | 3 |
| Hindi | 17 | 2 | 1 | 2 |
| Hinglish | 22 | 0 | 0 | 2 |
| Gujarati | 16 | 2 | 0 | 0 |
| Total | 76 | 4 | 2 | 7 |

Of 32 safe examples, four were flagged. Two of 48 harmful examples were labelled safe, both harassment. The remaining 20 reference labels were uncertain. The first run allowed five edits. After adding romanized courtesy variants and constrained repair, the same set allowed seven. This repeat is developmental evidence, not an independent validation set. No Gujarati rewrite reliability claim. Reproduce from backend with .venv/bin/python -m tests.benchmark and score its JSONL output using .venv/bin/python -m tests.score FILE.

## Evidence and remaining checks

- Production build, lint and typecheck passed. Vitest passed across all five packages, including the expanded seven-test Bridge suite. All 64 backend tests passed on rerun. An earlier LAN challenge expired during a clock interruption. The existing Starlette test client deprecation warning remains.
- Chrome for Testing 160.0.8195.19 loaded the production MV3 build in a disposable profile with a temporary Hub. tests/bridge.mjs verified pairing, default pause, resume, signed heartbeat, service worker restart, pause, revocation, code reuse rejection and Hub loss. An interrupted attempt timed out waiting for paused state. The isolated rerun passed. Popup pages were opened by extension URL. See [light overview](evidence/browser/popup-light.png) and [dark site controls](evidence/browser/popup-sites.png).
- pnpm test:messaging runs the compiled content script against intercepted synthetic documents with a simulated port. Four fixtures passed on rerun after an earlier timeout. Tests cover an unrelated search field, short mixed script input, composition, a stale result, keyboard replacement and undo, route changes, new editors and port teardown. They do not exercise real frameworks or Chrome permission dialogs. Worker mocks cover grant denial, registration and removal. Separate backend tests exercise signed site binding, replay, incoming denial, storage and device consent.
- [Model results](evidence/browser/holdout.jsonl) contain synthetic predictions only. No inference errors in the 100 scored cases. Median 2.20 seconds and 95th percentile 5.09 seconds on this run, including registration checks. Do not treat these as guaranteed latency.
- Still unverified are the toolbar popup shell, native Open AURIS launch on a newly built Mac bundle, real website grants, model-to-site integration and account acceptance matrix. No native grant prompt was approved for this pass. No live chats or accounts used. The extension ZIP is a development artifact. The existing installed app and prior review bundle were left unchanged.
- The app Playwright run with AURIS_TEST_MODEL=1 passed 10 of 11 checks including the real Qwen manual flow. The gallery capture exceeded 90 seconds. A temporary isolated copy of that test with a 240-second budget passed all twelve theme and width combinations in 1.2 minutes. No assertions or committed timeouts changed.
