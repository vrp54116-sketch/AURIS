# Stage 07 verification · 2026-12-12

AI-assisted implementation and Playwright checks on Mac, Chrome for Testing
160.0.8195.19, disposable profile, synthetic student and isolated SQLite DB.
The production MV3 build used the real loopback auris-qwen through the Hub.
No live platform session or private chat was used.

| Check | Observed result |
| --- | --- |
| Site switched off, then on and reloaded | Card absent, then available |
| Double-click and [suggestion](stage07-rewrite.png) | One POST, one verified alternative. The native edit matched the suggestion, kept focus and Command-Z restored the original |
| Silent draft change after inference | Applying the stale suggestion left the changed draft untouched |
| Friendly example and prompt-injection fixture | Respectful and unsure respectively. The uncertainty guard is shared with manual analysis |
| [Incoming check](stage07-incoming.png) | Requires opt-in. Hidden example disabled the check. Flag showed boundary and reporting guidance. Blur and reveal both worked |
| Synthetic Hindi composition and rapid edits | Disabled during composition, accepted a check after composition, dropped stale result. A synthetic paste of a URL caused no additional POST |
| Five navigation cycles, OTP autocomplete, replacement editor | One card on return, no card for OTP, new editor usable |
| Withdraw popup access after POST began | Removed card. Typing, reloading and typing again left the test server count unchanged at seven checks. The counter records only request arrivals |
| WebGL enabled | GlassCard ready marker present. Stopping test Hub removed the card and showed unavailable |
| [WebGL disabled](stage07-fallback.png) | Tinted CSS fallback visible without ready marker. Same analysis checks passed. Revoking the device at the Hub removed the card |

Run instructions are in the [bridge guide](../../apps/auris-bridge/README.md).
The test uses synthetic DOM composition and paste events, not OS-level IME or
clipboard automation. It verifies absence of new Hub check requests and UI
teardown, not deletion of work already completed before revocation. Model
accuracy outside these examples remains subject to the Stage 05 evaluation.

## Failures encountered

- Dynamic registration lacked includeGlobs in the installed types and the
  optional origin prompt did not grant access in headless Chrome. Removed
  scripting and optional host grants. Used exact declarative inclusion and
  a separate pairing-scoped opt-in instead. Native site-setting UI untested.
- Migration test expected schema 3. Updated it for the replay counter in 4.
  The first endpoint test omitted the JSON body required by the Hub guard.
- A second click could blur the composer before authorization returned.
  Restored focus only from the empty body, then retested one request.
- Isolating the renderer in an extension frame initially gave a zero-height
  surface because the extension CSP rejected inline styles. Allowed inline
  styles while retaining local-only scripts and verified both rendering modes.
- Discord Web remains unsupported. No eligible consenting test session,
  terms review or live DOM verification. No other website is supported.
