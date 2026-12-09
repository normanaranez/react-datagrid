import { expect, test } from '@playwright/test';
import { drag, exampleSection, header, leafOrder, openExample } from './helpers';

test.beforeEach(async ({ page }) => {
  // Start each test with empty storage, but keep it across reloads within a test.
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-started')) {
      localStorage.clear();
      sessionStorage.setItem('e2e-started', '1');
    }
  });
});

test('sorts on header click and adds a secondary sort with shift', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  const lastName = header(grid, 'lastName');
  await lastName.click();
  await expect(lastName).toHaveAttribute('aria-sort', 'ascending');
  const first = await grid.locator('[role="gridcell"][data-col-id="lastName"]').first().textContent();
  expect(first).toBe('Allen');
  await lastName.click();
  await expect(lastName).toHaveAttribute('aria-sort', 'descending');
  await header(grid, 'firstName').click({ modifiers: ['Shift'] });
  await expect(header(grid, 'firstName')).toHaveAttribute('aria-sort', 'ascending');
  await expect(lastName).toHaveAttribute('aria-sort', 'descending');
});

test('sorts with Enter on a focused header', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  await header(grid, 'email').focus();
  await page.keyboard.press('Enter');
  await expect(header(grid, 'email')).toHaveAttribute('aria-sort', 'ascending');
});

test('drag moves a child among its siblings only', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  expect((await leafOrder(grid)).slice(0, 3)).toEqual(['firstName', 'lastName', 'email']);
  // Within the Name group: allowed.
  await drag(page, header(grid, 'lastName'), header(grid, 'firstName'), 0.1);
  await expect.poll(async () => (await leafOrder(grid)).slice(0, 2)).toEqual(['lastName', 'firstName']);
  // Out of the group, onto a top-level column: refused.
  await drag(page, header(grid, 'firstName'), header(grid, 'email'), 0.75);
  await page.waitForTimeout(200);
  expect((await leafOrder(grid)).slice(0, 3)).toEqual(['lastName', 'firstName', 'email']);
});

test('dragging a group moves all its children', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  await drag(page, header(grid, 'name'), header(grid, 'email'), 0.9);
  await expect.poll(async () => (await leafOrder(grid)).slice(0, 3)).toEqual(['email', 'firstName', 'lastName']);
});

test('locked column cannot be moved or passed', async ({ page }) => {
  const grid = await openExample(page, '/features/drag-and-drop', 'DragAndDrop');
  await drag(page, header(grid, 'email'), header(grid, 'id'), 0.1);
  await page.waitForTimeout(200);
  expect((await leafOrder(grid))[0]).toBe('id');
});

test('keyboard drag and drop', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  await header(grid, 'firstName').focus();
  // dnd-kit needs a frame between pick-up, move and drop.
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await leafOrder(grid)).slice(0, 2)).toEqual(['lastName', 'firstName']);
});

test('resizes a column by dragging its edge', async ({ page }) => {
  const grid = await openExample(page, '/features/resizing', 'Resizing');
  const email = header(grid, 'email');
  const before = (await email.boundingBox())!.width;
  const handle = email.getByRole('separator');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await email.boundingBox())!.width).toBeGreaterThan(before + 60);
});

test('pins a column from the header menu and it stays put on horizontal scroll', async ({ page }) => {
  const grid = await openExample(page, '/features/virtualization', '100,000 rows × 49 columns');
  const email = header(grid, 'email');
  await email.hover();
  await email.getByRole('button', { name: /menu/i }).click();
  await page.getByRole('menuitemcheckbox', { name: /pin left/i }).click();
  const x0 = (await email.boundingBox())!.x;
  await grid.evaluate((el) => (el.scrollLeft = 2000));
  await page.waitForTimeout(150);
  expect(Math.abs((await email.boundingBox())!.x - x0)).toBeLessThan(2);
  // Center columns are virtualized: columns scrolled into view are rendered, far ones are not.
  await expect(grid.locator('[data-col-id="m8"]').first()).toBeAttached();
  await expect(grid.locator('[data-col-id="m38"]')).toHaveCount(0);
});

