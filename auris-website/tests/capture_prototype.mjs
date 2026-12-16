import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'artifacts', 'prototype');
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

const server = spawn('pnpm', ['run', 'dev'], { cwd: ROOT, stdio: 'pipe' });
const consoleErrors = [];
const pageErrors = [];

try {
  await waitForServer('http://127.0.0.1:4180/');
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  // 1. 1440x900 with 20s continuous WebM recording & interactive test
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: OUT, size: { width: 1440, height: 900 } },
  });
  const page = await desktopCtx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto('http://127.0.0.1:4180/', { waitUntil: 'load' });
  await page.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(OUT, 'slice-1440-start-scene01.png') });

  // Sound toggle gesture check
  const soundBtn = page.getByRole('button', { name: /Sound:/ });
  await soundBtn.click();
  await page.waitForTimeout(600);
  const soundText = await soundBtn.innerText();
  if (!soundText.includes('On')) throw new Error(`Expected Sound: On, got ${soundText}`);

  // Smoothly scroll through Scene 02
  await page.evaluate(() => window.scrollTo(0, 1150));
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(OUT, 'slice-1440-mid-scene02.png') });

  // Scroll into Scene 03 Refraction hold (progress ~0.32 -> 82% of vertical slice)
  await page.evaluate(() => {
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(maxY * 0.82));
  });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(OUT, 'slice-1440-end-scene03-before.png') });

  // Trigger Replace interaction
  await page.getByRole('button', { name: 'Replace' }).click();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(OUT, 'slice-1440-end-scene03-replaced.png') });

  // Test Safe draft -> Not needed
  await page.getByRole('radio', { name: 'Safe' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Replace' }).click();
  await page.waitForTimeout(1200);

  // Reverse scroll back toward Scene 01
  await page.evaluate(() => window.scrollTo(0, 1050));
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(2200);

  const videoPath = await page.video()?.path();
  await desktopCtx.close();
  if (videoPath) {
    fs.renameSync(videoPath, path.join(OUT, 'vertical-slice-1440.webm'));
  }

  // 2. Anti-template No-Text Check (?notext=1) at 1440x900
  const noTextCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const ntPage = await noTextCtx.newPage();
  ntPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  await ntPage.goto('http://127.0.0.1:4180/?notext=1', { waitUntil: 'load' });
  await ntPage.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
  await ntPage.waitForTimeout(1200);
  await ntPage.screenshot({ path: path.join(OUT, 'notext-scene01.png') });
  await ntPage.evaluate(() => window.scrollTo(0, 1150));
  await ntPage.waitForTimeout(1200);
  await ntPage.screenshot({ path: path.join(OUT, 'notext-scene02.png') });
  await ntPage.evaluate(() => {
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(maxY * 0.82));
  });
  await ntPage.waitForTimeout(1200);
  await ntPage.screenshot({ path: path.join(OUT, 'notext-scene03.png') });
  await noTextCtx.close();

  // 3. Laptop 1280x800 & Portrait 390x844
  for (const vp of [
    { name: '1280x800', width: 1280, height: 800 },
    { name: '390x844', width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const p = await ctx.newPage();
    p.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    await p.goto('http://127.0.0.1:4180/', { waitUntil: 'load' });
    await p.locator('[data-webgl-ready="true"]').waitFor({ timeout: 25000 });
    await p.waitForTimeout(1400);
    await p.screenshot({ path: path.join(OUT, `slice-${vp.name}-scene01.png`) });
    await p.evaluate(() => {
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.round(maxY * 0.82));
    });
    await p.waitForTimeout(1600);
    await p.screenshot({ path: path.join(OUT, `slice-${vp.name}-scene03.png`) });
    await ctx.close();
  }

  await browser.close();
  console.log(JSON.stringify({ ok: true, consoleErrors, pageErrors }, null, 2));
  if (consoleErrors.length || pageErrors.length) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
