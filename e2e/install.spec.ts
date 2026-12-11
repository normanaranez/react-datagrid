import { expect, test } from '@playwright/test';

const PKG = '@normanaranez/react-gridwise';

test('install tabs show npm, pnpm, yarn and bun commands and copy the chosen one', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/getting-started');
  const tabs = page.getByRole('main').getByRole('tablist', { name: 'Package manager' }).first();
  await expect(tabs.getByRole('tab')).toHaveText(['npm', 'pnpm', 'yarn', 'bun']);
  const panel = page.getByRole('main').getByRole('tabpanel').first();
  await expect(panel).toContainText(`npm install ${PKG}`);

  await tabs.getByRole('tab', { name: 'bun' }).click();
  await expect(panel).toContainText(`bun add ${PKG}`);
  await panel.getByRole('button', { name: 'Copy' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`bun add ${PKG}`);

  // Arrow keys move between tabs.
  await tabs.getByRole('tab', { name: 'bun' }).press('ArrowLeft');
  await expect(tabs.getByRole('tab', { name: 'yarn' })).toBeFocused();
  await expect(panel).toContainText(`yarn add ${PKG}`);
});

test('the chosen package manager is remembered on other pages', async ({ page }) => {
  await page.goto('/getting-started');
  await page.getByRole('main').getByRole('tab', { name: 'pnpm' }).first().click();
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('tabpanel').first()).toContainText(`pnpm add ${PKG}`);
});
