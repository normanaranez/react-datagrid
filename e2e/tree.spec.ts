import { expect, test, type Page } from '@playwright/test';
import { exampleSection } from './helpers';

async function openTree(page: Page, title: string) {
  await page.goto('/features/tree-data');
  const section = exampleSection(page, title);
  const grid = section.getByRole('treegrid');
  await expect(grid.locator('[role="row"][aria-level]').first()).toBeVisible();
  return { section, grid };
}

const row = (grid: ReturnType<typeof exampleSection>, text: string) =>
  grid.locator('[role="row"][aria-level]', { hasText: text }).first();

test('path tree: fillers, levels, aggregation and expand/collapse', async ({ page }) => {
  const { section, grid } = await openTree(page, 'TreeData');
  // defaultExpanded: 1 → the top level is open, the second level is not.
  await expect(row(grid, 'Documents')).toHaveAttribute('aria-level', '1');
  await expect(row(grid, 'Work')).toHaveAttribute('aria-level', '2');
  await expect(row(grid, 'q3-report.pdf')).toHaveCount(0);
  // The "Documents" folder is a filler whose size is the sum of its files.
  await expect(row(grid, 'Documents').locator('[data-col-id="size"]')).toHaveText(/5,?000/);

  await row(grid, 'Work').getByRole('button', { expanded: false }).click();
  await expect(row(grid, 'q3-report.pdf')).toHaveAttribute('aria-level', '3');

  await section.getByRole('button', { name: 'Collapse all' }).click();
  await expect(grid.locator('[role="row"][aria-level]')).toHaveCount(4);
  await section.getByRole('button', { name: 'Expand all' }).click();
  await expect(row(grid, 'globex.docx')).toHaveAttribute('aria-level', '4');
});

test('arrow keys collapse a row and move to its parent', async ({ page }) => {
  const { grid } = await openTree(page, 'TreeData');
  const cell = row(grid, 'Work').locator('[data-col-id="dg-tree"]');
  await cell.click();
  await page.keyboard.press('ArrowRight');
  await expect(row(grid, 'q3-report.pdf')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(row(grid, 'q3-report.pdf')).toHaveCount(0);
  // Already collapsed: ← moves focus to the parent row.
  await page.keyboard.press('ArrowLeft');
  await expect(row(grid, 'Documents').locator('[data-col-id="dg-tree"]')).toBeFocused();
});

test('parent-id tree shows the org chart', async ({ page }) => {
  const { grid } = await openTree(page, 'TreeDataOrgChart');
  await expect(row(grid, 'Ava Chen')).toHaveAttribute('aria-level', '1');
  await expect(row(grid, 'Emma Rossi')).toHaveAttribute('aria-level', '4');
});
