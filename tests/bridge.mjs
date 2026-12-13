// Real unpacked extension, isolated Chrome for Testing profile and synthetic student.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

const origin = 'http://127.0.0.1:48731';
const extension = resolve('apps/auris-bridge/.output/chrome-mv3');
const hub = spawn('.venv/bin/python', ['-m', 'tests.bridge_server'], {
  cwd: 'backend',
  stdio: ['ignore', 'pipe', 'inherit'],
});
let context;
try {
  await Promise.race([
    once(hub.stdout, 'data'),
    once(hub, 'exit').then(() => {
      throw Error('Test Hub unavailable');
    }),
  ]);
  let token;
  async function api(path, body, method) {
    const res = await fetch(origin + '/v1/' + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://127.0.0.1:5173',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw Error(path + ' ' + res.status);
    return res.json();
  }
  const password = randomBytes(20).toString('hex');
  token = (
    await api('register', {
      username: 'fixture',
      role: 'student',
      password,
      grade: '7',
      consent: true,
    })
  ).token;
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: !process.env.AURIS_TEST_LAB,
    chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      '--load-extension=' + extension,
      ...(process.env.AURIS_NO_GL ? ['--disable-webgl'] : []),
    ],
  });
  console.log(context.browser().version());
  const extensionRoot = 'chrome-extension://njoigpbnempdikkbjkghnpmoegpffkcp/';
  const popup = await context.newPage();
  popup.setDefaultTimeout(8000);
  popup.on('pageerror', (error) => console.error(error.message));
  await popup.goto(extensionRoot + 'popup.html');
  const state = popup.locator('h1');
  await expect(state).toHaveText('Disconnected');
  await popup.setViewportSize({width:364,height:600});
  await popup.screenshot({path:'test-results/popup-light.png'});
  await popup.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await popup.locator('#manage').click();
  await expect(popup.locator('#rows button')).toHaveCount(3);
  await popup.waitForTimeout(300);
  await popup.screenshot({path:'test-results/popup-sites.png',fullPage:true});
  await popup.getByText('Overview',{exact:true}).click();
  const app = await context.newPage();
  app.setDefaultTimeout(10000);
  await app.goto('http://127.0.0.1:4173/#student/sign-in');
  await app.getByLabel('Username').fill('fixture');
  await app.getByLabel('Password').fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(app.locator('h1')).toHaveText('Today');
  await app.goto('http://127.0.0.1:4173/#student/protection');
  const download = app.waitForEvent('download');
  await app.getByRole('button', { name: 'Download extension ZIP' }).click();
  const zip = await download;
  expect(zip.suggestedFilename()).toBe('AURIS-Bridge.zip');
  expect(await zip.failure()).toBeNull();
  await app.getByRole('button', { name: 'Connect extension' }).click();
  const code = await app.getByTestId('pairing-code').innerText();
  await popup.locator('#code').fill(code);
  await popup.getByText('Connect', { exact: true }).click();
  await expect(state).toContainText('Confirm in AURIS');
  const [pending] = await api('bridge');
  expect(await state.textContent()).toContain(pending.match);
  if (process.env.AURIS_TEST_LAB) {
    await api('bridge/confirm', { id: pending.id });
    await popup.bringToFront();
  } else {
    await expect(app.getByText(pending.match, { exact: true })).toBeVisible({ timeout: 10000 });
    await app.getByText('Confirm match').click();
    await expect(app.getByText(/waiting for a current heartbeat/)).toBeVisible();
  }
  const refresh = () => popup.locator('#refresh').click();
  await refresh();
  await expect(state).toHaveText('Paused');
  await expect(popup.locator('#site')).toBeDisabled();
  await popup.getByRole('switch',{name:'Pause all protection'}).click();
  await expect(state).toHaveText('Connected');
  await expect(popup.locator('#site')).toBeDisabled(); // Needs explicit per-device app opt-in.
  const [device] = await api('bridge');
  expect(device).toMatchObject({ state: 'connected', discord: false, version: '2.0.0' });
  console.log('Confirmed pairing, default pause, resume and signed heartbeat passed');
  if (process.env.AURIS_TEST_LAB) {
    const { exercise } = await import('./lab.mjs');
    await exercise(context, popup, api, hub);
  } else {
    const cdp = await context.newCDPSession(popup);
    const workerId = async () =>
      (await cdp.send('Target.getTargets')).targetInfos.find(
        (t) => t.url === extensionRoot + 'background.js' && t.type === 'service_worker',
      )?.targetId;
    const currentWorker = () =>
      context.serviceWorkers().find((worker) => worker.url() === extensionRoot + 'background.js');
    expect(await workerId()).toBeTruthy();
    await currentWorker().evaluate(() => {
      globalThis.testLifetime = true;
    });
    await cdp.send('ServiceWorker.enable');
    await cdp.send('ServiceWorker.stopAllWorkers');
    await expect.poll(workerId).toBeUndefined();
    await refresh();
    await expect(state).toHaveText('Connected');
    expect(await workerId()).toBeTruthy();
    expect(await currentWorker().evaluate(() => globalThis.testLifetime)).toBeUndefined();
    await expect.poll(async () => (await api('bridge'))[0].seen > device.seen).toBeTruthy();
    await popup.getByRole('switch',{name:'Pause all protection'}).click();
    await expect(state).toHaveText('Paused');
    expect((await api('bridge'))[0].state).toBe('paused');
    await expect(app.getByText('Paused', { exact: true })).toBeVisible({ timeout: 10000 });
    await app.getByRole('slider', { name: 'Slide to disconnect' }).focus();
    await app.keyboard.press('End');
    await expect(app.getByText('Not installed / not paired', { exact: true })).toBeVisible({ timeout: 10000 });
    await refresh();
    await expect(state).toContainText('revoked');
    console.log('Worker stop/reconnect, pause and revocation passed');
    await popup.locator('#code').fill(code);
    await popup.locator('form button').click();
    await expect(state).toContainText('Invalid');
    const next = await api('bridge/code', {});
    await popup.locator('#code').fill(next.code);
    await popup.locator('form button').click();
    await expect(state).toContainText('Confirm in AURIS');
    await api('bridge/confirm', { id: next.id });
    await refresh();
    await expect(state).toHaveText('Paused');
    await popup.getByRole('switch',{name:'Pause all protection'}).click();
    await expect(state).toHaveText('Connected');
    hub.kill();
    await once(hub, 'exit');
    await refresh();
    await expect(state).toContainText('unknown');
    await expect(popup.locator('#site')).toBeDisabled();
    await popup.getByRole('switch',{name:'Pause all protection'}).click();
    await expect(state).toContainText('paused locally');
    console.log('Code reuse rejected and Hub offline unknown');
  }
} finally {
  await context?.close();
  if (hub.exitCode === null) hub.kill();
}
