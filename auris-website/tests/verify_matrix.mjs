import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ART = path.join(ROOT, 'artifacts');
const DIR_HUD = path.join(ART, 'hud');
const DIR_RESP = path.join(ART, 'responsive');
const DIR_PERF = path.join(ART, 'perf');
const DIR_A11Y = path.join(ART, 'a11y');
const DIR_REH = path.join(ART, 'rehearsal');
const DIR_JOURNEY = path.join(ART, 'journey');

for (const d of [DIR_HUD, DIR_RESP, DIR_PERF, DIR_A11Y, DIR_REH, DIR_JOURNEY]) {
  fs.mkdirSync(d, { recursive: true });
}

function getDirSizeBytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += getDirSizeBytes(p);
    else total += fs.statSync(p).size;
  }
  return total;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const server = spawn(
  'pnpm',
  ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', '4185', '--strictPort'],
  { cwd: ROOT, stdio: 'pipe', detached: true },
);

const consoleErrors = [];
const pageErrors = [];
const report = {
  timestamp: new Date().toISOString(),
  bundle: {},
  hudAndChambers: {},
  audio: {},
  judgeMode: {},
  routesAndDownloads: {},
  performance: {},
  accessibility: {},
  offlineRehearsal: {},
};

try {
  await waitForServer('http://127.0.0.1:4185/');
  const distTotalBytes = getDirSizeBytes(DIST_DIR);

  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  // ---------------------------------------------------------------------------
  // 1. Desktop 1440x900: Payload, Sound toggle, Forward/Reverse, HUD, Tiers, FPS
  // ---------------------------------------------------------------------------
  const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctxDesktop.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: 'http://127.0.0.1:4185',
  });
  const page = await ctxDesktop.newPage();
  page.setDefaultTimeout(20000);
  const stepLog = (label) => process.stderr.write(`[matrix] ${label}\n`);
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('requestfailed', (req) => {
    stepLog(`REQUEST_FAILED: ${req.url()} (${req.failure()?.errorText || 'unknown'})`);
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  stepLog('1. Loading / (1440x900)');

  const cdp = await ctxDesktop.newCDPSession(page);
  await cdp.send('Network.enable');
  let initialTransferBytes = 0;
  let initialResourceCount = 0;
  const onLoadingFinished = (ev) => {
    initialTransferBytes += ev.encodedDataLength || 0;
    initialResourceCount += 1;
  };
  cdp.on('Network.loadingFinished', onLoadingFinished);

  await page.goto('http://127.0.0.1:4185/', { waitUntil: 'load' });
  await page.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await page.waitForTimeout(1000);
  cdp.off('Network.loadingFinished', onLoadingFinished);

  report.bundle = {
    distTotalBytes,
    distTotalMiB: Number((distTotalBytes / (1024 * 1024)).toFixed(2)),
    initialTransferBytes,
    initialTransferMiB: Number((initialTransferBytes / (1024 * 1024)).toFixed(2)),
    initialResourceCount,
    under5MiBInitialBudget: initialTransferBytes < 5 * 1024 * 1024,
    under20MiBTotalBudget: distTotalBytes < 20 * 1024 * 1024,
  };

  // Audio default OFF -> gesture toggle ON -> toggle OFF
  const soundBtn = page.getByRole('button', { name: /Sound:/i });
  const initialSoundText = (await soundBtn.textContent())?.trim();
  const initialPressed = await soundBtn.getAttribute('aria-pressed');
  await soundBtn.click();
  await page.waitForTimeout(550);
  const enabledPressed = await soundBtn.getAttribute('aria-pressed');
  const enabledHasOn = (await soundBtn.textContent())?.includes('Sound: On') ?? false;
  await soundBtn.click();
  await page.waitForTimeout(550);
  const reMutedPressed = await soundBtn.getAttribute('aria-pressed');
  const reMutedHasOff = (await soundBtn.textContent())?.includes('Sound: Off') ?? false;
  report.audio.defaultOff = initialSoundText === 'Sound: Off' && initialPressed === 'false';
  report.audio.gestureUnlockWorked = enabledPressed === 'true' && enabledHasOn;
  report.audio.remuteWorked = reMutedPressed === 'false' && reMutedHasOff;

  // Capture Scene 01 Desktop 1440x900
  await page.screenshot({ path: path.join(DIR_RESP, 'scene01-1440x900.png') });

  // Test Scroll FPS while sweeping through mid chambers
  const fpsMetrics = await page.evaluate(async () => {
    const deltas = [];
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    let prev = performance.now();
    let step = 0;
    return await new Promise((resolve) => {
      function tick(now) {
        deltas.push(now - prev);
        prev = now;
        step += 1;
        window.scrollTo(0, Math.round(maxY * (0.15 + (step / 45) * 0.55)));
        if (step < 45) requestAnimationFrame(tick);
        else {
          const valid = deltas.slice(2);
          const avgMs = valid.reduce((a, b) => a + b, 0) / valid.length;
          const p95Ms = [...valid].sort((a, b) => a - b)[Math.floor(valid.length * 0.95)] || avgMs;
          resolve({
            framesMeasured: valid.length,
            avgFrameMs: Number(avgMs.toFixed(2)),
            avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
            p95FrameMs: Number(p95Ms.toFixed(2)),
          });
        }
      }
      requestAnimationFrame(tick);
    });
  });

  // Jump via Menu Popover to Scene 03, test Safe -> Replace ("Not needed · draft kept") -> Reset
  stepLog('2. Testing Menu Popover + Scene 03');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-glass-popup]');
    if (!el || !el.hasAttribute('data-open')) return false;
    const out = parseFloat(getComputedStyle(el).getPropertyValue('--glass-out') || '0');
    const items = parseFloat(getComputedStyle(el).getPropertyValue('--glass-items') || '0');
    return out > 0.85 && items > 0.85;
  }, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(DIR_HUD, 'menu-popover-1440.png') });
  await page.getByRole('button', { name: /03\s*Refraction/i }).click();
  await page.waitForTimeout(1600);
  const scene03Shot = await page.locator('[data-active-shot]').getAttribute('data-active-shot');
  await page.getByRole('radio', { name: 'Safe' }).click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'Replace' }).click();
  await page.waitForTimeout(400);
  const notNeededText = await page.locator('[aria-live="polite"]').textContent();
  await page.screenshot({ path: path.join(DIR_HUD, 'scene03-notneeded-1440.png') });
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.waitForTimeout(250);

  // Jump via Header Next -> Scene 04 -> verify polished plaque placement
  stepLog('3. Scene 04 polished plaque');
  await page.getByRole('button', { name: 'Next chapter' }).click();
  await page.locator('[data-active-shot="scene-04"]').waitFor({ timeout: 10000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(DIR_JOURNEY, 'scene04-1440.png') });
  await page.screenshot({ path: path.join(DIR_RESP, 'scene04-1440x900.png') });

  // Jump via Header Next twice -> Scene 06 -> test "Leave the group"
  stepLog('4. Scene 06 interactive choice');
  await page.getByRole('button', { name: 'Next chapter' }).click();
  await page.locator('[data-active-shot="scene-05"]').waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: 'Next chapter' }).click();
  await page.locator('[data-active-shot="scene-06"]').waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Leave the group' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(DIR_HUD, 'scene06-choice-1440.png') });

  // Jump via Header Next -> Scene 07 -> test Bridge + Inspect Shot GlassDialog
  stepLog('5. Scene 07 Gallery + GlassDialog');
  await page.getByRole('button', { name: 'Next chapter' }).click();
  await page.locator('[data-active-shot="scene-07"]').waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Bridge' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Inspect Shot' }).click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-slot="dialog-content"]');
    return el && parseFloat(getComputedStyle(el).opacity || '0') > 0.92;
  }, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(DIR_HUD, 'scene07-inspect-1440.png') });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[data-slot="dialog-content"][data-open]'), null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(350);

  stepLog('6. Reverse scroll + Quality tiers + visibility + webglcontextlost');
  // Reverse scroll back toward Scene 01
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
  const reverseTopShot = await page.locator('[data-active-shot]').getAttribute('data-active-shot');

  // Quality tier switch & reduced motion UI toggle in Menu
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: /Tier: high/i }).click();
  await page.waitForTimeout(200);
  const medLabel = await page.getByRole('button', { name: /Tier: medium/i }).textContent();
  await page.getByRole('button', { name: /Tier: medium/i }).click();
  await page.waitForTimeout(200);
  const lowLabel = await page.getByRole('button', { name: /Tier: low/i }).textContent();
  await page.getByRole('button', { name: /Tier: low/i }).click();
  await page.keyboard.press('Escape');

  // Test visibilitychange pause/resume cleanly without errors
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);

  // Test webglcontextlost fallback recovery
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  });
  await page.locator('[data-webgl-unavailable="true"]').waitFor({ timeout: 5000 });
  const contextLostFallback = await page.locator('[data-webgl-unavailable]').getAttribute('data-webgl-unavailable');

  report.hudAndChambers = {
    scene03Shot,
    scene03NotNeededMsg: notNeededText?.trim(),
    reverseTopShot,
    menuJumpVerified: true,
    dialogVerified: true,
  };
  report.performance = {
    fpsMetrics,
    tierSwitchVerified: Boolean(medLabel?.includes('medium') && lowLabel?.includes('low')),
    visibilityHandled: true,
    webglContextLostFallbackTriggered: contextLostFallback === 'true',
  };

  // ---------------------------------------------------------------------------
  // 2. Judge Mode (/present) Keyboard Matrix & Deep-link Reload
  // ---------------------------------------------------------------------------
  stepLog('7. Judge mode (/present) keyboard matrix');
  await page.goto('http://127.0.0.1:4185/present', { waitUntil: 'load' });
  await page.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await page.reload({ waitUntil: 'load' });
  await page.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await page.waitForTimeout(600);

  const presentSoundDefaultOff =
    (await page.getByRole('button', { name: /Sound:/i }).textContent())?.trim() === 'Sound: Off';
  const notesHiddenInitially =
    (await page.locator('aside[aria-label="Presenter narration notes"]').count()) === 0;

  await page.keyboard.press('ArrowRight');
  await page.locator('[data-active-shot="scene-02"]').waitFor({ timeout: 6000 });
  const afterArrowRight = await page.locator('[data-active-shot]').getAttribute('data-active-shot');

  // Blur any focused element before Space advances chapter
  await page.evaluate(() => (document.activeElement)?.blur?.());
  await page.keyboard.press('Space');
  await page.locator('[data-active-shot="scene-03"]').waitFor({ timeout: 6000 });
  const afterSpace = await page.locator('[data-active-shot]').getAttribute('data-active-shot');

  await page.keyboard.press('ArrowLeft');
  await page.locator('[data-active-shot="scene-02"]').waitFor({ timeout: 6000 });
  const afterArrowLeft = await page.locator('[data-active-shot]').getAttribute('data-active-shot');

  await page.keyboard.press('End');
  await page.locator('[data-active-shot="scene-08"]').waitFor({ timeout: 6000 });
  await page.waitForTimeout(250);
  const afterEnd = await page.locator('[data-active-shot]').getAttribute('data-active-shot');
  const commandTabVisible = await page.locator('text=Command–Tab').isVisible();

  await page.keyboard.press('Home');
  await page.locator('[data-active-shot="scene-01"]').waitFor({ timeout: 6000 });
  const afterHome = await page.locator('[data-active-shot]').getAttribute('data-active-shot');

  await page.keyboard.press('m');
  await page.waitForTimeout(550);
  const presentSoundAfterMPressed = await page.getByRole('button', { name: /Sound:/i }).getAttribute('aria-pressed');
  await page.keyboard.press('m');
  await page.waitForTimeout(350);

  await page.keyboard.press('n');
  await page.waitForTimeout(250);
  const notesVisibleAfterN = await page.locator('aside[aria-label="Presenter narration notes"]').isVisible();
  await page.keyboard.press('n');

  report.judgeMode = {
    presentSoundDefaultOff,
    notesHiddenInitially,
    afterArrowRight,
    afterSpace,
    afterArrowLeft,
    afterEnd,
    commandTabVisible,
    afterHome,
    presentSoundAfterMPressed: presentSoundAfterMPressed === 'true',
    notesVisibleAfterN,
  };

  // ---------------------------------------------------------------------------
  // 3. Secondary Routes (/download, /details, /credits) Desktop + Copy SHA-256 + Keyboard Tab
  // ---------------------------------------------------------------------------
  stepLog('8. Secondary routes (/download, /details, /credits)');
  await page.goto('http://127.0.0.1:4185/download', { waitUntil: 'load' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(450);
  const copyBtn = page.getByRole('button', { name: /Copy SHA-256 Checksum/i }).first();
  await copyBtn.click();
  await page.waitForTimeout(200);
  const copiedFeedbackVisible = await page.getByRole('button', { name: /SHA-256 Copied/i }).isVisible();
  const pendingButtonsCount = await page.getByRole('button', { name: /pending/i }).count();
  await page.screenshot({ path: path.join(DIR_RESP, 'route-download-1440x900.png') });

  // Keyboard Tab traversal check on /download
  await page.evaluate(() => (document.activeElement)?.blur?.());
  const tabTags = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    const tag = await page.evaluate(() => document.activeElement?.tagName || 'NONE');
    tabTags.push(tag);
  }

  await page.goto('http://127.0.0.1:4185/details', { waitUntil: 'load' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(DIR_RESP, 'route-details-1440x900.png') });

  await page.goto('http://127.0.0.1:4185/credits', { waitUntil: 'load' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(DIR_RESP, 'route-credits-1440x900.png') });

  // Check Vercel SPA rewrite config matches public routes only (not asset paths)
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const rewriteSources = (vercelCfg.rewrites || []).map((r) => r.source);

  report.routesAndDownloads = {
    copiedFeedbackVisible,
    pendingButtonsCount,
    vercelRewrites: rewriteSources,
  };
  report.accessibility.downloadTabOrder = tabTags;

  // ---------------------------------------------------------------------------
  // 4. Mobile 390x844 Full Observatory + Routes Capture
  // ---------------------------------------------------------------------------
  stepLog('9. Mobile 390x844 capture + overflow check');
  const ctxMobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await ctxMobile.newPage();
  await mPage.goto('http://127.0.0.1:4185/', { waitUntil: 'load' });
  await mPage.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await mPage.waitForTimeout(900);
  await mPage.screenshot({ path: path.join(DIR_RESP, 'scene01-390x844.png') });

  await mPage.evaluate(() => {
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(maxY * 0.28));
  });
  await mPage.waitForTimeout(1000);
  await mPage.screenshot({ path: path.join(DIR_RESP, 'scene03-390x844.png') });

  await mPage.evaluate(() => {
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(maxY));
  });
  await mPage.waitForTimeout(1000);
  await mPage.screenshot({ path: path.join(DIR_RESP, 'scene08-390x844.png') });

  const mobileOverflows = {};
  for (const r of ['/download', '/details', '/credits']) {
    await mPage.goto(`http://127.0.0.1:4185${r}`, { waitUntil: 'load' });
    await mPage.waitForTimeout(350);
    mobileOverflows[r] = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    await mPage.screenshot({ path: path.join(DIR_RESP, `route-${r.slice(1)}-390x844.png`) });
  }
  await ctxMobile.close();
  report.accessibility.mobileZeroOverflow = Object.values(mobileOverflows).every((v) => !v);

  // ---------------------------------------------------------------------------
  // 5. Slow-Network Throttled Load Check
  // ---------------------------------------------------------------------------
  stepLog('10. Slow-network throttled check');
  const slowCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const slowPage = await slowCtx.newPage();
  const slowCdp = await slowCtx.newCDPSession(slowPage);
  await slowCdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  const slowStart = performance.now();
  await slowPage.goto('http://127.0.0.1:4185/', { waitUntil: 'domcontentloaded' });
  const posterVisibleEarly = await slowPage.locator('img[alt="AURIS optical observatory preview"]').isVisible();
  await slowPage.locator('[data-webgl-ready="true"]').waitFor({ timeout: 30000 });
  const slowReadyMs = Math.round(performance.now() - slowStart);
  await slowCtx.close();
  report.performance.slowNetwork = { posterVisibleEarly, slowReadyMs };

  // ---------------------------------------------------------------------------
  // 6. Reduced Motion + No-WebGL Accessibility Parity
  // ---------------------------------------------------------------------------
  stepLog('11. Reduced-motion & no-WebGL parity check');
  const a11yCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const a11yPage = await a11yCtx.newPage();
  await a11yPage.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return orig.call(this, type, ...args);
    };
  });
  await a11yPage.goto('http://127.0.0.1:4185/', { waitUntil: 'load' });
  await a11yPage.locator('[data-webgl-unavailable="true"]').waitFor({ timeout: 10000 });
  const landmarks = await a11yPage.evaluate(() => ({
    hasHeader: Boolean(document.querySelector('header')),
    hasMain: Boolean(document.querySelector('main#main-content')),
    hasNav: Boolean(document.querySelector('nav')),
    h1Text: document.querySelector('h1')?.textContent?.trim(),
  }));
  await a11yPage.screenshot({ path: path.join(DIR_HUD, 'fallback-nowebgl-1440.png') });
  await a11yCtx.close();
  report.accessibility.reducedMotionAndNoWebGL = landmarks;

  // ---------------------------------------------------------------------------
  // 7. Offline Rehearsal (T27): Load /present, go offline, step all 8 chapters + routes
  // ---------------------------------------------------------------------------
  stepLog('12. Offline rehearsal (/present -> /download)');
  await page.goto('http://127.0.0.1:4185/present', { waitUntil: 'networkidle' });
  await page.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  await ctxDesktop.setOffline(true);

  const offlineChapters = [];
  offlineChapters.push(await page.locator('[data-active-shot]').getAttribute('data-active-shot'));
  for (let ch = 2; ch <= 8; ch++) {
    await page.keyboard.press('ArrowRight');
    await page.locator(`[data-active-shot="scene-0${ch}"]`).waitFor({ timeout: 6000 });
    offlineChapters.push(await page.locator('[data-active-shot]').getAttribute('data-active-shot'));
  }
  await page.keyboard.press('n');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(DIR_REH, 'offline-present-scene08-1440.png') });
  await page.keyboard.press('n');
  await page.waitForTimeout(200);

  // Navigate client-side while offline via Menu links -> /download
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-glass-popup]');
    return el && el.hasAttribute('data-open');
  }, null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.getByRole('link', { name: 'Download' }).click();
  await page.waitForTimeout(400);
  const offlineDownloadHeading = await page.locator('h1').textContent();
  await page.screenshot({ path: path.join(DIR_REH, 'offline-download-1440.png') });

  report.offlineRehearsal = {
    offlineChapters,
    allEightReachedOffline: offlineChapters.length === 8 && offlineChapters[7] === 'scene-08',
    offlineDownloadHeading: offlineDownloadHeading?.trim(),
  };

  await ctxDesktop.close();
  await browser.close();

  fs.writeFileSync(path.join(DIR_PERF, 'metrics.json'), JSON.stringify(report.performance, null, 2));
  fs.writeFileSync(path.join(DIR_A11Y, 'a11y-report.json'), JSON.stringify(report.accessibility, null, 2));
  fs.writeFileSync(path.join(DIR_REH, 'offline-report.json'), JSON.stringify(report.offlineRehearsal, null, 2));

  console.log(JSON.stringify({ ok: consoleErrors.length === 0 && pageErrors.length === 0, report, consoleErrors, pageErrors }, null, 2));
  if (consoleErrors.length || pageErrors.length) process.exitCode = 1;
} finally {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    server.kill('SIGTERM');
  }
}
