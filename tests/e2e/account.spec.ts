import { expect, test, type Page } from '@playwright/test';

const password = 'Playwright fixture only';
const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
async function create(page: Page, role: string) {
  await page.goto('/#' + role + '/create');
  await page.getByLabel('Username').fill('test_' + role);
  await page.getByLabel('Password').fill(password);
  if (role === 'student') {
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Grade 7' }).click();
  }
  await page.getByRole('checkbox').check();
  await click(page, 'Create local account');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
}
test('local accounts, family agreement and session boundaries', async ({ page, browser }) => {
  test.setTimeout(60000);
  const parent = await browser.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await create(page, 'student');
  await page.goto('/#parent/family');
  await expect(page.locator('h1')).toHaveText('Today');
  await expect(page.getByText('Create invitation')).toHaveCount(0);
  await page.getByRole('link', { name: 'Account' }).click();
  await click(page, 'Enable recording');
  await expect(page.getByText('Activity recording is on')).toBeVisible();
  await page.screenshot({ path: 'test-results/account.png', fullPage: true });
  await page.getByText('Manage family').click();
  await create(parent, 'parent');
  await parent.getByText('Manage family').click();
  await click(parent, 'Create invitation');
  const code = await parent.locator('strong').innerText();
  await page.getByLabel('Invitation code').fill(code);
  await click(page, 'Review invitation');
  await click(page, 'Confirm link');
  await expect(page.getByText(/Waiting for the other/)).toBeVisible();
  await click(parent, 'Refresh family');
  await click(parent, 'Confirm link');
  await expect(parent.getByText(/Sharing off/)).toBeVisible();
  await click(page, 'Refresh family');
  await click(page, 'Share chosen totals');
  await expect(page.getByText(/Sharing on/)).toBeVisible();
  await click(parent, 'Refresh family');
  // Family Space (guardian aggregates) lives at #parent/family, distinct
  // from Manage family (#parent/link, FamilyPanel only).
  await parent.goto('/#parent/family');
  await expect(parent.getByText(/No recorded events in this period yet/)).toBeVisible({
    timeout: 15000,
  });
  await click(page, 'Revoke link');
  await expect(page.getByText('No family links yet.')).toBeVisible();
  await click(parent, 'Refresh family');
  await expect(parent.getByText('No family links yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Account' }).click();
  await click(page, 'Sign out');
  await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Username').fill('test_student');
  await page.getByLabel('Password').fill(password);
  await click(page, 'Sign in');
  await expect(page.locator('h1')).toHaveText('Today');
  expect(
    await page.evaluate(() =>
      [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(
        (k) => k !== 'auris-theme',
      ),
    ),
  ).toEqual([]);
  await parent.close();
});

test('manual check using local Qwen', async ({ page }) => {
  test.setTimeout(35000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  test.skip(!process.env.AURIS_TEST_MODEL, 'Requires installed local auris-qwen');
  await page.goto('/#student/create');
  await page.getByLabel('Username').fill('check_student');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Grade 7' }).click();
  await page.getByRole('checkbox').check();
  await click(page, 'Create local account');
  await expect(page.locator('h1')).toHaveText('Settings');
  await page.getByRole('link', { name: 'Rewrite' }).click();
  await expect(page.getByText('Local model · ready')).toBeVisible({ timeout: 15000 });
  const draft = page.locator('textarea');
  const original = 'Return my notes, you idiot!';
  await draft.fill(original);
  await click(page, 'Check locally');
  await expect(page.getByText('Local AI · insult')).toBeVisible({ timeout: 18000 });
  await expect(draft).toHaveValue(original);
  await click(page, 'Use in draft');
  await expect(draft).toHaveValue(/return my notes/i);
  await expect(draft).not.toHaveValue(/idiot/i);
  await click(page, 'Check locally');
  await draft.fill('new draft');
  await expect(page.getByText(/Local AI ·/)).toHaveCount(0);
});
