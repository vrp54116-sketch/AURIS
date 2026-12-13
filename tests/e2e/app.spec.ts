import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const dir = 'test-results/routes';
mkdirSync(dir, { recursive: true });
const capture = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  await page.screenshot({ path: dir + '/' + name + '.png' });
};
const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));
async function fit(page: Page) {
  expect(
    await page.evaluate(() => {
      const issues: string[] = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push('overflow');
      for (const el of document.querySelectorAll<HTMLElement>(
        'main a,header a,button,[role=radio],[role=switch],h1,h2,p,textarea,label',
      )) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (
          r.left < -1 ||
          r.right > innerWidth + 1 ||
          (el.matches('a,button,[role=radio],[role=switch]') && (r.height < 43.9 || r.width < 43.9))
        )
          issues.push(el.outerHTML.slice(0, 90) + ' ' + [r.left, r.right, r.width, r.height]);
      }
      return issues;
    }),
    page.url(),
  ).toEqual([]);
}
test('routes, breakpoints and both palettes', async ({ page }) => {
  test.setTimeout(180000);
  await page.goto('/');
  for (const [width, height] of [
    [320, 640],
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
    [844, 390],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/#student/today');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('h1')).toHaveText('Today');
      await capture(page, 'today-' + width + '-' + theme);
      await fit(page);
      if (theme === 'dark') continue;
      for (const role of ['student', 'parent']) {
        const paths = [
          'welcome',
          'sign-in',
          'create',
          'consent',
          'link',
          'connections',
          'settings',
          'privacy',
          'diagnostics',
          ...(role === 'student'
            ? ['chrome', 'rewrite', 'stories', 'generate', 'insights', 'protection']
            : ['family', 'family-link']),
        ];
        for (const path of paths) {
          await page.goto('/#' + role + '/' + path);
          await expect(page.locator('h1')).toBeVisible();
          await expect(page.locator('.welcome')).toHaveCount(path === 'welcome' ? 1 : 0);
          await page.waitForTimeout(65);
          if (
            [390, 1440].includes(width) &&
            ['welcome', 'rewrite', 'create', 'family'].includes(path) &&
            (role === 'student' || path === 'family')
          )
            await capture(page, path + '-' + width);
          await fit(page);
        }
      }
    }
  }
});
test('keyboard, draft confirmation, onboarding and role boundaries', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  const click = (name: string) => page.getByRole('link', { name, exact: true }).click();
  await click('Create local account');
  await expect(page.locator('input[type=password]')).toBeEnabled();
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Grade 7' }).click();
  await click('Review consent');
  await page.getByRole('switch').click();
  await click('Review family linking');
  await click('Skip for now');
  await page.getByRole('button', { name: 'Continue without extension' }).click();
  await page.getByRole('radio', { name: 'Today' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('h1')).toHaveText('Rewrite');
  await page.locator('textarea').fill('Practice');
  await page.getByRole('button', { name: 'Clear draft' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear draft' })).toBeFocused();
  await page.getByRole('button', { name: 'Clear draft' }).click();
  await page.getByRole('dialog').getByText('Clear draft', { exact: true }).click();
  await expect(page.locator('textarea')).toHaveValue('');
  await page.getByRole('radio', { name: 'Settings' }).click();
  await page.getByText('Diagnostics', { exact: true }).click();
  await page.getByRole('button', { name: 'Check display' }).click();
  await expect(page.locator('dl')).toContainText('Ready');
  await page.goto('/#parent/rewrite');
  await expect(page.locator('.welcome')).toBeVisible();
  await click('Explore signed out');
  await expect(page.locator('h1')).toHaveText('Family Space');
  await expect(page.getByRole('radio')).toHaveCount(3);
});
test('actual Sweep, saved preference and 200% zoom', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/#student/today', { waitUntil: 'networkidle' });
  for (const theme of ['dark', 'light']) {
    await page.getByRole('button', { name: 'Switch to ' + theme + ' theme' }).click();
    await expect(page.locator('body > canvas').first()).toBeVisible();
    await capture(page, 'sweep-' + theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('body > canvas')).toHaveCount(0);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  }
  await page.locator('html').evaluate((el) => (el.style.zoom = '200%'));
  await capture(page, 'zoom-200');
  await fit(page);
});
test.describe('touch and reduced motion', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });
  test('mobile tabs, story theme, privacy and display retry', async ({ page }) => {
    await page.goto('/#student/today');
    await page.getByRole('radio', { name: 'Stories' }).tap();
    // Signed-out student sees the truthful sign-in gate; creation stays off
    // until the local model reports ready and a topic is chosen.
    await expect(page.locator('h1')).toContainText('Stories');
    await expect(page.getByText('Sign in as a student').first()).toBeVisible();
    await page.getByRole('radio', { name: 'Settings' }).tap();
    await page.getByRole('switch').tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByText('Privacy', { exact: true }).tap();
    await page.getByRole('button', { name: 'What stays local?' }).tap();
    await page.getByText('Got it').tap();
    await page.getByRole('link', { name: 'Back' }).tap();
    await page.getByText('Diagnostics', { exact: true }).tap();
    await page.evaluate(() => {
      const check = document.fonts.check.bind(document.fonts);
      document.fonts.check = () => {
        document.fonts.check = check;
        throw Error('Test unavailable display');
      };
    });
    await page.getByRole('button', { name: 'Check display' }).tap();
    await expect(page.getByText('Display check failed.', { exact: false })).toBeVisible();
    await page.locator('main button[data-glass-tempo=quick]').tap();
    await expect(page.locator('dl')).toContainText('Reduced');
  });
});
test('desktop sidebar, parent role and direct links', async ({ page }) => {
  await page.goto('/?gallery');
  await page.getByRole('radio', { name: 'Parent' }).click();
  await page.getByText('Explore signed out').click();
  await expect(page.getByRole('heading', { name: 'Family Space' })).toBeVisible();
  for (const name of ['Connections', 'Settings', 'Family']) {
    await page.locator('.rail').getByRole('link', { name }).click();
    await expect(page.locator('h1')).toBeFocused();
    await expect(page.locator('.rail [aria-current]')).toHaveText(name);
  }
  await page.goto('/#student/unknown');
  await expect(page.locator('.welcome')).toBeVisible();
});
