import { expect, type Locator, type Page } from '@playwright/test';

/** The grid inside the example section with this title. */
export function exampleGrid(page: Page, title: string): Locator {
  return page.locator('section', { has: page.getByRole('heading', { name: title, exact: true }) }).getByRole('grid');
}

export function exampleSection(page: Page, title: string): Locator {
  return page.locator('section', { has: page.getByRole('heading', { name: title, exact: true }) });
}

export async function openExample(page: Page, path: string, title: string): Promise<Locator> {
  await page.goto(path);
  const grid = exampleGrid(page, title);
  await expect(grid.getByRole('row').nth(2)).toBeVisible();
  return grid;
}

/** Leaf header ids in display order (only rendered ones). */
export async function leafOrder(grid: Locator): Promise<string[]> {
  return grid
    .locator('[role="columnheader"]:not([data-header-group])')
    .evaluateAll((els) =>
      els
        .map((el) => ({ id: el.getAttribute('data-col-id') ?? '', x: el.getBoundingClientRect().left }))
        .filter((h) => h.id && !h.id.startsWith('__'))
        .sort((a, b) => a.x - b.x)
        .map((h) => h.id),
    );
}

export function header(grid: Locator, id: string): Locator {
  return grid.locator(`[role="columnheader"][data-col-id="${id}"]`);
}

/** Pointer drag with intermediate moves so dnd-kit's activation distance is passed. */
export async function drag(page: Page, from: Locator, to: Locator, offsetX = 0.25) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('element not visible');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2, { steps: 3 });
  await page.mouse.move(b.x + b.width * offsetX, b.y + b.height / 2, { steps: 12 });
  await page.waitForTimeout(100);
  await page.mouse.up();
}
