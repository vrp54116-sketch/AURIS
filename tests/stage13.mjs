// Stage 13: Premium visual QA, computed-token parity, responsive/platform matrix,
// WebGL/reduced-motion/offline fallbacks, and real interaction benchmarks.
// Uses isolated disposable test Hub + synthetic accounts only; screenshots and
// measurements are saved to docs/evidence/13/.
import { chromium, expect } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomBytes } from 'node:crypto';

import { once } from 'node:events';

const EVIDENCE = resolve('docs/evidence/13');
rmSync(EVIDENCE, { recursive: true, force: true });
mkdirSync(EVIDENCE, { recursive: true });

const HUB_ORIGIN = 'http://127.0.0.1:48731';
const APP_ORIGIN = 'http://127.0.0.1:4173';
const LAB_ORIGIN = 'http://127.0.0.1:5174';

async function waitForUrl(url, timeoutMs = 20000) {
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

const hub = spawn('.venv/bin/python', ['-m', 'tests.bridge_server'], {
  cwd: 'backend',
  env: { ...process.env, AURIS_TEST_LAB: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});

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

async function auditLayout(page, label) {
  const result = await page.evaluate(() => {
    const issues = [];
    const overflow = document.documentElement.scrollWidth - window.innerWidth;
    if (overflow > 0) issues.push(`horizontal_overflow:${overflow}`);

    const els = document.querySelectorAll(
      'main a,header a,button,input,select,textarea,[role=radio],[role=switch],[role=slider],[role=combobox]',
    );
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      if (r.left < -1 || r.right > window.innerWidth + 1) {
        issues.push(`clip_x:${el.tagName}.${el.className}(${Math.round(r.left)}..${Math.round(r.right)}/${window.innerWidth})`);
      }
      if (el.matches('a,button,[role=radio],[role=switch],select,[role=combobox]')) {
        if (r.height < 43.5 || r.width < 43.5) {
          issues.push(`small_target:${el.tagName}:${Math.round(r.width)}x${Math.round(r.height)} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 28)}"`);
        }
      }
      if (el.matches('input[type=checkbox]')) {
        // Checkbox inside .agreement has ::after(-11px) on a 22px box = 44x44 hit target
        const after = getComputedStyle(el, '::after');
        const labelRect = el.closest('label')?.getBoundingClientRect();
        if (r.width < 20 || (after.content === 'none' && (!labelRect || labelRect.height < 43.5))) {
          issues.push(`small_checkbox:${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
    }
    return issues;
  });
  if (result.length) {
    throw new Error(`Layout/a11y failure at [${label}]: ${result.join('; ')}`);
  }
}

async function measureRafFrames(page, actionFn) {
  await page.evaluate(() => {
    window.__rafStamps = [];
    window.__rafStop = false;
    const tick = (t) => {
      window.__rafStamps.push(t);
      if (!window.__rafStop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const t0 = Date.now();
  await actionFn();
  const wallMs = Date.now() - t0;
  const stamps = await page.evaluate(() => {
    window.__rafStop = true;
    return window.__rafStamps;
  });
  const deltas = [];
  for (let i = 1; i < stamps.length; i++) deltas.push(stamps[i] - stamps[i - 1]);
  deltas.sort((a, b) => a - b);
  const avg = deltas.length ? deltas.reduce((s, x) => s + x, 0) / deltas.length : 0;
  const p95 = deltas.length ? deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * 0.95))] : 0;
  const max = deltas.length ? deltas[deltas.length - 1] : 0;
  return {
    wallMs,
    frameCount: stamps.length,
    avgFrameMs: Number(avg.toFixed(2)),
    p95FrameMs: Number(p95.toFixed(2)),
    maxFrameMs: Number(max.toFixed(2)),
    approxFps: avg > 0 ? Number((1000 / avg).toFixed(1)) : 0,
  };
}

let browser;
let extCtx;
const report = {
  generatedAt: new Date().toISOString(),
  platform: {
    os: process.platform,
    arch: process.arch,
    browser: 'Chromium (Playwright SwiftShader WebGL2)',
    nativeWebViewTested: false,
    note: 'WKWebView and Android WebView runtime rendering require native hardware/device verification outside headless Chromium.',
  },
  verbatimUiDiffClean: false,
  tokenParity: { lightDiffs: [], darkDiffs: [] },
  benchmarks: {},
  leaksAndContext: {},
  routesChecked: 0,
  consoleErrors: [],
  screenshots: [],
};

try {
  // 0. Verify verbatim Liquid Glass files
  execFileSync('diff', [
    '-rq',
    '-x',
    '._*',
    'references/liquid-glass/src/components/liquid-glass',
    'packages/ui/src/components/liquid-glass',
  ]);
  report.verbatimUiDiffClean = true;

  await Promise.race([
    once(hub.stdout, 'data'),
    once(hub, 'exit').then(() => { throw new Error('Test Hub unavailable'); }),
  ]);
  await Promise.all([
    waitForUrl(`${HUB_ORIGIN}/health`),
    waitForUrl(APP_ORIGIN),
    waitForUrl(`${LAB_ORIGIN}/chat-lab/`),
  ]);

  // Seed synthetic accounts, consented aggregates, family link, and a saved synthetic story
  const pw = randomBytes(16).toString('hex');
  const stu = await api(null, 'register', {
    username: 's13_student', role: 'student', password: pw, grade: '7', consent: true,
  });
  const par = await api(null, 'register', {
    username: 's13_guardian', role: 'parent', password: pw, consent: true,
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

  await api(stu.token, 'stories', {
    story: {
      theme: 'respectful disagreement',
      language: 'en',
      title: 'A Calm Reply in Group Chat',
      introduction: 'Riya and Kabir disagree on the science poster layout.',
      scenes: [
        {
          text: 'Kabir writes a sharp reply in the group thread about the colors.',
          choices: [
            { id: 's1ca', text: 'Ask what part feels unclear', consequence: 'Kabir explains his idea calmly.' },
            { id: 's1cb', text: 'Snap back at Kabir', consequence: 'Both feel upset and stop working.' },
          ],
        },
        {
          text: 'The science poster deadline is tomorrow afternoon.',
          choices: [
            { id: 's2ca', text: 'Split the poster sections', consequence: 'Both contribute and finish on time.' },
            { id: 's2cb', text: 'Ignore the thread', consequence: 'The poster stays unfinished.' },
          ],
        },
        {
          text: 'Next morning before class starts in the hallway.',
          choices: [
            { id: 's3ca', text: 'Review the draft together', consequence: 'You spot a missing label early.' },
            { id: 's3cb', text: 'Turn it in without checking', consequence: 'A section title is missing.' },
          ],
        },
      ],
      reflection: 'Asking a specific question keeps teamwork moving.',
      next_step: 'Name one thing you agree on before suggesting a change.',
    },
    choices: [{ id: 's1ca', consequence_shown: true }],
    completed: false,
  });

  browser = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });

  // 1. Token parity + WebGL context/ResizeObserver tracker
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  let allowExpected503 = false;
  page.on('pageerror', (e) => consoleErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const txt = m.text();
      if (allowExpected503 && txt.includes('status of 503')) return;
      consoleErrors.push(txt);
    }
  });

  await page.addInitScript(() => {
    window.__aurisAudit = {
      webgl2Created: 0,
      webglSweepCreated: 0,
      lostContexts: 0,
      roCreated: 0,
      roDisconnected: 0,
    };
    const origGet = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const ctx = origGet.apply(this, [type, ...args]);
      if (ctx && (type === 'webgl2' || type === 'webgl')) {
        if (type === 'webgl2') window.__aurisAudit.webgl2Created++;
        else window.__aurisAudit.webglSweepCreated++;
        const origExt = ctx.getExtension.bind(ctx);
        ctx.getExtension = function (name) {
          const ext = origExt(name);
          if (name === 'WEBGL_lose_context' && ext) {
            const origLose = ext.loseContext.bind(ext);
            ext.loseContext = function () {
              window.__aurisAudit.lostContexts++;
              return origLose();
            };
          }
          return ext;
        };
      }
      return ctx;
    };
    const OrigRO = window.ResizeObserver;
    window.ResizeObserver = class extends OrigRO {
      constructor(cb) {
        super(cb);
        window.__aurisAudit.roCreated++;
      }
      disconnect() {
        window.__aurisAudit.roDisconnected++;
        super.disconnect();
      }
    };
  });

  const refTokens = JSON.parse(
    readFileSync('docs/evidence/02/reference/measured-tokens.json', 'utf8'),
  );
  for (const theme of ['light', 'dark']) {
    await page.goto(`${APP_ORIGIN}/#student/welcome`, { waitUntil: 'networkidle' });
    await page.evaluate((t) => localStorage.setItem('auris-theme', t), theme);
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);

    const ref = theme === 'light' ? refTokens.lightDocs : refTokens.darkDocs;
    const measured = await page.evaluate((keys) => {
      const cs = getComputedStyle(document.documentElement);
      const probe = document.createElement('div');
      document.body.appendChild(probe);
      const resolved = {};
      const raw = {};
      for (const k of keys) {
        raw[k] = cs.getPropertyValue(k).trim();
        if (k.startsWith('--') && !k.startsWith('--font') && !k.startsWith('--text') && !k.startsWith('--ease')) {
          probe.style.color = `var(${k})`;
          resolved[k] = getComputedStyle(probe).color;
        }
      }
      probe.remove();
      return { raw, resolved };
    }, Object.keys(ref.vars));

    const diffs = [];
    for (const [k, v] of Object.entries(ref.resolved || {})) {
      if (measured.resolved[k] !== v) {
        diffs.push({ token: k, upstream: v, auris: measured.resolved[k] });
      }
    }
    for (const k of ['--font-sans', '--font-display', '--font-mono', '--text-micro', '--text-caption', '--text-ui', '--text-body-sm', '--text-body', '--text-lead', '--text-title', '--ease-out', '--ease-in-out', '--ease-drawer', '--ease-css']) {
      if (!measured.raw[k]) {
        diffs.push({ token: k, upstream: ref.vars[k], auris: '(missing)' });
      }
    }
    report.tokenParity[`${theme}Diffs`] = diffs;
    expect(diffs).toEqual([]);
  }
  writeFileSync(join(EVIDENCE, 'tokens-comparison.json'), JSON.stringify(report.tokenParity, null, 2));

  const snap = async (name, fullPage = true) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const p = join(EVIDENCE, `${name}.png`);
    await page.screenshot({ path: p, fullPage });
    report.screenshots.push(`${name}.png`);
  };

  // 2. Benchmark Theme Sweep + Onboarding + Nav + Focus rings
  await page.evaluate(() => localStorage.setItem('auris-theme', 'light'));
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await snap('welcome-1440-light');
  await auditLayout(page, 'welcome-1440-light');

  const sweepToDark = await measureRafFrames(page, async () => {
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('body > canvas')).toHaveCount(0, { timeout: 10000 });
  });
  await snap('welcome-1440-dark');
  const sweepToLight = await measureRafFrames(page, async () => {
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('body > canvas')).toHaveCount(0, { timeout: 10000 });
  });
  report.benchmarks.themeSweep = { toDark: sweepToDark, toLight: sweepToLight };

  // Onboarding signed-out tour + keyboard focus ring check
  const tOnb = Date.now();
  await page.getByRole('link', { name: 'Create local account', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Create local account');
  await page.getByRole('link', { name: 'Review consent', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Your privacy choices');
  await page.getByRole('switch', { name: /read these choices/i }).click();
  await page.getByRole('link', { name: 'Review family linking', exact: true }).click();
  await page.getByRole('link', { name: 'Skip for now', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Connect Chrome');
  await page.getByRole('button', { name: 'Continue without extension' }).click();
  await expect(page.locator('h1')).toHaveText('Today');
  report.benchmarks.onboardingMs = Date.now() - tOnb;

  // Focus ring verification on keyboard Tab
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const focusCheck = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle };
  });
  expect(focusCheck?.outlineStyle).not.toBe('none');
  report.benchmarks.focusRing = focusCheck;

  // 3. Sign in as Student -> inspect all widths, portrait/landscape, resize, IME, 200% zoom, and light/dark screens
  await page.goto(`${APP_ORIGIN}/#student/sign-in`, { waitUntil: 'networkidle' });
  await snap('signin-1440-light');
  await page.getByLabel('Username').fill('s13_student');
  await page.getByLabel('Password').fill(pw);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Today');

  // Breakpoint matrix on Today (both themes) + Mac resize test
  const widths = [
    [320, 640, '320'],
    [360, 800, '360'],
    [390, 844, '390'],
    [768, 1024, '768'],
    [1024, 768, '1024'],
    [1280, 800, '1280'],
    [1366, 768, '1366'],
    [1440, 900, '1440'],
    [1920, 1080, '1920'],
    [568, 320, '568x320-landscape'],
    [844, 390, '844x390-landscape'],
  ];
  async function setThemeInPlace(p, theme) {
    const cur = await p.locator('html').getAttribute('data-theme');
    if (cur !== theme) {
      await p.getByRole('button', { name: `Switch to ${theme} theme` }).click();
      await expect(p.locator('html')).toHaveAttribute('data-theme', theme);
      await p.waitForFunction(
        () =>
          [...document.querySelectorAll('body > canvas')].filter(
            (c) => getComputedStyle(c).visibility !== 'hidden',
          ).length === 0,
        { timeout: 10000 },
      );
    }
  }

  for (const theme of ['light', 'dark']) {
    await setThemeInPlace(page, theme);
    for (const [w, h, tag] of widths) {
      await page.setViewportSize({ width: w, height: h });
      await auditLayout(page, `today-${tag}-${theme}`);
      if (w >= 1024) {
        const railGap = await page.evaluate(() => {
          const r = document.querySelector('.rail')?.getBoundingClientRect();
          const m = document.querySelector('main')?.getBoundingClientRect();
          return r && m ? Math.round(m.left - r.right) : 0;
        });
        expect(railGap, `Sidebar-to-main gap at ${tag}`).toBeLessThanOrEqual(48);
      }
      report.routesChecked++;
      if (['320', '390', '768', '1024', '1280', '1366', '1440', '1920', '568x320-landscape', '844x390-landscape'].includes(tag)) {
        await snap(`today-${tag}-${theme}`, false);
      }
    }
  }

  // Mac resize continuous check (1440 -> 700 -> 360 -> 1100)
  for (const [w, h] of [[1440, 900], [700, 600], [360, 640], [1100, 760]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(120);
    await auditLayout(page, `resize-${w}x${h}`);
  }

  // 200% zoom at 1280x800
  await page.setViewportSize({ width: 1280, height: 800 });
  await setThemeInPlace(page, 'light');
  await page.evaluate(() => {
    document.documentElement.style.zoom = '200%';
  });
  await page.waitForTimeout(200);
  await auditLayout(page, 'today-zoom-200');
  await snap('today-zoom-200', false);
  await page.evaluate(() => {
    document.documentElement.style.zoom = '100%';
  });

  // 4. All signed-in Student screens in Light & Dark (1440 + 320/390) + live interactions
  const screens = [
    ['rewrite', 1440, 900, 'rewrite-1440'],
    ['rewrite', 390, 420, 'rewrite-390x420-ime'],
    ['stories', 1440, 900, 'stories-1440'],
    ['stories', 320, 640, 'stories-320'],
    ['insights', 1440, 900, 'insights-1440'],
    ['insights', 320, 640, 'insights-320'],
    ['connections', 1440, 900, 'connections-1440'],
    ['protection', 390, 844, 'chrome-390'],
    ['settings', 1440, 900, 'settings-1440'],
    ['link', 390, 844, 'student-family-390'],
    ['diagnostics', 1440, 900, 'diagnostics-1440'],
  ];

  for (const theme of ['light', 'dark']) {
    await setThemeInPlace(page, theme);
    for (const [route, w, h, name] of screens) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`${APP_ORIGIN}/#student/${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(450);
      await auditLayout(page, `${name}-${theme}`);
      report.routesChecked++;
      await snap(`${name}-${theme}`);
    }
  }

  // 5. Connection action benchmark + double-click deduplication check
  await page.setViewportSize({ width: 1440, height: 900 });
  await setThemeInPlace(page, 'light');
  await page.goto(`${APP_ORIGIN}/#student/protection`, { waitUntil: 'networkidle' });
  let bridgeCodeCalls = 0;
  page.on('request', (req) => {
    if (req.url().endsWith('/v1/bridge/code') && req.method() === 'POST') bridgeCodeCalls++;
  });
  const tConn = Date.now();
  const connBtn = page.getByRole('button', { name: 'Connect extension' });
  await connBtn.click();
  // Attempt a second immediate click while pending — must not fire a duplicate POST
  await connBtn.click({ force: true }).catch(() => {});
  await expect(page.getByTestId('pairing-code')).toBeVisible({ timeout: 10000 });
  report.benchmarks.connectionAction = {
    ms: Date.now() - tConn,
    codeRequestsSent: bridgeCodeCalls,
  };
  expect(bridgeCodeCalls).toBe(1);

  // 6. Real local Qwen Rewrite + Clear draft dialog + Story generation error & success + delete
  await page.goto(`${APP_ORIGIN}/#student/rewrite`, { waitUntil: 'networkidle' });
  await expect(page.getByText(/AI ready/)).toBeVisible({ timeout: 25000 });
  await page.locator('textarea').fill('Return my notes right now, idiot!');
  const tRew = Date.now();
  await page.getByRole('button', { name: 'Check locally' }).click();
  await expect(page.getByText(/Local AI ·/)).toBeVisible({ timeout: 25000 });
  report.benchmarks.rewriteMs = Date.now() - tRew;
  await snap('rewrite-result-1440-light');

  // Test Story error/cancel transition (aborting in-flight keeps previous story & surfaces message)
  await page.goto(`${APP_ORIGIN}/#student/stories`, { waitUntil: 'networkidle' });
  await expect(page.getByText(/AI ready/)).toBeVisible({ timeout: 25000 });
  // Open saved story first so we verify previous story stays visible on failed/cancelled create
  await page.getByRole('button', { name: /^(Read|Resume)$/ }).first().click();
  await expect(page.getByLabel('Story reader').getByRole('heading', { name: 'A Calm Reply in Group Chat' })).toBeVisible();
  allowExpected503 = true;
  await page.route('**/v1/stories/generate', async (route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Simulated model error for Stage 13 error-state verification.' }),
    });
  });
  const createBtn = page.getByRole('button', { name: 'Create story' });
  await createBtn.click();
  await expect(page.locator('p[role="alert"]').filter({ hasText: 'Simulated model error' })).toBeVisible();
  await expect(page.getByLabel('Story reader').getByRole('heading', { name: 'A Calm Reply in Group Chat' })).toBeVisible();
  await expect(createBtn).toBeEnabled(); // Not stuck pending!
  await snap('stories-error-1440-light');
  await page.unroute('**/v1/stories/generate');
  allowExpected503 = false;
  report.benchmarks.storyErrorRecovered = true;

  // Real local Qwen story generation success + sweep reveal + open reader Scene 1
  const tStory = Date.now();
  await createBtn.click();
  await expect(page.locator('button[data-glass-host][aria-busy="true"]')).toHaveCount(1, { timeout: 5000 });
  await expect(page.locator('button[data-glass-host][aria-busy="true"]')).toHaveCount(0, { timeout: 120000 });
  report.benchmarks.storyGenerateMs = Date.now() - tStory;
  // Wait for Create story's sweep/gather overlay canvases to finish cleaning up before interacting
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('body > canvas')].filter(
        (c) => getComputedStyle(c).visibility !== 'hidden',
      ).length === 0,
    { timeout: 10000 },
  );
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByText(/Part 1 of 3|Chapter 1 of 3/).first()).toBeVisible({ timeout: 10000 });
  await snap('stories-reader-1440-light');
  await setThemeInPlace(page, 'dark');
  await snap('stories-reader-1440-dark');

  // Verify WebGL context count & ResizeObserver balance before closing context
  await page.waitForTimeout(500);
  const beforeSweepNav = await page.evaluate(() => window.__aurisAudit.webgl2Created - window.__aurisAudit.lostContexts);
  for (const r of ['today', 'rewrite', 'insights', 'connections', 'settings', 'stories']) {
    await page.goto(`${APP_ORIGIN}/#student/${r}`, { waitUntil: 'networkidle' });
  }
  await page.waitForTimeout(500);
  // Idle GPU & rAF quiescence probe on Today (dismiss splash, settle 900ms -> measure 1000ms idle)
  await page.goto(`${APP_ORIGIN}/#student/today`, { waitUntil: 'networkidle' });
  await page.locator('[data-testid="auris-splash"]').click().catch(() => {});
  await page.waitForTimeout(1000);
  const idleGpu = await page.evaluate(
    () =>
      new Promise((res) => {
        let rafCount = 0;
        let glDraws = 0;
        const origRaf = window.requestAnimationFrame;
        const origDrawA = WebGL2RenderingContext.prototype.drawArrays;
        const origDrawE = WebGL2RenderingContext.prototype.drawElements;
        window.requestAnimationFrame = function (cb) {
          rafCount++;
          return origRaf.call(window, cb);
        };
        WebGL2RenderingContext.prototype.drawArrays = function (...a) {
          glDraws++;
          return origDrawA.apply(this, a);
        };
        WebGL2RenderingContext.prototype.drawElements = function (...a) {
          glDraws++;
          return origDrawE.apply(this, a);
        };
        setTimeout(() => {
          window.requestAnimationFrame = origRaf;
          WebGL2RenderingContext.prototype.drawArrays = origDrawA;
          WebGL2RenderingContext.prototype.drawElements = origDrawE;
          res({ idleRafCalls1s: rafCount, idleWebGLDraws1s: glDraws });
        }, 1000);
      }),
  );
  const auditStats = await page.evaluate(() => ({
    ...window.__aurisAudit,
    activePersistentWebGL2: window.__aurisAudit.webgl2Created - window.__aurisAudit.lostContexts,
    bodySweepCanvasesRemaining: [...document.querySelectorAll('body > canvas')].filter(
      (c) => getComputedStyle(c).visibility !== 'hidden',
    ).length,
  }));
  report.leaksAndContext = {
    activePersistentWebGL2: auditStats.activePersistentWebGL2,
    webgl2Created: auditStats.webgl2Created,
    lostContexts: auditStats.lostContexts,
    resizeObserversCreated: auditStats.roCreated,
    resizeObserversDisconnected: auditStats.roDisconnected,
    bodySweepCanvasesRemaining: auditStats.bodySweepCanvasesRemaining,
    ...idleGpu,
    newContextsAcrossSixRouteChanges: auditStats.activePersistentWebGL2 - beforeSweepNav,
    maxExpectedSharedWebGL2: 4,
    note: 'Upstream shared singletons: GlassLayer engine (1) + controls runtime (1) + gather (1) + wave-renderer (1) = <= 4 max; 0 new contexts created across route transitions.',
  };
  expect(auditStats.activePersistentWebGL2).toBeLessThanOrEqual(4);
  expect(auditStats.activePersistentWebGL2 - beforeSweepNav).toBe(0);
  expect(auditStats.bodySweepCanvasesRemaining).toBe(0);
  expect(idleGpu.idleWebGLDraws1s).toBe(0);

  // 7. Parent Family Space (Light & Dark, 1440 & 390)
  const parCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const parPage = await parCtx.newPage();
  parPage.on('pageerror', (e) => consoleErrors.push(e.message));
  await parPage.goto(`${APP_ORIGIN}/#parent/sign-in`, { waitUntil: 'networkidle' });
  await parPage.getByLabel('Username').fill('s13_guardian');
  await parPage.getByLabel('Password').fill(pw);
  await parPage.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(parPage.locator('h1')).toHaveText('Family Space');
  await expect(parPage.getByText(/Recorded events/).first()).toBeVisible({ timeout: 15000 });
  for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
    await parPage.setViewportSize({ width: w, height: h });
    for (const theme of ['light', 'dark']) {
      await setThemeInPlace(parPage, theme);
      await parPage.waitForTimeout(400);
      await auditLayout(parPage, `family-${tag}-${theme}`);
      await parPage.screenshot({ path: join(EVIDENCE, `family-${tag}-${theme}.png`), fullPage: true });
      report.screenshots.push(`family-${tag}-${theme}.png`);
    }
  }
  await parCtx.close();

  // 8. WebGL2 Unavailable CSS Fallback + Reduced Motion (Consent + Settings + Connections)
  for (const theme of ['light', 'dark']) {
    const fbCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const fbPage = await fbCtx.newPage();
    await fbPage.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
        return orig.apply(this, [type, ...args]);
      };
    });
    await fbPage.goto(`${APP_ORIGIN}/#student/settings`, { waitUntil: 'networkidle' });
    await fbPage.evaluate((t) => localStorage.setItem('auris-theme', t), theme);
    await fbPage.reload({ waitUntil: 'networkidle' });
    await expect(fbPage.locator('[data-auris-switch-fallback="css"]')).toBeVisible();
    await fbPage.screenshot({ path: join(EVIDENCE, `settings-390-webgl-fallback-${theme}.png`), fullPage: true });
    report.screenshots.push(`settings-390-webgl-fallback-${theme}.png`);
    if (theme === 'light') {
      // Test toggling fallback switch updates theme immediately under reduced motion
      await fbPage.getByRole('switch', { name: 'Dark mode' }).click();
      await expect(fbPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    }
    await fbCtx.close();
  }

  // 9. Chat Lab & Chrome Bridge Popup (Light & Dark)
  const extDir = resolve('apps/auris-bridge/.output/chrome-mv3');
  extCtx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--load-extension=${extDir}`],
  });
  const labPage = await extCtx.newPage();
  await labPage.setViewportSize({ width: 1440, height: 900 });
  for (const theme of ['light', 'dark']) {
    await labPage.emulateMedia({ colorScheme: theme });
    await labPage.goto(`${LAB_ORIGIN}/chat-lab/`, { waitUntil: 'networkidle' });
    await labPage.screenshot({ path: join(EVIDENCE, `chat-lab-1440-${theme}.png`), fullPage: true });
    report.screenshots.push(`chat-lab-1440-${theme}.png`);
  }
  const popPage = await extCtx.newPage();
  for (const theme of ['light', 'dark']) {
    await popPage.emulateMedia({ colorScheme: theme });
    await popPage.goto('chrome-extension://njoigpbnempdikkbjkghnpmoegpffkcp/popup.html', { waitUntil: 'networkidle' });
    await popPage.screenshot({ path: join(EVIDENCE, `bridge-popup-${theme}.png`), fullPage: true });
    report.screenshots.push(`bridge-popup-${theme}.png`);
  }
  await extCtx.close();
  extCtx = null;

  // 10. Offline/Hub-unreachable error state verification (signed-in context, then Hub aborted)
  const offCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const offPage = await offCtx.newPage();
  offPage.on('pageerror', (e) => consoleErrors.push(e.message));
  await offPage.goto(`${APP_ORIGIN}/#student/sign-in`, { waitUntil: 'networkidle' });
  await offPage.getByLabel('Username').fill('s13_student');
  await offPage.getByLabel('Password').fill(pw);
  await offPage.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(offPage.locator('h1')).toHaveText('Today');
  await offPage.route(`${HUB_ORIGIN}/**`, (route) => route.abort('connectionrefused'));
  await offPage.getByRole('radio', { name: 'Insights' }).click();
  await expect(offPage.getByText('Insights unavailable offline')).toBeVisible({ timeout: 15000 });
  for (const theme of ['light', 'dark']) {
    await setThemeInPlace(offPage, theme);
    await offPage.waitForTimeout(300);
    await auditLayout(offPage, `offline-insights-390-${theme}`);
    await offPage.screenshot({ path: join(EVIDENCE, `offline-error-390-${theme}.png`), fullPage: true });
    report.screenshots.push(`offline-error-390-${theme}.png`);
  }
  await offCtx.close();

  report.consoleErrors = consoleErrors;
  expect(consoleErrors).toEqual([]);
  await ctx.close();
  writeFileSync(join(EVIDENCE, 'metrics.json'), JSON.stringify(report, null, 2));
  console.log('Stage 13 verification PASSED:', {
    routesChecked: report.routesChecked,
    screenshots: report.screenshots.length,
    activePersistentWebGL2: report.leaksAndContext.activePersistentWebGL2,
    benchmarks: report.benchmarks,
  });
} finally {
  if (extCtx) await extCtx.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
  hub.kill('SIGTERM');
}