test('global search filters rows', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  const section = exampleSection(page, 'GroupedColumns');
  await section.getByRole('searchbox').fill('Lamarr');
  await expect.poll(async () => grid.locator('[role="gridcell"][data-col-id="lastName"]').allTextContents()).toEqual(
    expect.arrayContaining(['Lamarr']),
  );
  const names = await grid.locator('[role="gridcell"][data-col-id="lastName"]').allTextContents();
  expect(names.every((n) => n === 'Lamarr')).toBe(true);
});

test('copies a cell range as TSV', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const grid = await openExample(page, '/features/cell-range', 'CellRange');
  const from = grid.locator('[role="row"][data-index="0"] [data-col-id="firstName"]');
  const to = grid.locator('[role="row"][data-index="1"] [data-col-id="lastName"]');
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 5, a.y + 5);
  await page.mouse.down();
  await page.mouse.move(b.x + 5, b.y + 5, { steps: 5 });
  await page.mouse.up();
  await expect(grid.locator('[data-range]')).toHaveCount(4);
  await page.keyboard.press('ControlOrMeta+C');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.trim().split(/\r?\n/)).toEqual(['First name\tLast name', 'Katherine\tLovelace', 'Hedy\tLiskov']);
});

test('exports CSV with grouped header rows', async ({ page }) => {
  await openExample(page, '/features/export', 'Export');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('people.csv');
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(c as Buffer);
  const lines = Buffer.concat(chunks).toString('utf8').replace(/^﻿/, '').split(/\r?\n/);
  expect(lines[0]).toContain('Name');
  expect(lines[1]).toContain('First name');
  expect(lines.length).toBeGreaterThan(1000);
});

test('persists layout across reloads', async ({ page }) => {
  const grid = await openExample(page, '/features/persistence', 'Persistence');
  // Click the label: the menu buttons cover the trailing half of this narrow column.
  await header(grid, 'age').click({ position: { x: 12, y: 12 } });
  await expect(header(grid, 'age')).toHaveAttribute('aria-sort', 'ascending');
  await page.waitForTimeout(500); // persistence is debounced
  await page.reload();
  const again = await openExample(page, '/features/persistence', 'Persistence');
  await expect(header(again, 'age')).toHaveAttribute('aria-sort', 'ascending');
});

test('undo restores the previous layout', async ({ page }) => {
  const grid = await openExample(page, '/features/grouped-columns', 'GroupedColumns');
  await header(grid, 'email').click();
  await expect(header(grid, 'email')).toHaveAttribute('aria-sort', 'ascending');
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(header(grid, 'email')).toHaveAttribute('aria-sort', 'none');
});

test('RTL puts start-pinned columns on the right', async ({ page }) => {
  const grid = await openExample(page, '/features/i18n-rtl', 'I18nRtl');
  const gridBox = (await grid.boundingBox())!;
  const first = (await header(grid, 'firstName').boundingBox())!;
  expect(first.x + first.width).toBeGreaterThan(gridBox.x + gridBox.width - 30);
});

test('infinite scroll loads more rows', async ({ page }) => {
  const grid = await openExample(page, '/features/infinite-scroll', 'InfiniteScroll');
  const section = exampleSection(page, 'InfiniteScroll');
  await expect(section.getByText(/100 of 100,000 rows/)).toBeVisible();
  await grid.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(section.getByText(/200 of 100,000 rows/)).toBeVisible({ timeout: 5000 });
});

test('sidebar hides a column', async ({ page }) => {
  const grid = await openExample(page, '/features/sidebar', 'Sidebar');
  const section = exampleSection(page, 'Sidebar');
  await section.getByRole('checkbox', { name: 'Email' }).uncheck();
  await expect(header(grid, 'email')).toHaveCount(0);
});
