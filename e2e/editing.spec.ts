import { expect, test, type Locator } from '@playwright/test';
import { exampleSection, openExample } from './helpers';

const PATH = '/advanced/cell-editing';
const cell = (grid: Locator, rowId: string, colId: string) =>
  grid.locator(`[data-row-id=${JSON.stringify(rowId)}] [role="gridcell"][data-col-id="${colId}"]`);

test('keyboard editing flow with real focus: type, Tab, Enter, Escape', async ({ page }) => {
  const grid = await openExample(page, PATH, 'CellEditing');
  const first = cell(grid, 'p1', 'firstName');
  await first.click();

  // Typing starts editing with the typed character.
  await page.keyboard.type('Zoe');
  const editor = grid.getByRole('textbox', { name: 'Edit First name' });
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('Zoe');

  // Tab saves and opens the next editable cell.
  await page.keyboard.press('Tab');
  await expect(first).toHaveText('Zoe');
  const last = grid.getByRole('textbox', { name: 'Edit Last name' });
  await expect(last).toBeFocused();

  // Escape cancels and puts focus back on the cell.
  await page.keyboard.type('Nope');
  await page.keyboard.press('Escape');
  await expect(last).toHaveCount(0);
  await expect(cell(grid, 'p1', 'lastName')).toBeFocused();
  await expect(cell(grid, 'p1', 'lastName')).not.toHaveText('Nope');

  // Enter opens, Enter saves and moves down.
  await page.keyboard.press('Enter');
  const again = grid.getByRole('textbox', { name: 'Edit Last name' });
  await expect(again).toBeFocused();
  await again.fill('Lee');
  await page.keyboard.press('Enter');
  await expect(cell(grid, 'p1', 'lastName')).toHaveText('Lee');
  await expect(cell(grid, 'p2', 'lastName')).toBeFocused();
});

test('a failed save shows the error on the cell', async ({ page }) => {
  const grid = await openExample(page, PATH, 'CellEditing');
  await cell(grid, 'p1', 'salary').click();
  await page.keyboard.press('Enter');
  await grid.getByRole('textbox', { name: 'Edit Salary' }).fill('999999');
  await page.keyboard.press('Enter');
  const salary = cell(grid, 'p1', 'salary');
  await expect(salary).toHaveAttribute('data-edit-error', /.*/);
  await expect(salary.getByRole('img', { name: /salary band/ })).toBeVisible();
  await expect(salary).not.toContainText('999,999');
});

test('a draft survives scrolling the editing cell out of view and back', async ({ page }) => {
  const grid = await openExample(page, PATH, 'CellEditing');
  await cell(grid, 'p1', 'firstName').dblclick();
  const editor = grid.getByRole('textbox', { name: 'Edit First name' });
  await editor.fill('Draft');
  await grid.evaluate((el) => (el.scrollTop = 4000));
  await expect(cell(grid, 'p1', 'firstName')).toHaveCount(0);
  await grid.evaluate((el) => (el.scrollTop = 0));
  await expect(grid.getByRole('textbox', { name: 'Edit First name' })).toHaveValue('Draft');
});

test('pasting tab-separated text from the clipboard fills the range', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const grid = await openExample(page, PATH, 'SpreadsheetEditing');
  await cell(grid, 'l1', 'item').click();
  await page.evaluate(() => navigator.clipboard.writeText('Desk\t3\nChair\t4'));
  await page.keyboard.press('ControlOrMeta+V');
  await expect(cell(grid, 'l1', 'item')).toHaveText('Desk');
  await expect(cell(grid, 'l1', 'qty')).toHaveText('3');
  await expect(cell(grid, 'l2', 'item')).toHaveText('Chair');
  await expect(cell(grid, 'l2', 'qty')).toHaveText('4');

  // One undo step for the whole paste.
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(cell(grid, 'l1', 'item')).toHaveText('Keyboard');
  await expect(cell(grid, 'l2', 'item')).toHaveText('Mouse');
});

test('row editing saves with Enter', async ({ page }) => {
  const grid = await openExample(page, PATH, 'RowEditing');
  await cell(grid, 'p1', 'firstName').click();
  await page.keyboard.press('Enter');
  const row = grid.locator('[data-row-id="p1"]');
  await expect(row.getByRole('textbox', { name: 'Edit Last name' })).toBeVisible();
  await row.getByRole('textbox', { name: 'Edit First name' }).fill('Zed');
  await page.keyboard.press('Tab');
  await expect(row.getByRole('textbox', { name: 'Edit Last name' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(row.getByRole('textbox')).toHaveCount(0);
  await expect(cell(grid, 'p1', 'firstName')).toHaveText('Zed');
  await expect(exampleSection(page, 'RowEditing')).toContainText('Last saved row: firstName:');
});
