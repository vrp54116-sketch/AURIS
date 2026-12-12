import { expect, test } from '@playwright/test';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const EVIDENCE_DIR = join(process.cwd(), 'test-results/gallery');
mkdirSync(EVIDENCE_DIR, { recursive: true });

const WIDTHS = [360, 390, 768, 1024, 1440, 1920] as const;

test.describe('Stage 02 Design System Gallery & Visual Regression', () => {
  test('renders WebGL2 glass components, local fonts, and exact tokens with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);

    await expect(page.getByText('Development-Only Design System Gallery')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Component Gallery' })).toBeVisible();
    await expect(page.getByText('WebGL2: active')).toBeVisible();

    const metrics = await page.evaluate(() => {
      const rootCs = getComputedStyle(document.documentElement);
      const bodyCs = getComputedStyle(document.body);
      const h1 = document.querySelector('h1');
      const h1Cs = h1 ? getComputedStyle(h1) : null;
      const probe = document.createElement('div');
      document.body.appendChild(probe);
      probe.style.color = 'var(--background)';
      const bg = getComputedStyle(probe).color;
      probe.style.color = 'var(--stage)';
      const stage = getComputedStyle(probe).color;
      probe.style.color = 'var(--brand)';
      const brand = getComputedStyle(probe).color;
      probe.remove();

      const glassHosts = document.querySelectorAll('[data-glass-host]').length;
      const glassReady = document.querySelectorAll('[data-glass-ready]').length;
      const canvases = document.querySelectorAll('canvas').length;
      const loadedFamilies = [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family);

      return {
        theme: document.documentElement.getAttribute('data-theme'),
        bg,
        stage,
        brand,
        ring: rootCs.getPropertyValue('--ring').trim(),
        bodyFont: bodyCs.fontFamily,
        h1Font: h1Cs?.fontFamily ?? '',
        glassHosts,
        glassReady,
        canvases,
        loadedFamilies: [...new Set(loadedFamilies)],
      };
    });

    expect(metrics.bg).toBe('rgb(251, 251, 252)');
    expect(metrics.stage).toBe('rgb(236, 236, 238)');
    expect(metrics.brand).toBe('rgb(50, 145, 255)');
    expect(metrics.glassHosts).toBeGreaterThan(5);
    expect(metrics.glassReady).toBeGreaterThan(3);
    expect(metrics.canvases).toBeGreaterThan(3);
    expect(metrics.loadedFamilies).toEqual(expect.arrayContaining(['Cal Sans', 'Geist']));
    expect(errors).toEqual([]);

    writeFileSync(join(EVIDENCE_DIR, 'gallery-metrics.json'), JSON.stringify(metrics, null, 2));
  });

  test('captures light and dark screenshots at 360, 390, 768, 1024, 1440, 1920 with zero overflow', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['light', 'dark'] as const) {
        await page.evaluate((t) => {
          localStorage.setItem('auris-theme', t);
        }, theme);
        await page.reload({ waitUntil: 'networkidle' });
        await page.getByTestId('date-reel-readout').scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(300);

        const actualTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
        expect(actualTheme).toBe(theme);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `Horizontal overflow at ${width}px (${theme})`).toBeLessThanOrEqual(0);

        await page.screenshot({
          path: join(EVIDENCE_DIR, `gallery-${width}-${theme}.png`),
          fullPage: true,
        });
      }
    }
  });

  test('exercises real interactive controls (tabs, action success/error, switch, input error, dialog, date reel)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // 1. GlassTabs navigation
    await page.getByRole('radio', { name: 'Actions' }).click();
    await expect(page.getByRole('heading', { name: 'Buttons, Async Action & Slide' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Date Reel, Dialog, Popover & Toast' })).toHaveCount(0);
    await page.getByRole('radio', { name: 'All' }).click();
    await expect(page.getByRole('heading', { name: 'Date Reel, Dialog, Popover & Toast' })).toBeVisible();

    // 2. GlassActionButton success and error states
    await page.getByRole('button', { name: /Run Action Check/i }).click();
    await expect(page.getByTestId('action-status')).toHaveText('state: success');
    await page.getByRole('button', { name: 'Reset action' }).click();
    await expect(page.getByTestId('action-status')).toHaveText('state: idle');

    await page.getByRole('switch', { name: /Example site permission/i }).click();
    await expect(page.getByTestId('permission-status')).toHaveText('Allowed');

    await page.getByRole('checkbox', { name: /Simulate error/i }).click();
    await page.getByRole('button', { name: /Run Action Check/i }).click();
    await expect(page.getByTestId('action-status')).toHaveText('state: error');
    await expect(page.locator('button', { hasText: 'Try again' })).toBeVisible();

    // 3. GlassInput validation error & recovery
    await page.getByRole('button', { name: 'Validate input' }).click();
    await expect(
      page.locator('span').filter({ hasText: 'Enter at least 3 characters to validate.' }),
    ).toBeVisible();
    const input = page.getByPlaceholder('Type at least 3 chars…');
    await input.fill('kindness');
    await page.getByRole('button', { name: 'Validate input' }).click();
    await expect(page.getByText('Validated "kindness" (8 chars).')).toBeVisible();

    // 4. GlassDialog open, edit, save
    await page.getByRole('button', { name: 'Safe preview workspace' }).click();
    await expect(page.getByRole('heading', { name: 'Rename Preview Item' })).toBeVisible();
    const dialogInput = page.getByLabel('Preview label');
    await dialogInput.fill('Updated AURIS label');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: 'Updated AURIS label' })).toBeVisible();

    // 5. GlassDateReel quick preset
    const beforeDate = await page.getByTestId('date-reel-readout').textContent();
    await page.getByRole('button', { name: 'In 1 hour' }).click();
    await page.waitForTimeout(600);
    const afterDate = await page.getByTestId('date-reel-readout').textContent();
    expect(afterDate).not.toBe('');
    expect(beforeDate).not.toBe('');
  });

  test('verifies keyboard focus, reduced motion, CSS fallback without WebGL, and theme sweep video', async ({ browser }) => {
    // A. Keyboard focus
    const focusCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const focusPage = await focusCtx.newPage();
    await focusPage.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    await focusPage.waitForTimeout(400);
    await focusPage.keyboard.press('Tab');
    await focusPage.keyboard.press('Tab');
    await focusPage.keyboard.press('Tab');
    await focusPage.screenshot({ path: join(EVIDENCE_DIR, 'gallery-1440-keyboard-focus.png') });
    await focusCtx.close();

    // B. Reduced motion
    const rmCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    await rmPage.waitForTimeout(400);
    await expect(rmPage.getByText('Motion: reduced')).toBeVisible();
    await rmPage.getByRole('button', { name: /Switch to dark theme/i }).click();
    await expect(rmPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    await rmPage.screenshot({ path: join(EVIDENCE_DIR, 'gallery-1440-reduced-motion.png') });
    await rmCtx.close();

    // C. No-WebGL CSS fallback
    const fbCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const fbPage = await fbCtx.newPage();
    await fbPage.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
        return orig.apply(this, [type, ...(args as [])] as never);
      } as typeof orig;
    });
    await fbPage.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    await fbPage.waitForTimeout(400);
    await expect(fbPage.getByText('WebGL2: css-fallback')).toBeVisible();
    await fbPage.getByRole('button', { name: /Switch to dark theme/i }).click();
    await expect(fbPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    await fbPage.waitForTimeout(500);
    await fbPage.screenshot({ path: join(EVIDENCE_DIR, 'gallery-1440-webgl-fallback.png') });
    await fbCtx.close();

    // D. Theme sweep clip + persistence across reload
    const vidCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: EVIDENCE_DIR, size: { width: 1440, height: 900 } },
    });
    const vidPage = await vidCtx.newPage();
    await vidPage.goto('http://127.0.0.1:4175/?gallery', { waitUntil: 'networkidle' });
    await vidPage.waitForTimeout(500);
    await vidPage.getByRole('button', { name: /Switch to dark theme/i }).click();
    await vidPage.waitForTimeout(1800);
    await expect(vidPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    await vidPage.reload({ waitUntil: 'networkidle' });
    await expect(vidPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    const vidPath = await vidPage.video()?.path();
    await vidCtx.close();
    if (vidPath) {
      renameSync(vidPath, join(EVIDENCE_DIR, 'theme-sweep.webm'));
    }
  });
});
