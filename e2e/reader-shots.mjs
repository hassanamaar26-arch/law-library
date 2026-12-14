import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await b.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
for (const [r, f] of [['#/s/ithbat/l/5', 'ithbat5'], ['#/s/mawarith/l/5', 'maw5'], ['#/s/qada/l/36', 'qada36'], ['#/s/uqubat/l/4', 'uqubat4'], ['#/s/mahkama/l/1', 'mahk1'], ['#/s/uqud/l/1', 'uqud1']]) {
  await page.goto('http://localhost:4173/' + r);
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `shots/r-${f}.png` });
  await page.evaluate(() => window.scrollTo(0, 1400));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `shots/r-${f}-b.png` });
}
// resume: leave ithbat 5 at 50% then come back
await page.goto('http://localhost:4173/#/s/ithbat/l/7');
await page.waitForTimeout(1200);
await page.evaluate(() => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2));
await page.waitForTimeout(2600);
await page.goto('http://localhost:4173/#/s/ithbat');
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/r-subject-after.png' });
await page.goto('http://localhost:4173/#/s/ithbat/l/7');
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/r-resume.png' });
console.log('scrollY after resume', await page.evaluate(() => scrollY), 'errors', errs);
await b.close();
