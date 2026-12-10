import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = ['/', '/features/grouped-columns', '/features/sidebar', '/features/filtering', '/features/row-selection', '/theming', '/advanced/row-grouping'];

for (const path of pages) {
  test(`no axe violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    // Grouped and tree grids are treegrids.
    await expect(page.locator('[role="grid"], [role="treegrid"]').first()).toBeVisible();
    await page.waitForTimeout(500);
    const results = await new AxeBuilder({ page }).include('[role="grid"], [role="treegrid"]').analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
  });
}
