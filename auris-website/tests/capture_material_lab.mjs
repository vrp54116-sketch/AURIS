import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'artifacts', 'material-lab');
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

const server = spawn('pnpm', ['run', 'dev'], {
  cwd: ROOT,
  stdio: 'pipe',
});

const consoleErrors = [];
const pageErrors = [];

try {
  await waitForServer('http://127.0.0.1:4180/__lab/material');
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto('http://127.0.0.1:4180/__lab/material', { waitUntil: 'networkidle' });
  await page.getByText('auris-sculpture.glb + lens-rig.glb ready').waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'study-dark.png') });

  await page.getByRole('radio', { name: 'Text' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'study-text-refraction.png') });

  await page.getByRole('radio', { name: 'Porcelain' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'study-porcelain.png') });

  await page.getByRole('radio', { name: 'Low' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'study-low-tier.png') });

  await browser.close();
  console.log(JSON.stringify({ ok: true, consoleErrors, pageErrors }, null, 2));
  if (consoleErrors.length || pageErrors.length) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
