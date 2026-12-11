import { expect, test } from '@playwright/test';

const bg = (page: import('@playwright/test').Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe('brand theme', () => {
  test('dark system preference is applied before the app script runs (no flash)', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    // With the app bundle blocked, only the inline head script can set the class.
    await page.route('**/assets/*.js', (r) => r.abort());
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });

  test('a stored light choice wins over a dark system preference', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('docs:mode', 'light'));
    await page.goto('/getting-started');
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    expect(await bg(page)).toBe('rgb(255, 255, 255)');
  });

  test('dark mode uses the logo navy background', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/getting-started');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    expect(await bg(page)).toBe('rgb(1, 10, 33)');
  });
});

test.describe('site shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://api.npmjs.org/**', (r) => r.fulfill({ json: { downloads: 10 } }));
    await page.route('https://api.github.com/**', (r) => r.fulfill({ json: { stargazers_count: 3 } }));
  });

  test('the header links to GitHub Sponsors and to Buy Me a Coffee', async ({ page }) => {
    await page.goto('/getting-started');
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: /^Sponsor/ })).toHaveAttribute('href', 'https://github.com/sponsors/normanaranez');
    await expect(header.getByRole('link', { name: /Buy me a coffee/i })).toHaveAttribute('href', 'https://buymeacoffee.com/normanaranez');
  });

  test('the theme toggle cycles system, light and dark and remembers the choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/getting-started');
    const toggle = page.getByRole('banner').getByRole('button', { name: /^Color theme/ });
    await expect(toggle).toHaveAccessibleName('Color theme: system');
    await toggle.click();
    await expect(toggle).toHaveAccessibleName('Color theme: light');
    await toggle.click();
    await expect(toggle).toHaveAccessibleName('Color theme: dark');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.getByRole('banner').getByRole('button', { name: /^Color theme/ })).toHaveAccessibleName('Color theme: dark');
  });

  test('the favicon set is served', async ({ page, request }) => {
    await page.goto('/getting-started');
    for (const sel of ['link[rel="icon"][sizes="32x32"]', 'link[rel="icon"][sizes="16x16"]', 'link[rel="apple-touch-icon"]', 'link[rel="manifest"]']) {
      const href = await page.locator(sel).getAttribute('href');
      expect(href, sel).toBeTruthy();
      const res = await request.get(href!);
      expect(res.status(), `${sel} → ${href}`).toBe(200);
      // The preview server answers unknown paths with the app's HTML, so check the type too.
      expect(res.headers()['content-type'], `${sel} → ${href}`).not.toContain('text/html');
    }
  });

  test('the footer links to GitHub, npm and both sponsor pages', async ({ page }) => {
    await page.goto('/getting-started');
    const footer = page.getByRole('contentinfo');
    for (const href of [
      'https://github.com/normanaranez/react-gridwise',
      'https://www.npmjs.com/package/@normanaranez/react-gridwise',
      'https://github.com/sponsors/normanaranez',
      'https://buymeacoffee.com/normanaranez',
    ]) {
      await expect(footer.locator(`a[href="${href}"]`).first()).toBeVisible();
    }
  });
});
