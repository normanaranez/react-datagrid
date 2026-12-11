import { expect, test } from '@playwright/test';

test('header links to npm and GitHub with live download and star counts', async ({ page }) => {
  // Counts come from the npm and GitHub APIs; mock them so the test is stable and offline.
  await page.route('https://api.npmjs.org/downloads/point/last-week/**', (route) => {
    const old = route.request().url().includes('react-datagrid');
    return route.fulfill({ json: { downloads: old ? 200 : 1034, package: 'x' } });
  });
  await page.route('https://api.github.com/repos/normanaranez/react-gridwise', (route) =>
    route.fulfill({ json: { stargazers_count: 1520 } }),
  );
  await page.goto('/');
  const header = page.getByRole('banner');

  const npm = header.getByRole('link', { name: /npm/ });
  await expect(npm).toHaveAttribute('href', 'https://www.npmjs.com/package/@normanaranez/react-gridwise');
  await expect(npm).toContainText('1.2K');
  await expect(npm).toHaveAccessibleName('npm package, 1.2K downloads last week');
  await expect(npm).toHaveAttribute('title', '1,234 downloads last week');

  const github = header.getByRole('link', { name: /GitHub/ });
  await expect(github).toHaveAttribute('href', 'https://github.com/normanaranez/react-gridwise');
  await expect(github).toContainText('1.5K');
  await expect(github).toHaveAccessibleName('GitHub repository, 1.5K stars');
  await expect(github).toHaveAttribute('title', '1,520 stars on GitHub');
});

test('header links still show when the counts are unavailable', async ({ page }) => {
  await page.route('https://api.npmjs.org/**', (route) => route.fulfill({ status: 404, json: { error: 'not found' } }));
  await page.route('https://api.github.com/**', (route) => route.abort());
  await page.goto('/');
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'npm package' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'GitHub repository' })).toBeVisible();
});
