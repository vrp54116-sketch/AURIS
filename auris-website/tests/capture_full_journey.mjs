import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'artifacts', 'journey');
fs.mkdirSync(OUT, { recursive: true });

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

const server = spawn('pnpm', ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', '4185', '--strictPort'], {
  cwd: ROOT,
  stdio: 'pipe',
  detached: true,
});
const consoleErrors = [];
const pageErrors = [];

try {
  await waitForServer('http://127.0.0.1:4185/');
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  // 1. Desktop 1440x900 full 8-chamber capture via /present + interactive controls + WebM video
  const ctx1440 = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: OUT, size: { width: 1440, height: 900 } },
  });
  const page = await ctx1440.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto('http://127.0.0.1:4185/present', { waitUntil: 'load' });
  await page.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(OUT, 'scene01-1440.png') });

  // Advance through all 8 chapters using keyboard ArrowRight & verify each
  for (let ch = 2; ch <= 8; ch++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1350);

    // Interactive checks per chapter
    if (ch === 3) {
      await page.getByRole('button', { name: 'Replace' }).click();
      await page.waitForTimeout(700);
    } else if (ch === 4) {
      await page.getByRole('button', { name: /Branch/i }).click();
      await page.waitForTimeout(700);
    } else if (ch === 5) {
      await page.getByRole('button', { name: /Inspect Layers/i }).click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, 'scene05-inspect-1440.png') });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);
    } else if (ch === 6) {
      await page.getByRole('button', { name: 'Ask what happened' }).click();
      await page.waitForTimeout(600);
    } else if (ch === 7) {
      await page.getByRole('button', { name: 'Insights' }).click();
      await page.waitForTimeout(650);
    } else if (ch === 8) {
      // Test Notes toggle (N) on /present
      await page.keyboard.press('n');
      await page.waitForTimeout(400);
    }

    await page.screenshot({ path: path.join(OUT, `scene0${ch}-1440.png`) });
  }

  // Test reverse jump Home -> Scene 01
  await page.keyboard.press('Home');
  await page.waitForTimeout(1200);
  const backShot = await page.locator('[data-active-shot]').getAttribute('data-active-shot');
  if (backShot !== 'scene-01') {
    throw new Error(`Expected Home key to return to scene-01, got ${backShot}`);
  }

  const videoPath = await page.video()?.path();
  await ctx1440.close();
  if (videoPath) {
    fs.renameSync(videoPath, path.join(OUT, 'full-journey-present-1440.webm'));
  }

  // 2. Test /download, /details, /credits + 1280x800 & 390x844 responsive + WebGL-disabled fallback
  for (const vp of [
    { name: '1280x800', width: 1280, height: 800 },
    { name: '390x844', width: 390, height: 844 },
  ]) {
    const c = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const p = await c.newPage();
    p.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    await p.goto('http://127.0.0.1:4185/', { waitUntil: 'load' });
    await p.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.round(maxY * 0.725));
    });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(OUT, `responsive-${vp.name}-scene06.png`) });
    await p.evaluate(() => {
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.round(maxY * 0.86));
    });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(OUT, `responsive-${vp.name}-scene07.png`) });

    for (const route of ['/download', '/details', '/credits']) {
      await p.goto(`http://127.0.0.1:4185${route}`, { waitUntil: 'load' });
      await p.waitForTimeout(450);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      if (overflow) throw new Error(`Horizontal overflow on ${route} at ${vp.name}`);
      await p.screenshot({
        path: path.join(OUT, `route-${route.slice(1)}-${vp.name}.png`),
        fullPage: false,
      });
    }
    await c.close();
  }

  // 3. WebGL-disabled fallback & Reduced Motion verification
  const noGlCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const noGlPage = await noGlCtx.newPage();
  await noGlPage.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return orig.call(this, type, ...args);
    };
  });
  await noGlPage.goto('http://127.0.0.1:4185/', { waitUntil: 'load' });
  await noGlPage.locator('[data-webgl-unavailable="true"]').waitFor({ timeout: 10000 });
  await noGlPage.waitForTimeout(400);
  await noGlPage.screenshot({ path: path.join(OUT, 'fallback-nowebgl-1440.png') });
  await noGlCtx.close();

  await browser.close();
  console.log(JSON.stringify({ ok: true, consoleErrors, pageErrors }, null, 2));
  if (consoleErrors.length || pageErrors.length) process.exitCode = 1;
} finally {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    server.kill('SIGTERM');
  }
}
