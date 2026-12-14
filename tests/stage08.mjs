// Stage 08 comprehensive onboarding, clean ZIP install, negative/positive states, and visual evidence.
import { chromium, expect } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const origin = 'http://127.0.0.1:48731';
const evidenceDir = resolve('test-results/stage08');
mkdirSync(evidenceDir, { recursive: true });
const videoDir = join(evidenceDir, 'video');
rmSync(videoDir, { recursive: true, force: true });
mkdirSync(videoDir, { recursive: true });

function startHub(extraEnv = {}) {
  const hub = spawn('.venv/bin/python', ['-m', 'tests.bridge_server'], {
    cwd: 'backend',
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return Promise.race([
    once(hub.stdout, 'data').then(() => hub),
    once(hub, 'exit').then(() => {
      throw new Error('Test Hub unavailable');
    }),
  ]);
}

function hmacHex(key, msg) {
  return createHmac('sha256', key).update(msg).digest('hex');
}

const workTmp = mkdtempSync(join(tmpdir(), 'auris-stage08-'));
let hub;
let context;

try {
  // 1. Verify production ZIP parity with manifest & current source/commit.
  const appManifest = JSON.parse(
    readFileSync('apps/auris-app/public/AURIS-Bridge.manifest.json', 'utf8'),
  );
  const tauriManifest = JSON.parse(
    readFileSync('apps/auris-app/src-tauri/resources/AURIS-Bridge.manifest.json', 'utf8'),
  );
  expect(appManifest).toEqual(tauriManifest);
  const headCommit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  expect(appManifest.commit).toBe(headCommit);
  const builtZipSha = createHash('sha256')
    .update(readFileSync('apps/auris-app/public/AURIS-Bridge.zip'))
    .digest('hex');
  expect(builtZipSha).toBe(appManifest.sha256);
  const tauriZipSha = createHash('sha256')
    .update(readFileSync('apps/auris-app/src-tauri/resources/AURIS-Bridge.zip'))
    .digest('hex');
  expect(tauriZipSha).toBe(appManifest.sha256);
  console.log('1. Production ZIP parity with Tauri resource & HEAD commit verified:', headCommit.slice(0, 8));

  hub = await startHub({ AURIS_TEST_STAGE08: '1' });
  let token;
  async function api(path, body, method = body ? 'POST' : 'GET') {
    const res = await fetch(origin + '/v1/' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://127.0.0.1:4173',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${path} -> ${res.status}`);
    return res.status === 204 ? undefined : res.json();
  }

  const password = randomBytes(20).toString('hex');
  token = (
    await api('register', {
      username: 'stage08_user',
      role: 'student',
      password,
      grade: '7',
      consent: true,
    })
  ).token;

  // 2. First browser session (no extension): verify onboarding choice, standalone mode,
  //    real ZIP download, root manifest vs wrong folder, and missing/corrupt ZIP error.
  const dlBrowser = await chromium.launch({ headless: true });
  const dlPage = await dlBrowser.newPage({ viewport: { width: 1280, height: 840 } });
  await dlPage.goto('http://127.0.0.1:4173/#student/sign-in');
  await dlPage.getByLabel('Username').fill('stage08_user');
  await dlPage.getByLabel('Password').fill(password);
  await dlPage.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(dlPage.locator('h1')).toHaveText('Today');

  // Onboarding choice: Continue without extension works independently
  await dlPage.goto('http://127.0.0.1:4173/#student/chrome');
  await expect(dlPage.locator('h1')).toHaveText('Connect Chrome');
  await dlPage.screenshot({ path: join(evidenceDir, '01-onboarding-choice.png'), fullPage: true });
  await dlPage.getByRole('button', { name: 'Continue without extension' }).click();
  await expect(dlPage.locator('h1')).toHaveText('Today');
  await dlPage.getByRole('link', { name: 'Open Rewrite' }).click();
  await expect(dlPage.locator('h1')).toHaveText('Rewrite');
  await dlPage.locator('textarea').fill('Standalone check works without extension.');
  await expect(dlPage.locator('textarea')).toHaveValue(/Standalone check/);
  console.log('2. Continue without extension & standalone independence passed');

  // Choose Connect Chrome & download real ZIP
  await dlPage.goto('http://127.0.0.1:4173/#student/chrome');
  await dlPage.getByRole('button', { name: 'Connect Chrome' }).click();
  await expect(dlPage.getByText(/Verified local build/)).toBeVisible();
  await dlPage.screenshot({ path: join(evidenceDir, '02-install-and-detect.png'), fullPage: true });

  const downloadPromise = dlPage.waitForEvent('download');
  await dlPage.getByRole('button', { name: 'Download extension ZIP' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('AURIS-Bridge.zip');
  const downloadedZipPath = join(workTmp, 'AURIS-Bridge.zip');
  await download.saveAs(downloadedZipPath);
  const dlSha = createHash('sha256').update(readFileSync(downloadedZipPath)).digest('hex');
  expect(dlSha).toBe(appManifest.sha256);

  // Extract downloaded ZIP into clean folder & verify root manifest vs wrong parent folder
  const extractParent = join(workTmp, 'extracted');
  const extractedDir = join(extractParent, 'AURIS-Bridge-2.0.0');
  mkdirSync(extractedDir, { recursive: true });
  execFileSync('python3', [
    '-c',
    'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',
    downloadedZipPath,
    extractedDir,
  ]);
  expect(existsSync(join(extractedDir, 'manifest.json'))).toBe(true);
  expect(existsSync(join(extractParent, 'manifest.json'))).toBe(false);
  console.log('3. Clean ZIP download, checksum, root manifest & wrong-folder check passed');

  // Missing ZIP check (no fake download)
  await dlPage.route('**/AURIS-Bridge.zip', (route) =>
    route.fulfill({ status: 404, body: 'missing' }),
  );
  await dlPage.getByRole('button', { name: 'Download extension ZIP' }).click();
  await expect(dlPage.locator('p[role="alert"]').filter({ hasText: /AURIS-Bridge\.zip is missing/i })).toBeVisible();
  await dlBrowser.close();
  console.log('4. Missing ZIP actionable error (no fake download) passed');

  // 3. Load the ACTUAL extracted ZIP into Chrome for Testing with video recording
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: false,
    chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    recordVideo: { dir: videoDir, size: { width: 1280, height: 840 } },
    args: ['--load-extension=' + extractedDir],
  });
  const extensionRoot = 'chrome-extension://njoigpbnempdikkbjkghnpmoegpffkcp/';
  const popup = await context.newPage();
  popup.setDefaultTimeout(9000);
  await popup.goto(extensionRoot + 'popup.html');
  const popState = popup.locator('h1');
  await expect(popState).toHaveText('Disconnected');

  const app = await context.newPage();
  app.setDefaultTimeout(10000);
  await app.setViewportSize({ width: 1280, height: 840 });
  await app.goto('http://127.0.0.1:4173/#student/sign-in');
  await app.getByLabel('Username').fill('stage08_user');
  await app.getByLabel('Password').fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(app.locator('h1')).toHaveText('Today');
  await app.goto('http://127.0.0.1:4173/#student/protection');

  // Unpaired state
  await expect(app.getByText('Not installed / not paired', { exact: true })).toBeVisible();

  // Pairing expiry check (expire code in DB -> rejected in popup & expired in app)
  await app.getByRole('button', { name: 'Connect extension' }).click();
  const expiredCode = await app.getByTestId('pairing-code').innerText();
  const expRes = await fetch(origin + '/__test/expire_code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  expect(expRes.ok).toBe(true);
  await popup.locator('#code').fill(expiredCode);
  await popup.getByText('Connect', { exact: true }).click();
  await expect(popState).toContainText('Invalid, used or expired code');
  await expect(app.getByRole('button', { name: 'Connect extension' })).toBeVisible({ timeout: 5000 });
  await app.getByRole('button', { name: 'Connect extension' }).click();
  await expect(app.getByTestId('pairing-code')).not.toHaveText(expiredCode, { timeout: 10000 });
  const activeCode = await app.getByTestId('pairing-code').innerText();
  expect(activeCode).not.toBe(expiredCode);
  console.log('5. Unpaired state & pairing expiry rejection passed');

  // Pair & Waiting for approval
  await popup.locator('#code').fill(activeCode);
  await popup.getByText('Connect', { exact: true }).click();
  await expect(popState).toContainText('Confirm in AURIS');
  await expect(app.getByText('Waiting for approval', { exact: true })).toBeVisible({ timeout: 10000 });
  await app.screenshot({ path: join(evidenceDir, '03-waiting-approval.png'), fullPage: true });

  await app.getByText('Confirm match').click();
  await expect(app.getByText('Paired', { exact: true })).toBeVisible();
  await expect(app.getByText(/waiting for a current heartbeat/)).toBeVisible();

  // Desired vs Actual permission + Guided browser gesture + App/Extension sync
  await app.getByRole('switch', { name: 'Desired: Chat Lab' }).click();
  await expect(app.getByText('Not granted in browser', { exact: true })).toBeVisible();
  await expect(app.getByText(/Browser approval required/)).toBeVisible();
  await app.screenshot({
    path: join(evidenceDir, '04-permissions-desired-vs-actual.png'),
    fullPage: true,
  });

  // Resume protection in app -> popup adopts Active & prompts user gesture for Chat Lab
  await app.getByRole('switch', { name: 'Master protection' }).click();
  await popup.locator('#refresh').click();
  await expect(popState).toHaveText('Connected');
  await expect(popup.locator('#notice')).toContainText('click Allow access');

  // User gesture in Chrome popup approves Chat Lab
  await popup.bringToFront();
  await popup.locator('#site').click();
  await expect(popup.locator('#site')).toHaveText('Remove access', { timeout: 120000 });
  await app.getByRole('button', { name: 'Open chrome://extensions' }).click();
  await expect(app.getByText(/^(Active|Connected)$/, { exact: true })).toBeVisible({ timeout: 10000 });
  await expect(app.getByText('Granted in Chrome', { exact: true })).toBeVisible({ timeout: 10000 });
  await app.screenshot({ path: join(evidenceDir, '05-active-and-granted.png'), fullPage: true });

  // Verify What guardians can see & change history
  await expect(app.getByText('What guardians can see & change history')).toBeVisible();
  await expect(app.getByText(/Chat Lab access granted in Chrome/i)).toBeVisible();
  await app.screenshot({ path: join(evidenceDir, '06-transparency-and-history.png'), fullPage: true });
  console.log('6. Desired vs actual permissions, app->popup sync & transparency history passed');

  // Turn off Desired: Chat Lab in app -> popup syncs & tears down access
  await app.getByRole('switch', { name: 'Desired: Chat Lab' }).click();
  await popup.locator('#refresh').click();
  await expect(popup.locator('#site')).toHaveText('Allow access');
  await app.bringToFront();
  await expect(app.getByText('Not granted in browser', { exact: true })).toBeVisible({
    timeout: 10000,
  });

  // Browser closed / stale heartbeat -> Last seen / unknown in UI
  const staleRes = await fetch(origin + '/__test/stale_seen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  expect(staleRes.ok).toBe(true);
  await app.locator('.rail').getByRole('link', { name: 'Connections' }).click();
  await app.getByRole('link', { name: /Chrome protection/ }).click();
  await expect(app.getByText('Last seen / unknown', { exact: true })).toBeVisible({ timeout: 10000 });
  await app.screenshot({ path: join(evidenceDir, '09-last-seen-unknown.png'), fullPage: true });
  console.log('6b. Browser closed / stale heartbeat (Last seen / unknown) passed');

  // Incompatible version test: inject 0.2.0 signed beat using existing device key from extension storage
  const pairState = await context
    .serviceWorkers()[0]
    .evaluate(async () => (await chrome.storage.local.get('pair')).pair);
  const sent = Math.floor(Date.now() / 1000);
  const nextSeq = pairState.seq + 50;
  const incompatProof = hmacHex(
    pairState.key,
    `beat:${sent}:${nextSeq}:0.2.0:0:0:0`,
  );
  const incompatRes = await context.serviceWorkers()[0].evaluate(
    async ({ id, sent, seq, proof }) => {
      const r = await fetch('http://127.0.0.1:48731/v1/bridge/beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          sent,
          seq,
          version: '0.2.0',
          paused: false,
          discord: false,
          lab_granted: false,
          proof,
        }),
      });
      return r.json();
    },
    { id: pairState.id, sent, seq: nextSeq, proof: incompatProof },
  );
  expect(incompatRes.state).toBe('incompatible');
  await app.locator('.rail').getByRole('link', { name: 'Connections' }).click();
  await app.getByRole('link', { name: /Chrome protection/ }).click();
  await expect(app.getByText('Incompatible version', { exact: true })).toBeVisible({
    timeout: 10000,
  });
  await app.screenshot({ path: join(evidenceDir, '07-incompatible-version.png'), fullPage: true });
  console.log('7. Incompatible version detection passed');

  // Revocation via GlassSlideToConfirm + Reconnect
  await app.getByRole('slider', { name: 'Slide to disconnect' }).focus();
  await app.keyboard.press('End');
  await expect(app.getByText('Not installed / not paired', { exact: true })).toBeVisible({
    timeout: 10000,
  });
  await popup.locator('#refresh').click();
  await expect(popState).toContainText('revoked');

  // Reconnect fresh code
  await app.getByRole('button', { name: 'Connect extension' }).click();
  const reconnectCode = await app.getByTestId('pairing-code').innerText();
  await popup.locator('#code').fill(reconnectCode);
  await popup.getByText('Connect', { exact: true }).click();
  await expect(app.getByText('Confirm match')).toBeVisible({ timeout: 10000 });
  await app.getByText('Confirm match').click();
  await popup.locator('#refresh').click();
  await popup.getByRole('switch',{name:'Pause all protection'}).click();
  await expect(popState).toHaveText('Connected');
  await expect(app.getByText(/^(Active|Connected)$/, { exact: true })).toBeVisible({ timeout: 10000 });
  console.log('8. Revocation via SlideToConfirm and reconnect passed');

  // Save video from app page before closing context
  const appVideo = app.video();
  await context.close();
  context = undefined;
  if (appVideo) {
    const rawVideoPath = await appVideo.path();
    const targetVideo = join(evidenceDir, 'install-and-pair.webm');
    if (existsSync(rawVideoPath)) renameSync(rawVideoPath, targetVideo);
  }
  rmSync(videoDir, { recursive: true, force: true });

  // Hub offline check
  hub.kill();
  await once(hub, 'exit');
  hub = undefined;

  // 4. Missing Chrome & manual selection verification
  hub = await startHub({ AURIS_TEST_MISSING_CHROME: '1' });
  const missBrowser = await chromium.launch({ headless: true });
  const missPage = await missBrowser.newPage({ viewport: { width: 1280, height: 840 } });
  const regRes = await fetch(origin + '/v1/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:4173' },
    body: JSON.stringify({
      username: 'missing_chrome',
      role: 'student',
      password,
      grade: '7',
      consent: true,
    }),
  });
  expect(regRes.ok).toBe(true);
  await missPage.goto('http://127.0.0.1:4173/#student/sign-in');
  await missPage.getByLabel('Username').fill('missing_chrome');
  await missPage.getByLabel('Password').fill(password);
  await missPage.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(missPage.locator('h1')).toHaveText('Today');
  await missPage.goto('http://127.0.0.1:4173/#student/protection');
  await expect(missPage.getByText('Desktop Chrome not detected')).toBeVisible({ timeout: 10000 });
  await expect(missPage.getByText('Untested / Unavailable')).toBeVisible();
  await expect(missPage.getByText('Cannot install desktop extension')).toBeVisible();
  await missPage.getByRole('button', { name: 'I have desktop Google Chrome' }).click();
  await expect(missPage.getByText(/Manual selection: desktop Google Chrome confirmed/)).toBeVisible();
  await missPage.screenshot({
    path: join(evidenceDir, '08-missing-chrome-manual.png'),
    fullPage: true,
  });
  await missBrowser.close();
  console.log('9. Missing Chrome, manual selection & unsupported browsers passed');
} finally {
  await context?.close();
  if (hub && hub.exitCode === null) hub.kill();
  rmSync(workTmp, { recursive: true, force: true });
}
