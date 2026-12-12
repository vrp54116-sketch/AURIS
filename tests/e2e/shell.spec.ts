import { expect, test } from '@playwright/test';

test('Stage 01 shell renders honest labelling', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AURIS' })).toBeVisible();
  await expect(page.getByText('Stage 01 preparation workspace')).toBeVisible();
});
