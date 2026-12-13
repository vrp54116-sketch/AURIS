# AURIS Mac Hub · Stages 04–09

## 2.0 packaged operation

Open the Mac app to start its bundled Hub. The development commands below are for source runs only. Frozen builds reject Vite browser origins. GET /v1/runtime reports service, database, schema and model state. See [recovery](../docs/RECOVERY_2.md).

From the workspace root use Python 3.10+ with SQLite and OpenSSL scrypt.
For first setup run `python3 -m venv backend/.venv` and
`backend/.venv/bin/python -m pip install -r backend/requirements.txt`.

- Start in the foreground with `pnpm hub:start`. Check
  [health](http://127.0.0.1:48731/v1/health). A normal start is quiet.
- In another terminal run `pnpm dev` and open [AURIS](http://127.0.0.1:5173).
  Use separate tabs or browser contexts to test two accounts. Choose an
  account type before signing in. Sign out under Account before switching.
- Stop with Ctrl-C or `pnpm hub:stop` in a separate terminal. The stop script
  uses a Unix socket inside the owner's private directory. Wait for exit
  before backing up or testing. Never run the app with a public host, proxy,
  reload logger, tunnel or alternate access logging configuration.

## Local API

`http://127.0.0.1:48731/v1` uses JSON, UTC timestamps and an exact Host.
Only the Vite origins http://127.0.0.1:5173 and http://127.0.0.1:4173 and
the packaged Mac origin tauri://localhost are accepted from browsers.
No wildcard, cookies, forwarded headers, query parameters or ambient
authentication. Non-browser clients without Origin have a separate session
audience. Mutations use explicit bearer authorization except login and
registration. Cross-origin forms cannot supply a bearer and JSON POST/PUT
requires preflight. Requests are capped at 8192 bytes including streams.
One process allows 240 requests, 20 credential operations and 15 claims
per rolling minute. These budgets reset on restart. Invalid code attempts
also persist per student, with a ten-minute cooldown after five failures.

Pydantic contracts live in `app/contracts.py`. Generate the schema locally
with `cd backend && .venv/bin/python -c 'from app.main import app; import json; print(json.dumps(app.openapi()))'`.
Public docs and access logs are off. Validation errors omit offending values.
Only the static health response is also available at /health.

| Route | Access and behavior |
| --- | --- |
| GET /health | Public service identifier, version and status only |
| POST /register, /login | Username, password and role. Registration needs explicit consent and student grade 6–8. Returns a profile, token and expiry. No email or age verification. |
| GET /me, POST /logout, DELETE /me | Current session only. Deletion requires password and cascades all account data, sessions, codes and links. Other accounts survive. |
| PUT /grade, /consent | Student only. Recording defaults off. Disabling clears all sharing permissions. |
| POST /invite, /claim | Parent creates a replacement one-time code valid ten minutes. Student redeems it for a pending link valid another ten minutes. |
| GET /family, POST /family/{id}/confirm, DELETE /family/{id} | Members only. Each confirms the other's username independently. Either can cancel or revoke. The ID identifies a link, never a requested user. |
| PUT /family/{id}/sharing | Linked student opts in per parent, with optional breakdown flags (`outcomes`, `platform`, `direction`, `safety`). Only new activity after enabling is eligible (`share_after`). Student-only. |
| POST /events, GET /events | Recording consent required for student writes (403 when off). Optional UUIDv4 Idempotency-Key header identifies retries; same key + different payload → 409. Reads return that student's latest 100 records. Events carry `category`/`outcome` (legacy `result` canonicalised); text/recipient/url fields rejected (422). |
| GET /insights | Student only. `?start&end&granularity=day\|week&timezone` (defaults: current Monday week, UTC). Unsuppressed own totals + protection status. |
| GET /family/{id}/summary | Linked parent only, while sharing and recording remain enabled. Same query shape; `share_after`-scoped, bucket + cell suppression below 5, only student-chosen breakdowns; guardian safety = insult/exclusion/harassment/threat only. No text, recipients, URLs, screenshots or help details beyond student-sent requests. Query params elsewhere are rejected; duplicate params → 400. Bare URL defaults to current Monday week. |
| POST/GET /family/help, POST /family/help/withdraw | Student-initiated short help note to one linked guardian (≤280 chars). Guardian reads own-link open requests; only the student withdraws. Distress never auto-posts. |
| DELETE /events/bulk | Student purges own events + help requests; returns `{deleted, retention_days}`. |

Bridge: `POST /v1/bridge/event` (signed, text-free choice events from the
extension; recorded only when the paired student's recording is on),
`POST /v1/bridge/check` and `POST /v1/analyze` also record consented
aggregate events server-side. `GET /v1/bridge/history` shared-fields text
reflects the Stage 09 aggregate/bottom-line policy.

The Hub assigns random event IDs, sequence and time. Events cannot be
updated. Account deletion removes them. Retention: events and help
requests older than 30 days are deleted on transaction; aggregates are
computed only from retained events, so older periods show no data.
Client events are self-reported; `confirmed_sent` is the student's own
confirmed choice, never proof of delivery.
## Local message checks

Hub launch asynchronously probes 127.0.0.1:11434, starts an installed
Ollama service if needed and checks the pinned auris-qwen manifest. On
missing registration only, discovery checks AURIS_MODEL_DIR, models beside
the executable and repository root, bundle Resources/models, then
~/Library/Application Support/AURIS/models. Use the exact team GGUF
and relative Modelfile. A mismatched installation stops setup. There
is no automatic download. Keep existing Ollama on loopback with debug
logging disabled. The Hub cannot control independently started daemon logs.

Sign in as a student and open Rewrite. GET /v1/model and POST /v1/model/retry
(empty JSON object) are separate from basic service health. Startup has a
120 s deadline and five bounded connection retries. Each check requires
POST /v1/analyze with text (1–320 characters), direction (incoming or
outgoing), and consent true. One chat generation per check, 15 s deadline,
no automatic replay. An edit cancels the request. Another student gets
429 while busy. Checked **text/suggestion is never written to SQLite**; when recording is on, only the allowlisted aggregate event (platform, direction, category, outcome) is recorded. Activity recording and family sharing do not grant permission to check messages.

See [measurements, limitations and test commands](../docs/MODEL_EVALUATION.md).

## Storage, migrations and recovery

The owner-only directory is `~/Library/Application Support/AURIS/Hub`.
The SQLite database and 32-byte random installation key are mode 0600.
Salted scrypt uses N=131072, r=8, p=1 following the
[OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt).
Store only purpose-separated HMAC digests for session and invitation lookup.
Eight-hour tokens are bound to the initiating origin and checked against
the database on every operation. Requests use BEGIN IMMEDIATE with rollback
on failure, foreign keys and secure deletion. Keep inference outside these
short transactions. The database itself is unencrypted. Protect the Mac
user account and disk. Same-user malware or a process impersonating a
stopped Hub on its port is outside this loopback trust boundary.

1. Stop the Hub. Before upgrades, copy hub.sqlite3 and install.key together
   to an access-controlled encrypted location outside the repo. Exclude
   the lock and socket. Never commit, email or attach backups.
2. Add consecutive numbered SQL files under app/migrations. Never change
   shipped migrations. Startup applies each and advances PRAGMA user_version
   atomically. Missing keys and newer schema versions fail closed.
3. To recover, stop the Hub, preserve the current pair separately, then
   restore a matching pair with the same owner and permissions. Before
   restarting, open the restored DB in sqlite3, run PRAGMA integrity_check
   and PRAGMA foreign_key_check (expect ok and no rows). Clear sessions,
   invites and links in one transaction so old grants cannot return.
   Reconcile any deletions and withdrawn consents since the backup before
   use. Start a compatible build, verify health, sign in and re-pair.
   Delete obsolete backup copies under the owner's retention policy.

## Verification

`pnpm test:backend` uses temporary stores. With the Hub stopped run
`cd backend && .venv/bin/python -m tests.restart` for three live launches
under a temporary HOME. From root run `pnpm build` and
`pnpm exec playwright test` separately. Playwright refuses an occupied Hub
port and uses a disposable database. No test fixture is loaded at startup.
