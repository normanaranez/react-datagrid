import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = ['/', '/features/grouped-columns', '/features/sidebar', '/features/filtering', '/features/row-selection', '/theming', '/advanced/row-grouping', '/advanced/cell-editing', '/advanced/master-detail'];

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

test('the cell editing page has no axe violations with an editor open and with an error', async ({ page }) => {
  await page.goto('/advanced/cell-editing');
  const grid = page.locator('section', { has: page.getByRole('heading', { name: 'CellEditing', exact: true }) }).getByRole('grid');
  const salary = grid.locator('[data-row-id="p1"] [role="gridcell"][data-col-id="salary"]');
  await salary.click();
  await page.keyboard.press('Enter');
  const editor = grid.getByRole('textbox', { name: 'Edit Salary' });
  await expect(editor).toBeFocused();
  const open = await new AxeBuilder({ page }).include('[role="grid"]').analyze();
  expect(open.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);

  // Over the salary band: the fake server rejects it and the cell shows the error.
  await editor.fill('999999');
  await page.keyboard.press('Enter');
  await expect(salary).toHaveAttribute('data-edit-error', /.*/);
  const failed = await new AxeBuilder({ page }).include('[role="grid"]').analyze();
  expect(failed.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
});
