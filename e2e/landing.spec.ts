import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://api.npmjs.org/**', (r) => r.fulfill({ json: { downloads: 617 } }));
  await page.route('https://api.github.com/**', (r) => r.fulfill({ json: { stargazers_count: 12 } }));
});

test('the hero has the headline, both calls to action and a live, sortable grid', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The fast, flexible React data grid');
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', /\/getting-started$/);
  await expect(page.getByRole('link', { name: 'Try the playground' })).toHaveAttribute('href', /\/playground$/);
  const grid = page.getByRole('grid', { name: 'Live market prices (mock data)' });
  await expect(grid).toBeVisible();
  const header = grid.getByRole('columnheader', { name: /^Price/ });
  await header.click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
});

test('the hero content is centred, not stuck to the left edge', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/');
  const box = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
  const centre = box.x + box.width / 2;
  expect(Math.abs(centre - 800)).toBeLessThan(40);
});

test('the virtualization card keeps the DOM small with 100,000 rows', async ({ page }) => {
  await page.goto('/');
  // The card's grid mounts only when scrolled near, like a visitor would.
  await page.getByRole('heading', { name: '100,000 rows, smooth' }).scrollIntoViewIfNeeded();
  const grid = page.getByRole('grid', { name: '100,000 orders' });
  await expect(grid).toBeVisible();
  const rows = await grid.locator('[role="row"][aria-rowindex]').count();
  expect(rows).toBeGreaterThan(5);
  expect(rows).toBeLessThan(60);
});

test('the performance showcase loads 100k rows and reports a render time', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load 100K rows' }).click();
  await expect(page.getByRole('grid', { name: 'Performance test grid' })).toBeVisible();
  await expect(page.getByText(/^\d+ ms$/).first()).toBeVisible();
});

test('the comparison table and the sponsor links are present', async ({ page }) => {
  await page.goto('/');
  const table = page.getByRole('table', { name: /Feature comparison/ });
  await expect(table.getByRole('columnheader', { name: 'AG Grid Community' })).toBeVisible();
  await expect(page.locator('main a[href="https://github.com/sponsors/normanaranez"]').first()).toBeVisible();
  await expect(page.locator('main a[href="https://buymeacoffee.com/normanaranez"]').first()).toBeVisible();
});

test('the comparison table shows master-detail as included', async ({ page }) => {
  await page.goto('/');
  const table = page.getByRole('table', { name: /Feature comparison/ });
  const row = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Master-detail rows' }) });
  await expect(row.getByRole('cell').first()).toHaveText('Yes');
});

test('the comparison table shows cell editing as included', async ({ page }) => {
  await page.goto('/');
  const table = page.getByRole('table', { name: /Feature comparison/ });
  const row = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Cell editing' }) });
  // The first cell after the feature name is GridWise.
  await expect(row.getByRole('cell').first()).toHaveText('Yes');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`the home page has no axe violations in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('grid', { name: 'Live market prices (mock data)' })).toBeVisible();
    await page.waitForTimeout(500);
    // The hero, header and footer: what every visitor sees.
    const results = await new AxeBuilder({ page }).include('header').include('.ov-hero').include('footer').analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help} — ${v.nodes[0]?.target}`)).toEqual([]);
  });
}

for (const width of [1440, 1280, 1180, 390]) {
  test(`nothing on the home page overflows sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    // Mount every lazy section, like a visitor scrolling down.
    const h = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 700) await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // Grids must also stay inside the window (a clipped grid doesn't widen the page, but it's still broken).
    const sticking = await page.evaluate(() =>
      [...document.querySelectorAll('main [role="grid"], main [role="treegrid"]')]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        .map((el) => el.getAttribute('aria-label')),
    );
    expect(sticking).toEqual([]);
  });
}

test('the sponsors section lists three empty tiers that invite sponsors', async ({ page }) => {
  await page.goto('/');
  const section = page.getByRole('region', { name: 'Sponsors' });
  await section.scrollIntoViewIfNeeded();
  for (const tier of ['Champions', 'Partners', 'Backers']) {
    const group = section.getByRole('group', { name: tier });
    await expect(group).toBeVisible();
    await expect(group.getByRole('link', { name: `Become a ${tier.slice(0, -1)}` })).toHaveAttribute(
      'href',
      'https://github.com/sponsors/normanaranez',
    );
  }
});
