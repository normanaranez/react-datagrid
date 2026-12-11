// Renders the favicon set from public/logo.png with Playwright's Chromium (no image library needed).
// Run in the Playwright Docker image (local Chromium lacks system libraries):
//   docker run --rm --user "$(id -u):$(id -g)" -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.65.2-noble node apps/docs/scripts/make-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const pub = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url));
const dataUrl = (f) => `data:image/png;base64,${readFileSync(pub(f)).toString('base64')}`;

// [output, source, width, height, padding ratio, background]. Height null keeps the aspect ratio.
const icons = [
  ['favicon-16x16.png', 'logo.png', 16, 16, 0, null],
  ['favicon-32x32.png', 'logo.png', 32, 32, 0, null],
  ['android-chrome-192x192.png', 'logo.png', 192, 192, 0.04, null],
  ['android-chrome-512x512.png', 'logo.png', 512, 512, 0.04, null],
  // iOS fills transparency with black, so the touch icon gets the logo navy behind it.
  ['apple-touch-icon.png', 'logo.png', 180, 180, 0.1, '#010A21'],
  // Small copies for the header (28px tall) and brand mark (up to 80px), at 2x for sharp screens.
  ['brand/wordmark-light.png', 'logo_with_name.png', null, 64, 0, null],
  ['brand/wordmark-dark.png', 'logo_with_name_dark.png', null, 64, 0, null],
  ['brand/icon-160.png', 'logo.png', 160, null, 0, null],
  ['brand/bmc-qr.png', 'bmc_qr.png', 224, 224, 0, '#FFFFFF'],
];

mkdirSync(pub('brand'), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, source, width, height, pad, bg] of icons) {
  const logo = dataUrl(source);
  const data = await page.evaluate(
    async ({ logo, width, height, pad, bg }) => {
      const img = new Image();
      img.src = logo;
      await img.decode();
      const W = width ?? Math.round((img.width * height) / img.height);
      const H = height ?? Math.round((img.height * width) / img.width);
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      if (bg) {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.imageSmoothingQuality = 'high';
      const scale = Math.min((W * (1 - pad * 2)) / img.width, (H * (1 - pad * 2)) / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      return c.toDataURL('image/png').split(',')[1];
    },
    { logo, width, height, pad, bg },
  );
  writeFileSync(pub(file), Buffer.from(data, 'base64'));
  console.log('wrote', file);
}
await browser.close();
