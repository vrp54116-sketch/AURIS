// Stage 11 E2E (backend + sidecar half): real frozen PyInstaller sidecar
// with the opted-in LAN TLS listener on a private address, real TLS
// socket pairing (pin fingerprint = certificate identity), role
// separation, revocation, and allowlist denials. Synthetic accounts
// only; ephemeral data dir. The Android APK itself is verified
// separately (docs/evidence/stage11.md) — this harness never claims to
// run the phone UI.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import https from 'node:https';
import tls from 'node:tls';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const SIDECAR = path.join(ROOT, 'apps/auris-app/src-tauri/binaries/auris-hub-aarch64-apple-darwin');
if (!existsSync(SIDECAR)) {
  console.error('FAIL sidecar missing:', SIDECAR, '— run: pnpm sidecar');
  process.exit(1);
}

import osModule from 'node:os';

const LAN_ADDR = (() => {
  const os = osModule;
  for (const ifs of Object.values(os.networkInterfaces())) {
    for (const a of ifs || []) {
      if (a.family === 'IPv4' && !a.internal &&
          (a.address.startsWith('192.168.') || a.address.startsWith('10.') ||
           /^172\.(1[6-9]|2\d|3[01])\./.test(a.address))) return a.address;
    }
  }
  throw new Error('No private LAN address on this Mac to bind for the test');
})();

const home = mkdtempSync(path.join(tmpdir(), 'auris-stage11-'));
const child = spawn(SIDECAR, [], {
  cwd: home,
  env: {
    ...process.env,
    HOME: home,
    AURIS_LAN_ADDR: LAN_ADDR,
    AURIS_MODEL_DIR: path.join(ROOT, 'models'),
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let childOut = '';
child.stdout.on('data', (d) => { childOut += d; });
child.stderr.on('data', (d) => { childOut += d; });

async function waitFor(fn, label, timeoutMs = 45000) {
  const t0 = Date.now();
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    if (Date.now() - t0 > timeoutMs) throw new Error('Timed out waiting for ' + label + '\n' + childOut.slice(-2000));
    await new Promise((r) => setTimeout(r, 400));
  }
}

const LOOP = 'http://127.0.0.1:48731';
const LAN_HOST = 'auris.local';
const LAN_PORT = 48732;

async function loopApi(token, p, body, method) {
  const res = await fetch(LOOP + '/v1/' + p, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://127.0.0.1:5173',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null, text };
}

// Real TLS pinning check: connect, verify cert fingerprint ourselves,
// then speak HTTPS with a pinned agent equivalent (rejectUnauthorized
// against the cert's CA would fail for self-signed; pinning by
// fingerprint is the design — verify BEFORE sending credentials).
let testCA;
function certFingerprint() {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host: LAN_ADDR, port: LAN_PORT, servername: LAN_HOST, rejectUnauthorized: false },
      () => {
        const cert = sock.getPeerCertificate(true);
        sock.end();
        if (!cert || !cert.raw) return reject(new Error('No certificate presented'));
        const fp = crypto.createHash('sha256').update(cert.raw).digest('hex').toUpperCase()
          .match(/.{2}/g).join(':');
        testCA = new crypto.X509Certificate(cert.raw).toString();
        resolve(fp);
      });
    sock.on('error', reject);
  });
}

let pinnedFp = null;
function lanReq(p, { method = 'GET', body, token, pairing, pin } = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : '';
    const req = https.request({
      host: LAN_ADDR,
      port: LAN_PORT,
      path: '/v1/' + p,
      method,
      servername: LAN_HOST,
      agent: false,
      ca: testCA,
      rejectUnauthorized: true,
      checkServerIdentity(host, cert) {
        const error = tls.checkServerIdentity(host, cert);
        if (error) return error;
        if (cert.fingerprint256 !== (pin || pinnedFp)) return new Error('PIN MISMATCH');
      },
      headers: {
        Host: LAN_HOST + ':' + LAN_PORT,
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(pairing ? { 'X-Auris-Pairing': pairing } : {}),
      },
    }, (res) => {
      let buf = '';
      res.on('data', (d) => { buf += d; });
      res.on('end', () => {
        resolve({ status: res.statusCode, json: buf ? JSON.parse(buf) : null, text: buf });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail: detail || '' });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''));
  if (!ok) throw new Error(name + ' failed: ' + detail);
}

