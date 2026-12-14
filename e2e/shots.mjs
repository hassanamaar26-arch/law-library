// Screenshots + print-to-PDF evidence. Usage: node e2e/shots.mjs <baseUrl> <outDir>
import { chromium } from '@playwright/test';
const [base = 'http://localhost:4173/', out = 'shots'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
for (const [name, w, h] of [['phone', 360, 800], ['desktop', 1280, 800]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const [route, file] of [['#/', 'home'], ['#/spike/print', 'print-spike']]) {
    await page.goto(base + route);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${file}-${name}.png`, fullPage: file === 'home' });
  }
  if (name === 'desktop') {
    await page.goto(base + '#/spike/print');
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: `${out}/print-spike.pdf`, preferCSSPageSize: true, printBackground: true });
  }
  console.log(name, errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
  await page.close();
}
await browser.close();
