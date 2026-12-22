// Renders icons/icon.svg to the PNG sizes phones need. Run: node tools/make-icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const svg = readFileSync(new URL('../icons/icon.svg', import.meta.url), 'utf8');
const square = svg.replace('rx="112"', 'rx="0"'); // iOS and maskable icons get their own rounded corners

const browser = await chromium.launch();
const page = await browser.newPage();
const out = [
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['apple-touch-icon.png', 180, square],
  ['icon-maskable-512.png', 512, square],
];
for (const [name, size, src] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${src}`);
  await page.screenshot({ path: fileURLToPath(new URL(`../icons/${name}`, import.meta.url)), omitBackground: true });
  console.log('wrote', name);
}
await browser.close();
