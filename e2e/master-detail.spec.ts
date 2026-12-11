import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';
import { exampleGrid, openExample } from './helpers';

const PATH = '/advanced/master-detail';
const cell = (grid: Locator, rowId: string, colId: string) =>
  grid.locator(`[role="row"][data-row-id=${JSON.stringify(rowId)}] [role="gridcell"][data-col-id="${colId}"]`).first();
// The panel is named with the row number a screen reader announces for its row (its aria-rowindex).
const panelOf = async (grid: Locator, rowId: string) => {
  const n = await grid.locator(`[role="row"][data-row-id=${JSON.stringify(rowId)}]`).first().getAttribute('aria-rowindex');
  return grid.getByRole('region', { name: `Details for row ${n}` });
};

test('Tab moves into an open panel and Escape comes back', async ({ page }) => {
  const grid = await openExample(page, PATH, 'MasterDetailForm');
  await cell(grid, 'p1', 'lastName').click();
  await page.keyboard.press('Alt+Enter');
  const panel = await panelOf(grid, 'p1');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('textbox', { name: 'Title' })).toBeFocused();
  await page.keyboard.type('X');
  await page.keyboard.press('Escape');
  await expect(cell(grid, 'p1', 'lastName')).toBeFocused();
  // Typing in the panel didn't open a shortcut or the help dialog.
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a nested grid in a panel keeps its own keyboard', async ({ page }) => {
  const grid = await openExample(page, PATH, 'MasterDetail');
  // Find a customer with orders: open rows until a nested grid shows up.
  let nested: Locator | null = null;
  for (const id of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) {
    await grid.locator(`[role="row"][data-row-id="${id}"]`).getByRole('button', { name: 'Expand row' }).click();
    const candidate = page.getByRole('grid', { name: /^Orders of / });
    if (await candidate.first().isVisible({ timeout: 1500 }).catch(() => false)) {
      nested = candidate.first();
      break;
    }
  }
  expect(nested).not.toBeNull();
  const nestedGrid = nested as Locator;
  const firstRowCell = nestedGrid.locator('[role="row"][data-row-id] [role="gridcell"][data-col-id="product"]').first();
  await firstRowCell.click();
  await expect(firstRowCell).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(nestedGrid.locator('[role="gridcell"][data-col-id="quantity"]').first()).toBeFocused();
  // The outer grid's focus didn't move.
  await expect(grid.locator('[role="gridcell"][data-col-id="lastName"]:focus')).toHaveCount(0);
});

test('a tall panel pushes the rows below it down without overlap', async ({ page }) => {
  const grid = await openExample(page, PATH, 'MasterDetailForm');
  await grid.locator('[role="row"][data-row-id="p1"]').getByRole('button', { name: 'Expand row' }).click();
  const panel = await panelOf(grid, 'p1');
  await expect(panel).toBeVisible();
  const panelBox = await panel.boundingBox();
  const next = await grid.locator('[role="row"][data-row-id="p2"]').boundingBox();
  expect(panelBox && next && next.y).toBeGreaterThanOrEqual((panelBox?.y ?? 0) + (panelBox?.height ?? 0) - 1);
  // Scrolling the grid and back keeps the panel attached to its row.
  await grid.evaluate((el) => (el.scrollTop = 2000));
  await grid.evaluate((el) => (el.scrollTop = 0));
  await expect(await panelOf(grid, 'p1')).toBeVisible();
});

test('single mode with hasDetail: one panel at a time, no arrow without orders', async ({ page }) => {
  const grid = await openExample(page, PATH, 'MasterDetailSingle');
  const arrows = grid.getByRole('button', { name: 'Expand row' });
  const rowsWithArrow = await arrows.count();
  const rows = await grid.locator('[role="row"][data-row-id]').count();
  expect(rowsWithArrow).toBeLessThan(rows);
  await arrows.nth(0).click();
  await arrows.nth(0).click();
  await expect(grid.getByRole('region')).toHaveCount(1);
});

test('the master-detail page has no axe violations with a panel open', async ({ page }) => {
  await page.goto(PATH);
  const grid = exampleGrid(page, 'MasterDetailForm');
  await expect(grid.getByRole('row').nth(2)).toBeVisible();
  await grid.locator('[role="row"][data-row-id="p1"]').getByRole('button', { name: 'Expand row' }).click();
  await expect(await panelOf(grid, 'p1')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('[role="grid"]').analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
});