try {
  const health = await waitFor(async () => {
    const r = await fetch(LOOP + '/health');
    return r.ok ? await r.json() : null;
  }, 'loopback /health');
  check('sidecar loopback health', health.status === 'ok', JSON.stringify(health));

  const password = crypto.randomBytes(18).toString('hex');
const student = await loopApi(null, 'register', {
  username: 's11_student', role: 'student', password, grade: '7', consent: true,
});
assert.equal(student.status, 201, 'student register ' + student.text);
const sTok = student.json.token;
const parent = await loopApi(null, 'register', {
  username: 's11_parent', role: 'parent', password, consent: true,
});
assert.equal(parent.status, 201, 'parent register ' + parent.text);
const pTok = parent.json.token;
check('synthetic student+parent registered on loopback', true);

const ls = await loopApi(sTok, 'lan/status');
check('lan/status via loopback auth', ls.status === 200 && ls.json.enabled === true,
  JSON.stringify(ls.json));

pinnedFp = ls.json.fingerprint;
check('per-install fingerprint present', /^[0-9A-F:]{95}$/.test(pinnedFp || ''), pinnedFp);

const presented = await certFingerprint();
check('TLS cert fingerprint matches hub-reported pin', presented === pinnedFp, presented);

const start = await loopApi(sTok, 'lan/pair/start', {});
assert.equal(start.status, 200, start.text);
const { challenge } = start.json;
check('pairing challenge issued (5 min, single use)', typeof challenge === 'string' && challenge.length >= 32);

const claim = await lanReq('lan/pair/claim', {
  method: 'POST', pairing: challenge, pin: pinnedFp,
  body: { username: 's11_student', password, role: 'student' },
});
check('phone claim over pinned TLS', claim.status === 200, claim.text);

const pending = await loopApi(sTok, 'lan/pair/pending');
check('Mac sees named pending account', pending.json.pending?.username === 's11_student'
  && pending.json.pending?.confirmed === false, JSON.stringify(pending.json));

const confirm = await loopApi(sTok, 'lan/pair/confirm', {});
check('Mac confirms named account', confirm.status === 204, confirm.text);

const picked = await lanReq('lan/pair/status', { pairing: challenge, pin: pinnedFp });
assert.equal(picked.status, 200, picked.text);
const deviceToken = picked.json.token;
check('one-time token pickup', picked.json.state === 'confirmed' && /^[A-Za-z0-9_-]{43}$/.test(deviceToken || ''));

const again = await lanReq('lan/pair/status', { pairing: challenge, pin: pinnedFp });
check('challenge single-use (second pickup refused)', again.json.state === 'expired', again.text);

const me = await lanReq('lan/me', { token: deviceToken, pin: pinnedFp });
check('device credential authenticates /lan/me', me.status === 200 && me.json.username === 's11_student', me.text);

const wrongTok = await lanReq('lan/me', { token: 'x'.repeat(43), pin: pinnedFp });
check('wrong token rejected 401', wrongTok.status === 401, String(wrongTok.status));

const noTok = await lanReq('lan/me', { pin: pinnedFp });
check('no token rejected 401', noTok.status === 401, String(noTok.status));

const model = await lanReq('model', { token: deviceToken, pin: pinnedFp });
check('student device can read model status (no Ollama exposure)', model.status === 200, model.text.slice(0, 120));

// Exercise both listeners with the shared live inference client.
const marker = 'synthetic-lan-' + crypto.randomBytes(10).toString('hex');
const draft = { text: 'Check notes ' + marker, direction: 'outgoing', consent: true };
await waitFor(async () => (await loopApi(sTok, 'model')).json.state === 'ready', 'local model');
const analyzed = await lanReq('analyze', { method: 'POST', token: deviceToken, body: draft });
check('pinned live inference', analyzed.status === 200 && !analyzed.text.includes(marker));
check('loopback after phone check', (await loopApi(sTok, 'analyze', draft)).status === 200);

// Role separation: pair parent device, then student-only op denied.
const start2 = await loopApi(pTok, 'lan/pair/start', {});
const ch2 = start2.json.challenge;
const claim2 = await lanReq('lan/pair/claim', {
  method: 'POST', pairing: ch2, pin: pinnedFp,
  body: { username: 's11_parent', password, role: 'parent' },
});
assert.equal(claim2.status, 200, claim2.text);
await loopApi(pTok, 'lan/pair/confirm', {});
const picked2 = await lanReq('lan/pair/status', { pairing: ch2, pin: pinnedFp });
const parentToken = picked2.json.token;
assert.ok(/^[A-Za-z0-9_-]{43}$/.test(parentToken || ''), 'parent device token');

const parentInsights = await lanReq('insights', { token: parentToken, pin: pinnedFp });
check('parent device denied student insights (403)', parentInsights.status === 403, String(parentInsights.status));

const link = await loopApi(pTok, 'invite', {});
const inviteCode = link.json.code;
await loopApi(sTok, 'claim', { code: inviteCode });
const fam = await loopApi(sTok, 'family');
const linkId = fam.json[0].id;
await loopApi(sTok, 'consent', { enabled: true }, 'PUT');
const consent = await loopApi(sTok, `family/${linkId}/confirm`, {});
await loopApi(pTok, `family/${linkId}/confirm`, {});
await loopApi(sTok, `family/${linkId}/sharing`, { enabled: true, outcomes: true, platform: true, direction: true, safety: true, lessons: true }, 'PUT');

const parentSummary = await lanReq(`family/${linkId}/summary`, { token: parentToken, pin: pinnedFp });
check('parent device reads linked family summary', parentSummary.status === 200, parentSummary.text.slice(0, 120));

const strangerSummary = await lanReq(`family/${linkId}/summary`, { token: deviceToken, pin: pinnedFp });
check('student device cannot read guardian summary', strangerSummary.status !== 200, String(strangerSummary.status));

// Allowlist denials over LAN.
const reg = await lanReq('register', { method: 'POST', pin: pinnedFp, body: { username: 'evil', password, role: 'student', consent: true, grade: '7' } });
check('LAN register denied (403/404 allowlist)', reg.status === 403 || reg.status === 404, String(reg.status));

const bridgeCtl = await lanReq('lan/pair/start', { method: 'POST', token: deviceToken, pin: pinnedFp, body: {} });
check('LAN cannot drive Mac pairing control', bridgeCtl.status === 403 || bridgeCtl.status === 404, String(bridgeCtl.status));

const del = await lanReq('me', { method: 'DELETE', token: deviceToken, pin: pinnedFp, body: { password } });
check('LAN account deletion denied', del.status === 403 || del.status === 404, String(del.status));

// A failed handshake must leave the session usable.
await assert.rejects(lanReq('lan/logout', {
  method: 'POST', token: deviceToken, body: {}, pin: Array(32).fill('AA').join(':'),
}), /PIN MISMATCH/);
check('wrong pin blocks logout before HTTP', (await lanReq('lan/me', { token: deviceToken })).status === 200);

// Revocation takes effect immediately.
const devices = await loopApi(sTok, 'lan/devices');
check('device list is an array', devices.status === 200 && Array.isArray(devices.json), devices.text);
const myDevice = devices.json.find((d) => d.username === 's11_student' && !d.revoked_at);
assert.ok(myDevice, 'device listed');
const rev = await loopApi(sTok, `lan/devices/${myDevice.id}`, undefined, 'DELETE');
check('Mac revokes device', rev.status === 204, rev.text);
const afterRevoke = await lanReq('lan/me', { token: deviceToken, pin: pinnedFp });
check('revoked token rejected immediately', afterRevoke.status === 401, String(afterRevoke.status));

// Clean stop via control socket path (sidecar stop = SIGINT-unaware
// process kill is the Tauri path; here SIGTERM must exit cleanly).
child.kill('SIGTERM');
await Promise.race([once(child, 'exit'), new Promise((r) => setTimeout(r, 8000))]);
check('sidecar stops on SIGTERM', child.exitCode !== null || child.signalCode !== null, 'exitCode=' + child.exitCode);

check('no marker in sidecar output or database', !childOut.includes(marker) &&
  !readFileSync(path.join(home, 'Library/Application Support/AURIS/Hub/hub.sqlite3')).includes(marker));
console.log('\nSTAGE11 PASSED (' + results.length + ' checks)');
} catch (error) {
  console.error('\nSTAGE11 FAILED:', error.message);
  console.error('sidecar output tail:', childOut.slice(-1500));
  try { child.kill('SIGKILL'); } catch {}
  rmSync(home, { recursive: true, force: true });
  process.exit(1);
}
try { child.kill('SIGKILL'); } catch {}
rmSync(home, { recursive: true, force: true });
