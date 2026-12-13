// Signature motion acceptance: cinematic launch, real model readiness,
// rewrite thought-line, story pending/reveal, pairing arcs, theme Sweep,
// navigation, reduced motion and responsive sizes — against a disposable
// real Hub (bridge_server, AURIS_TEST_LAB=1) with genuine local auris-qwen.
// Screenshots, a launch video and metrics land in docs/evidence/motion/.
// Prereq: `pnpm build` already run (set AURIS_MOTION_SKIP_BUILD=1 to skip
// the in-script build), Ollama installed with auris-qwen registered.
import { chromium, expect } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';

const EVIDENCE = resolve('docs/evidence/motion');
rmSync(EVIDENCE, { recursive: true, force: true });
mkdirSync(EVIDENCE, { recursive: true });

const HUB_ORIGIN = 'http://127.0.0.1:48731';
const APP_ORIGIN = 'http://127.0.0.1:4173';

async function waitForUrl(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

if (!process.env.AURIS_MOTION_SKIP_BUILD) {
  execFileSync('pnpm', ['build'], { stdio: 'inherit' });
}

const hub = spawn('.venv/bin/python', ['-m', 'tests.bridge_server'], {
  cwd: 'backend',
  env: { ...process.env, AURIS_TEST_LAB: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
// tests.bridge_server also serves the built app on 4173 (its dist dir);
// spawning a second preview would collide on that port.

async function api(tok, path, body, method) {
  const res = await fetch(`${HUB_ORIGIN}/v1/${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://127.0.0.1:5173',
      ...(tok ? { Authorization: 'Bearer ' + tok } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

const shot = async (page, name, fullPage = true) => {
  await page.screenshot({ path: resolve(EVIDENCE, name), fullPage });
  return name;
};

async function splashGoneAt(page, t0, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const gone = await page.evaluate(() => !document.querySelector('[data-testid="auris-splash"]'));
    if (gone) return Date.now() - t0;
    await page.waitForTimeout(50);
  }
  throw new Error('Splash never dismissed');
}

// Measure splash visibility from first appearance (not navigation start).
async function splashDuration(page, action) {
  await page.waitForSelector('[data-testid="auris-splash"]', { timeout: 8000 });
  const t = Date.now();
  if (action) await action();
  await page.waitForSelector('[data-testid="auris-splash"]', { state: 'detached', timeout: 8000 });
  return Date.now() - t;
}

const report = {
  generatedAt: new Date().toISOString(),
  platform: 'macOS arm64 · Chromium SwiftShader WebGL2 (Playwright) · real local auris-qwen via disposable Hub',
  launch: {},
  states: {},
  screenshots: [],
  consoleErrors: [],
};

let browser;
try {
  console.log('MOTION step: servers');
  await Promise.race([
    once(hub.stdout, 'data'),
    once(hub, 'exit').then(() => { throw new Error('Hub exited'); }),
  ]);
  await Promise.all([waitForUrl(`${HUB_ORIGIN}/health`), waitForUrl(APP_ORIGIN)]);

  const pw = randomBytes(14).toString('hex') + 'Aa1!';
  const stu = await api(null, 'register', {
    username: 'motion_student', role: 'student', password: pw, grade: '7', consent: true,
  });
  const par = await api(null, 'register', {
    username: 'motion_guardian', role: 'parent', password: pw, consent: true,
  });
  await api(stu.token, 'consent', { enabled: true }, 'PUT');
  const inv = await api(par.token, 'invite', {});
  await api(stu.token, 'claim', { code: inv.code });
  const links = await api(stu.token, 'family');
  await api(stu.token, `family/${links[0].id}/confirm`, {});
  await api(par.token, `family/${links[0].id}/confirm`, {});
  await api(stu.token, `family/${links[0].id}/sharing`, {
    enabled: true, outcomes: true, platform: true, direction: true, safety: true, lessons: true,
  }, 'PUT');
  for (let i = 0; i < 6; i++) {
    await api(stu.token, 'events', {
      kind: 'activity', platform: 'manual', direction: 'outgoing', outcome: 'draft_flagged', category: 'insult',
    });
  }

  browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  console.log('MOTION step: launch video');
  // ---- 1. Cinematic launch (video + mid/end frames), light 1440 ----
  const videoCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: EVIDENCE, size: { width: 1440, height: 900 } },
  });
  const lp = await videoCtx.newPage();
  lp.on('pageerror', (e) => report.consoleErrors.push(e.message));
  lp.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
  await lp.addInitScript(() => localStorage.setItem('auris-theme', 'light'));
  await lp.goto(`${APP_ORIGIN}/#student/welcome`, { waitUntil: 'domcontentloaded' });
  await lp.waitForSelector('[data-testid="auris-splash"]', { timeout: 8000 });
  const t0 = Date.now();
  await lp.waitForTimeout(350);
  const mid = await lp.evaluate(() => {
    const splash = document.querySelector('[data-testid="auris-splash"]');
    const arc = document.querySelector('.launch-arc-outer');
    return {
      splashPresent: !!splash,
      splashCanvases: splash ? splash.querySelectorAll('canvas').length : -1,
      letters: document.querySelectorAll('.launch-letter').length,
      arcDashoffset: arc ? getComputedStyle(arc).strokeDashoffset : null,
      arcAnimation: arc ? getComputedStyle(arc).animationName : null,
    };
  });
  report.launch.midLight = mid;
  report.screenshots.push(await shot(lp, 'launch-mid-light-1440.png', false));
  report.launch.lightMs = await splashGoneAt(lp, t0 - 350);
  await lp.waitForTimeout(350);
  report.screenshots.push(await shot(lp, 'launch-end-welcome-light-1440.png'));
  await videoCtx.close();
  {
    const { readdirSync, renameSync, statSync } = await import('node:fs');
    const webm = readdirSync(EVIDENCE)
      .filter((f) => f.endsWith('.webm') && !f.startsWith('._'))
      .sort((a, b) => statSync(resolve(EVIDENCE, b)).size - statSync(resolve(EVIDENCE, a)).size)[0];
    if (webm) {
      renameSync(resolve(EVIDENCE, webm), resolve(EVIDENCE, 'launch-light.webm'));
      // Genuine mid-animation frames from the recorded launch video.
      for (const [ss, name] of [['0.5', 'launch-frame-0500ms.png'], ['1.1', 'launch-frame-1100ms.png']]) {
        try {
          execFileSync('ffmpeg', ['-y', '-ss', ss, '-i', resolve(EVIDENCE, 'launch-light.webm'), '-frames:v', '1', resolve(EVIDENCE, name)], { stdio: 'ignore' });
          report.screenshots.push(name);
        } catch { /* ffmpeg optional; page screenshots still captured */ }
      }
    }
  }

  console.log('MOTION step: dark+sweep');
  // ---- 2. Dark launch frames + theme Sweep mid-frame ----
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.consoleErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('auris-theme', 'dark'));
  await page.goto(`${APP_ORIGIN}/#student/welcome`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="auris-splash"]', { timeout: 8000 });
  const tDark = Date.now();
  await page.waitForTimeout(350);
  report.screenshots.push(await shot(page, 'launch-mid-dark-390.png', false));
  report.launch.darkMs = await splashGoneAt(page, tDark - 350);
  await page.waitForTimeout(300);
  report.screenshots.push(await shot(page, 'welcome-dark-390.png'));

  // Theme Sweep: click header toggle, capture mid-band, verify flip+persist.
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.waitForTimeout(650);
  report.screenshots.push(await shot(page, 'theme-sweep-mid-390.png', false));
  await page.waitForTimeout(4200);
  report.states.themeAfterSweep = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-theme'),
    stored: localStorage.getItem('auris-theme'),
  }));
  report.screenshots.push(await shot(page, 'welcome-light-390-after-sweep.png'));

  console.log('MOTION step: reduced');
  // ---- 3. Reduced motion: static immediate splash ----
  const rctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const rp = await rctx.newPage();
  await rp.addInitScript(() => localStorage.setItem('auris-theme', 'light'));
  await rp.goto(`${APP_ORIGIN}/#student/welcome`, { waitUntil: 'domcontentloaded' });
  await rp.waitForSelector('[data-testid="auris-splash"]', { timeout: 8000 });
  const tRed = Date.now();
  report.states.reducedMid = await rp.evaluate(() => ({
    isStatic: !!document.querySelector('.auris-launch.is-static'),
    splashPresent: !!document.querySelector('[data-testid="auris-splash"]'),
  }));
  report.screenshots.push(await shot(rp, 'launch-reduced-motion-390.png', false));
  report.launch.reducedMs = await splashGoneAt(rp, tRed);
  await rctx.close();

  // Keyboard skip: Escape dismisses splash immediately.
  await page.reload({ waitUntil: 'domcontentloaded' });
  report.launch.escapeSkipMs = await splashDuration(page, async () => {
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
  });
  await page.waitForTimeout(400);

  // ---- 4. Sizes + navigation page-enter ----
  for (const w of [320, 360, 1280, 1920]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${APP_ORIGIN}/#student/welcome`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1600);
    report.screenshots.push(await shot(page, `welcome-light-${w}.png`));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${APP_ORIGIN}/#student/today`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  // Measure page-enter animation on a fresh navigation.
  await page.getByRole('link', { name: 'Story Library' }).click();
  await page.waitForTimeout(60);
  report.states.pageEnter = await page.evaluate(() => {
    const cs = getComputedStyle(document.querySelector('main'));
    return { animationName: cs.animationName, animationDuration: cs.animationDuration };
  });
  await page.waitForTimeout(1500);
  report.screenshots.push(await shot(page, 'navigation-stories-signedout-390.png'));

  console.log('MOTION step: sign-in');
  // ---- 5. Sign in (real UI) ----
  await page.goto(`${APP_ORIGIN}/#student/sign-in`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.getByLabel('Username').fill('motion_student');
  await page.getByLabel('Password').fill(pw);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Today', { timeout: 20000 });

  console.log('MOTION step: rewrite');
  // ---- 6. Rewrite: ready -> analysing -> success (real Qwen) ----
  await page.goto(`${APP_ORIGIN}/#student/rewrite`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await expect(page.getByText(/AI ready/)).toBeVisible({ timeout: 120000 });
  report.states.modelReadyLabel = await page.locator('.auris-readiness p').first().innerText();
  const draft = page.locator('textarea');
  await draft.fill('Return my notes, you idiot!');
  await page.getByRole('button', { name: 'Check locally' }).click();
  await page.waitForTimeout(700);
  report.states.thoughtAnalysing = await page.evaluate(() => ({
    cls: document.querySelector('.auris-thought-line')?.getAttribute('class'),
    textKept: document.querySelector('textarea')?.value,
    status: document.querySelector('[role="status"]')?.textContent?.trim().slice(0, 60),
  }));
  report.screenshots.push(await shot(page, 'rewrite-analysing-390.png'));
  await expect(page.getByText(/Local AI · insult/)).toBeVisible({ timeout: 60000 });
  await page.waitForTimeout(1400);
  report.states.thoughtSuccess = await page.evaluate(() => ({
    cls: document.querySelector('.auris-thought-line')?.getAttribute('class'),
    textKept: document.querySelector('textarea')?.value,
  }));
  report.screenshots.push(await shot(page, 'rewrite-success-390.png'));

  // ---- 7. Rewrite failure: genuine request failure, no success motion ----
  await page.route('**/v1/analyze', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Model unavailable (test).' }) }),
  );
  await draft.fill('Another draft that should fail');
  await page.getByRole('button', { name: 'Check locally' }).click();
  await expect(page.getByText(/Model unavailable/)).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(400);
  report.states.thoughtError = await page.evaluate(() => ({
    cls: document.querySelector('.auris-thought-line')?.getAttribute('class'),
  }));
  report.screenshots.push(await shot(page, 'rewrite-error-390.png'));
  await page.unroute('**/v1/analyze');

  // ---- 8. Rewrite cancel ----
  await draft.fill('Cancel this draft check please');
  await page.getByRole('button', { name: 'Check locally' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Cancel check' }).click();
  await expect(page.getByText(/Check cancelled/)).toBeVisible({ timeout: 10000 });
  report.states.thoughtCancelled = await page.evaluate(() => ({
    cls: document.querySelector('.auris-thought-line')?.getAttribute('class'),
  }));

  console.log('MOTION step: stories');
  // ---- 9. Stories: pending flow art -> real generation -> Sweep reveal ----
  await page.goto(`${APP_ORIGIN}/#student/stories`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await expect(page.getByText(/AI ready/)).toBeVisible({ timeout: 120000 });
  await page.getByRole('combobox', { name: 'Story topic' }).click();
  await page.getByRole('option', { name: /Checking before forwarding/ }).click();
  await page.getByRole('button', { name: 'Create story' }).click();
  await page.waitForSelector('.auris-story-pending', { timeout: 10000 });
  await page.waitForTimeout(900);
  report.states.storyPending = await page.evaluate(() => ({
    flowLines: document.querySelectorAll('.story-flow-line').length,
    previousReaderKept: !!document.querySelector('[aria-label="Story reader"]'),
  }));
  report.screenshots.push(await shot(page, 'story-generating-390.png'));
  await expect(page.getByRole('button', { name: 'Start reading' })).toBeVisible({ timeout: 180000 });
  await page.waitForTimeout(1200);
  report.states.storyRevealed = await page.evaluate(() => ({
    reader: !!document.querySelector('[aria-label="Story reader"]'),
    heading: document.querySelector('[aria-label="Story reader"] h2')?.textContent,
  }));
  report.screenshots.push(await shot(page, 'story-revealed-390.png'));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.waitForTimeout(700);
  report.screenshots.push(await shot(page, 'story-chapter-1-390.png'));

  console.log('MOTION step: family+insights');
  // ---- 10. Family pairing arcs (seeded genuine link) ----
  await page.goto(`${APP_ORIGIN}/#student/link`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  report.states.familyArcs = await page.evaluate(() => ({
    connected: !!document.querySelector('.auris-connect-arcs.is-connected'),
    plural: document.querySelectorAll('.auris-connect-arcs').length,
  }));
  report.screenshots.push(await shot(page, 'family-connected-390.png'));

  // ---- 11. Insights chart entrance (real seeded counts) ----
  await page.goto(`${APP_ORIGIN}/#student/insights`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);
  report.states.chart = await page.evaluate(() => {
    const bars = [...document.querySelectorAll('.auris-bar')].map((b) => ({
      h: b.style.height,
      anim: getComputedStyle(b).animationName,
    }));
    return { bars: bars.slice(0, 4), overflow: document.documentElement.scrollWidth - innerWidth };
  });
  report.screenshots.push(await shot(page, 'insights-chart-390.png'));

  // ---- 12. Keyboard: heading focus after navigation ----
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  report.states.afterTab = await page.evaluate(() => document.activeElement?.tagName);

  for (const f of ['launch.lightMs', 'launch.darkMs', 'launch.reducedMs', 'launch.escapeSkipMs']) {
    const v = f.split('.').reduce((o, k) => o[k], report);
    if (!(v > 0)) throw new Error(`missing metric ${f}`);
  }
  if (!report.states.thoughtAnalysing.cls?.includes('thought-analysing')) throw new Error('analysing phase not observed');
  if (!report.states.thoughtSuccess.cls?.includes('thought-success')) throw new Error('success phase not observed');
  if (!report.states.thoughtError.cls?.includes('thought-error')) throw new Error('error phase not observed');
  if (!report.states.thoughtCancelled.cls?.includes('thought-cancelled')) throw new Error('cancelled phase not observed');
  if (!report.states.storyPending.flowLines) throw new Error('story pending art missing');
  if (!report.states.familyArcs.connected) throw new Error('family connected arcs missing');
  if (report.launch.lightMs > 4500) throw new Error(`launch too slow: ${report.launch.lightMs}ms`);
  if (report.launch.reducedMs > 4500) throw new Error(`reduced launch too slow: ${report.launch.reducedMs}ms`);

  console.log('MOTION PASS', JSON.stringify({
    launch: report.launch,
    states: report.states,
    screenshots: report.screenshots.length,
    consoleErrors: report.consoleErrors,
  }, null, 2));
} catch (e) {
  report.error = String(e?.stack || e);
  console.error('MOTION FAIL', e);
  process.exitCode = 1;
} finally {
  writeFileSync(resolve(EVIDENCE, 'metrics.json'), JSON.stringify(report, null, 2));
  try { await browser?.close(); } catch {}
  hub.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 800));
  process.exit(process.exitCode || 0);
}
