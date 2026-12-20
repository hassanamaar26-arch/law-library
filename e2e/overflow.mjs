// Fails if any screen is wider than a 360 px phone (horizontal scrolling).
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4173/';
const routes = ['#/', '#/s/ithbat', '#/s/murafaat/l/5', '#/s/mawarith/l/5', '#/s/qada/l/36', '#/s/uqubat/l/4', '#/s/ithbat/l/1/quiz', '#/mistakes', '#/review', '#/exam', '#/search?q=%D8%A7%D9%84%D8%AD%D8%AC%D8%B2', '#/s/sharikat/l/3', '#/s/mawarith/tools', '#/s/uqubat/tools', '#/s/uqud/tools', '#/s/sharikat/tools', '#/s/mahkama/tools', '#/court', '#/progress', '#/settings', '#/print', '#/print/new', '#/s/umada', '#/s/umada/l/25', '#/s/ithbat/essays', '#/s/ithbat/l/17/essays', '#/mistakes/essays'];
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const page = await b.newPage({ viewport: { width: 360, height: 800 } });
let bad = 0;
for (const r of routes) {
  await page.goto(base + r);
  await page.waitForTimeout(1500);
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  if (w > 360) bad++;
  console.log(w > 360 ? 'OVERFLOW' : 'ok      ', w, r);
}
await b.close();
process.exit(bad ? 1 : 0);
