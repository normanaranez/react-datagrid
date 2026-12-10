import { expect, test, type Locator, type Page } from '@playwright/test';
import { drag, exampleSection, header } from './helpers';

async function open(page: Page, title: string) {
  await page.goto('/advanced/row-grouping');
  const section = exampleSection(page, title);
  // role="treegrid" while grouped, "grid" when not.
  const grid = section.locator('[role="grid"], [role="treegrid"]');
  await expect(grid.locator('[role="row"][aria-level="1"]').first()).toBeVisible();
  return { section, grid };
}

const groupRow = (grid: Locator, text: string) => grid.locator('[role="row"][aria-expanded]', { hasText: text }).first();

test('client: drag a header onto the group bar, totals and group selection', async ({ page }) => {
  const { section, grid } = await open(page, 'RowGroupingGrid');
  const bar = section.getByRole('region', { name: 'Group by this column' });

  // Starts grouped by department; swap it for country by dragging the header.
  await bar.getByRole('button', { name: 'Ungroup Department' }).click();
  await expect(grid.locator('[role="row"][aria-expanded]')).toHaveCount(0);
  await drag(page, header(grid, 'country'), bar, 0.5);
  await expect(bar).toContainText('Country');
  await expect(groupRow(grid, 'Country: France')).toContainText(/\(\d+\)/);

  // The footer shows the salary total over all 2,000 rows.
  await expect(grid.locator('[role="row"]', { hasText: 'Total' }).last()).toContainText('$');

  // Ticking a group selects every row inside it, collapsed or not.
  const france = groupRow(grid, 'Country: France');
  await france.getByRole('checkbox').check();
  await expect(france.getByRole('checkbox')).toBeChecked();
  await france.getByRole('button', { name: 'Expand row' }).click();
  const firstChild = grid.locator('[role="row"][aria-level="2"]').first();
  await expect(firstChild).toHaveAttribute('aria-selected', 'true');
});

test('server: arrow keys open a group and its rows load', async ({ page }) => {
  const { grid } = await open(page, 'ServerGroupingGrid');
  // groupDefaultExpanded={1}: countries open and show their departments, which stay closed.
  const firstClosed = grid.locator('[role="row"][aria-level="2"][aria-expanded="false"]').first();
  await expect(firstClosed).toBeVisible();
  // Pin the row by id: the "closed" locator would move on to the next group once this one opens.
  const id = await firstClosed.getAttribute('data-row-id');
  const department = grid.locator(`[role="row"][data-row-id=${JSON.stringify(id)}]`);
  await department.locator('[data-col-id="firstName"]').click();
  await page.keyboard.press('ArrowRight');
  await expect(department).toHaveAttribute('aria-expanded', 'true');
  // The group's rows load through fetchPage({ groupKeys }).
  await expect(grid.locator('[role="row"][aria-level="3"]:not([aria-busy])').first()).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(department).toHaveAttribute('aria-expanded', 'false');
  await expect(grid.locator('[role="row"][aria-level="3"]')).toHaveCount(0);
});
