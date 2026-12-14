// M7: every subject tool once.
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await b.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const shot = (f) => page.screenshot({ path: `shots/m7-${f}.png` });

await page.goto(base + '#/s/mawarith/tools'); await page.waitForTimeout(1000);
await page.getByRole('button', { name: 'أضف بنت', exact: true }).click();
await page.getByLabel(/التركة/).fill('90000000');
await page.locator('figure').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
console.log('calculator:', (await page.locator('figure').innerText()).replace(/\s+/g, ' ').slice(0, 160));
await shot('calc');
await page.getByRole('tab', { name: 'مسألة عشوائية' }).click();
await page.getByRole('button', { name: 'أظهر الحل' }).click(); await page.waitForTimeout(300);
await page.evaluate(() => scrollTo(0, 0)); await shot('random');

await page.goto(base + '#/s/uqubat/tools'); await page.waitForTimeout(1000);
await page.locator('h2:has-text("ما التكييف") + div button').first().click();
await page.getByRole('button', { name: /^م\d+/ }).first().click(); await page.waitForTimeout(300);
await shot('takyeef');
console.log('takyeef verdict:', await page.getByRole('status').innerText().then((t) => t.split('\n')[0]));

await page.goto(base + '#/s/uqud/tools'); await page.waitForTimeout(1000);
await page.locator('.grid button').first().click(); await page.waitForTimeout(300);
await shot('drill');
await page.getByRole('tab', { name: 'المقارنات' }).click(); await page.waitForTimeout(300);
await shot('compare');

await page.goto(base + '#/s/sharikat/tools'); await page.waitForTimeout(1500);
await shot('gallery');
await page.locator('main .grid button').first().click(); await page.waitForTimeout(800);
await shot('gallery-open');
await page.getByRole('button', { name: 'التالية' }).click(); await page.waitForTimeout(300);
console.log('gallery page 2 title:', await page.locator('[role=dialog] span').first().innerText());

await page.goto(base + '#/court'); await page.waitForTimeout(1000);
await shot('court');
console.log('court stories:', await page.locator('section[aria-label="كل القضايا"] a').count(), 'errors:', errs);
await b.close();
