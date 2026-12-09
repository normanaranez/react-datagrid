import { expect, test } from '@playwright/test';
import { exampleSection, openExample } from './helpers';

// Baselines are per-OS; regenerate with `pnpm test:e2e --update-snapshots` on Linux (CI).
for (const theme of ['default', 'material', 'antd', 'bootstrap', 'chakra', 'shadcn']) {
  for (const mode of ['light', 'dark']) {
    test(`theme ${theme} ${mode}`, async ({ page }) => {
      await openExample(page, '/theming', 'Theming');
      const section = exampleSection(page, 'Theming');
      await section.getByRole('combobox', { name: 'Theme' }).selectOption(theme);
      await section.getByRole('combobox', { name: 'Mode' }).selectOption(mode);
      await page.waitForTimeout(200);
      await expect(section).toHaveScreenshot(`${theme}-${mode}.png`);
    });
  }
}
