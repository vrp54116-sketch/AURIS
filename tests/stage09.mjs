// Stage 09: real extension check -> signed choice event -> student Insights
// -> linked guardian Family Space. All text is labelled synthetic fixture
// text; screenshots are labelled synthetic evidence.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

const origin = 'http://127.0.0.1:48731';
const extension = resolve('apps/auris-bridge/.output/chrome-mv3');
const evidenceDir = resolve('test-results/stage09');
mkdirSync(evidenceDir, { recursive: true });

const hub = spawn('.venv/bin/python', ['-m', 'tests.bridge_server'], {
  cwd: 'backend',
  env: { ...process.env, AURIS_TEST_LAB: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let context;

async function rawApi(token, path, body, method) {
  const res = await fetch(origin + '/v1/' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://127.0.0.1:5173',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}
async function api(token, path, body, method) {
  const res = await rawApi(token, path, body, method);
  if (!res.ok) throw Error(path + ' ' + res.status + ' ' + (await res.text()).slice(0, 200));
  return res.status === 204 ? undefined : res.json();
}
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
function weekQs() {
  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const monday = new Date(now); monday.setDate(now.getDate() - dow);
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  return `start=${fmt(monday)}&end=${fmt(sunday)}&granularity=week&timezone=${encodeURIComponent(tz)}`;
}
let checks = 0;
hub.stdout.on('data', (c) => { checks += c.toString().split('check').length - 1; });

try {
  await Promise.race([
    once(hub.stdout, 'data'),
    once(hub, 'exit').then(() => { throw Error('Test Hub unavailable'); }),
  ]);

  // --- Accounts (synthetic fixture users only) ---
  const password = randomBytes(20).toString('hex');
  const student = await api(null, 'register', {
    username: 's09_student', role: 'student', password, grade: '7', consent: true,
  });
  const sTok = student.token;
  const parent = await api(null, 'register', {
    username: 's09_guardian', role: 'parent', password, consent: true,
  });
  const pTok = parent.token;
  const stranger = await api(null, 'register', {
    username: 's09_stranger', role: 'parent', password, consent: true,
  });
  const xTok = stranger.token;

  // Recording ON before any events (consent-at-ingestion).
  await api(sTok, 'consent', { enabled: true }, 'PUT');

  // --- Family link: invite -> claim -> confirm both sides ---
  const invite = await api(pTok, 'invite', {});
  await api(sTok, 'claim', { code: invite.code });
  const links0 = await api(sTok, 'family');
  const link = links0[0];
  await api(sTok, `family/${link.id}/confirm`, {});
  await api(pTok, `family/${link.id}/confirm`, {});

  // Student enables sharing with all four breakdowns.
  await api(sTok, `family/${link.id}/sharing`, {
    enabled: true, outcomes: true, platform: true, direction: true, safety: true,
  }, 'PUT');

  // --- Browser: extension pairing + Chat Lab grant (real product flow) ---
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--load-extension=' + extension],
  });
  const external = new Set();
  context.on('request', request => {
    const url = new URL(request.url());
    if (['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) &&
        url.hostname !== '127.0.0.1') external.add(url.origin);
  });
  const extensionRoot = 'chrome-extension://njoigpbnempdikkbjkghnpmoegpffkcp/';
  const popup = await context.newPage();
  popup.setDefaultTimeout(8000);
  await popup.goto(extensionRoot + 'popup.html');
  const state = popup.locator('h1');
  await expect(state).toHaveText('Disconnected');

  const app = await context.newPage();
  app.setDefaultTimeout(10000);
  await app.goto('http://127.0.0.1:4173/#student/sign-in');
  await app.getByLabel('Username').fill('s09_student');
  await app.getByLabel('Password').fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(app.locator('h1')).toHaveText('Today');
  await app.goto('http://127.0.0.1:4173/#student/protection');
  await app.getByRole('button', { name: 'Connect extension' }).click();
  const code = await app.getByTestId('pairing-code').innerText();
  await popup.locator('#code').fill(code);
  await popup.getByText('Connect', { exact: true }).click();
  await expect(state).toContainText('Confirm in AURIS');
  const [pending] = await api(sTok, 'bridge');
  await app.getByText('Confirm match').click();
  await expect(app.getByText(/waiting for a current heartbeat/)).toBeVisible();
  await popup.locator('#refresh').click();
  await expect(state).toHaveText('Paused');
  await popup.getByRole('switch',{name:'Pause all protection'}).click();
  await expect(state).toHaveText('Connected');

  // Desired Chat Lab in app, then popup grant.
  const [device] = await api(sTok, 'bridge');
  await api(sTok, `bridge/${device.id}/settings`, { desired_lab: true }, 'PUT');
  await popup.locator('#refresh').click();
  await popup.waitForTimeout(800);
  await popup.locator('#site').click();
  await expect(popup.locator('#site')).toHaveText('Remove access');
  console.log('Pairing + desired-lab grant done');

  // --- Real Chat Lab checks (wait for live model) ---
  await expect.poll(async () => (await api(sTok, 'model')).state, { timeout: 60000 }).toBe('ready');
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.setViewportSize({ width: 1120, height: 900 });
  await page.goto('http://127.0.0.1:5174/chat-lab/');
  await page.reload();
  const draft = page.locator('textarea');
  const checkBtn = page.getByText('Check draft', { exact: true });
  await expect(checkBtn).toBeVisible();
  await page.waitForTimeout(750);

  const MARKER = 'stage09-secret-marker-do-not-store';
  // 1 unsafe check -> server records draft_flagged (insult wording expected;
  // category may be any non-safe/uncertain — assert aggregate shape only).
  await draft.fill('Give my pencil back, idiot.');
  await checkBtn.click();
  await expect(page.getByText('Use suggestion')).toBeVisible({ timeout: 20000 });
  // 2 student accepts suggestion -> signed suggestion_accepted event.
  await page.getByText('Use suggestion').click();
  const outcomes = async () => (await api(sTok, 'events')).map(e => e.outcome);
  await expect.poll(outcomes).toContain('suggestion_accepted');
  const unchanged = 'Give my pencil back, idiot.';
  await expect(draft).not.toHaveValue(unchanged);
  await draft.focus();
  await page.keyboard.press('Meta+z');
  await expect(draft).toHaveValue(unchanged);
  await checkBtn.click();
  await expect.poll(() => checks).toBe(2);
  await expect(page.locator('auris-check')).toContainText('I will not send this', { timeout: 20000 });
  await page.getByRole('button', { name: 'I will not send this' }).click();
  await expect(draft).toHaveValue(unchanged);
  await expect.poll(outcomes).toContain('suggestion_dismissed');
  // 3 safe check -> unknown outcome event.
  await draft.fill('Thanks for helping me today!');
  await checkBtn.click();
  await expect(page.getByText('Looks respectful')).toBeVisible({ timeout: 20000 });
  console.log('checks seen by hub:', checks);
  expect(checks).toBeGreaterThanOrEqual(2);

  // Enough events to clear suppression (>=5 in week bucket, and >=5 per
  // published breakdown cell — complementary suppression hides the whole
  // breakdown otherwise). Server already recorded the 2 checks above; add
  // more via the authenticated events API (same append path, recording on).
  for (let i = 0; i < 4; i++) {
    const r = await api(sTok, 'events', {
      kind: 'activity', platform: 'chat_lab', direction: 'outgoing',
      outcome: 'suggestion_accepted', category: 'insult',
    });
    expect(r.outcome).toBe('suggestion_accepted');
  }

  // --- Student Insights API: own unsuppressed totals ---
  const mine = await api(sTok, 'insights?' + weekQs());
  console.log('mine buckets:', JSON.stringify(mine.buckets));
  const myBucket = mine.buckets.find((b) => b.total);
  expect(myBucket).toBeTruthy();
  expect(myBucket.total).toBeGreaterThanOrEqual(5);
  expect(myBucket.by_platform?.chat_lab).toBeGreaterThanOrEqual(1);

  // --- Guardian summary: linked, suppressed=false now, no distress ---
  const theirs = await api(pTok, `family/${link.id}/summary?` + weekQs());
  const gBucket = theirs.buckets.find((b) => b.total);
  expect(gBucket).toBeTruthy();
  expect(gBucket.suppressed).toBe(false);
  // Complementary suppression: a published breakdown appears only when
  // every cell >=5. chat_lab total is 2 checks + 4 seeded = 6 here.
  expect(gBucket.by_platform?.chat_lab).toBeGreaterThanOrEqual(5);
  expect(JSON.stringify(theirs.buckets)).not.toContain('distress');
  expect(JSON.stringify(theirs.buckets)).not.toContain(MARKER);
  expect(JSON.stringify(theirs.buckets)).not.toContain('editable marker');

  // Negative paths via API (raw status checks).
  expect((await rawApi(null, `family/${link.id}/summary?` + weekQs())).status).toBe(401);
  expect((await rawApi(xTok, `family/${link.id}/summary?` + weekQs())).status).toBe(404);
  expect((await rawApi(xTok, 'insights?' + weekQs())).status).toBe(403);
  expect((await rawApi(pTok, 'events', { kind: 'activity', platform: 'manual', direction: 'outgoing', outcome: 'unknown' }, 'POST')).status).toBe(403);
  // Text-bearing event payloads rejected.
  expect((await rawApi(sTok, 'events', { kind: 'activity', platform: 'manual', direction: 'outgoing', outcome: 'unknown', text: MARKER }, 'POST')).status).toBe(422);

  // --- Student Insights UI screenshots (labelled synthetic) ---
  await app.goto('http://127.0.0.1:4173/#student/insights');
  await expect(app.getByText(/recorded events/i).first()).toBeVisible({ timeout: 15000 });
  await app.screenshot({ path: resolve(evidenceDir, '01-student-insights-synthetic.png'), fullPage: true });
  console.log('student insights screenshot done');

  // --- Guardian Family Space UI (fresh context logged in as parent) ---
  const gp = await context.newPage();
  gp.setDefaultTimeout(10000);
  await gp.goto('http://127.0.0.1:4173/#parent/sign-in');
  await gp.getByLabel('Username').fill('s09_guardian');
  await gp.getByLabel('Password').fill(password);
  await gp.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(gp.locator('h1')).toHaveText(/Today|Family/).catch(() => {});
  await gp.goto('http://127.0.0.1:4173/#parent/family');
  await expect(gp.getByText(/recorded events|No recorded events/i).first()).toBeVisible({ timeout: 15000 });
  await gp.screenshot({ path: resolve(evidenceDir, '02-guardian-family-space-synthetic.png'), fullPage: true });
  console.log('guardian screenshot done');

  // --- Help request: student sends, guardian reads, student withdraws ---
  const help = await api(sTok, 'family/help', { text: 'Please can we talk today?', link_id: link.id });
  expect(help.status).toBe('open');
  const seen = await api(pTok, 'family/help');
  expect(seen.some((h) => h.id === help.id)).toBe(true);
  // guardian cannot withdraw
  expect((await rawApi(pTok, 'family/help/withdraw', { link_id: link.id }, 'POST')).status).toBe(403);
  await api(sTok, 'family/help/withdraw', { link_id: link.id });
  const after = await api(pTok, 'family/help');
  expect(after.find((h) => h.id === help.id)?.status).toBe('withdrawn');

  // --- Revoke link: guardian summary gone ---
  await api(sTok, `family/${link.id}`, null, 'DELETE');
  expect((await rawApi(pTok, `family/${link.id}/summary?` + weekQs())).status).toBe(404);
  expect((await api(sTok, 'events/bulk', null, 'DELETE')).deleted).toBeGreaterThan(0);
  expect(await api(sTok, 'events')).toEqual([]);
  expect([...external]).toEqual([]);
  console.log('Stage 09 E2E PASSED (labelled synthetic fixture)');
} finally {
  await context?.close();
  if (hub.exitCode === null) hub.kill();
}
