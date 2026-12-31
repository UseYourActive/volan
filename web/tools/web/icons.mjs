// Makes the pictures for the home screen from public/icon.svg. Run it again after a change of that file.
// Usage: node tools/web/icons.mjs      (needs the browser of the tests: npm run browser)
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const rounded = readFileSync('public/icon.svg', 'utf8');
// The phone cuts these itself: colour up to the edge, or black corners appear behind its own round ones
const whole = rounded.replace(/ rx="[^"]*"/, '');
if (whole === rounded) throw new Error('public/icon.svg has no round corners any more; look at this script');

const ICONS = [
  ['icon-192.png', 192, rounded],
  ['icon-512.png', 512, rounded],
  ['icon-maskable-512.png', 512, whole],
  ['apple-touch-icon.png', 180, whole],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, svg] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: `public/${name}`, omitBackground: svg === rounded });
}
await browser.close();
