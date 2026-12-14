// M10 UI break-it: bad routes, hostile search input, offline after first visit.
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const routes = ['#/s/nope', '#/s/ithbat/l/999', '#/s/ithbat/l/abc', '#/s/ithbat/l/1/quiz?x=1', '#/s/nope/l/1/quiz', '#/s/nope/tools', '#/exam/run/does-not-exist', '#/review?s=nope', '#/mistakes/practice?s=nope', '#/no/such/page'];
for (const r of routes) {
  await page.goto(base + r); await page.waitForTimeout(1200);
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 70);
  console.log(r.padEnd(32), '|', text || '(blank page)');
}
for (const q of ['(((', '.*+?^${}()|[]\\', '<img src=x onerror=alert(1)>', 'ا'.repeat(5000), '٤٠٥']) {
  await page.goto(base + '#/search?q=' + encodeURIComponent(q)); await page.waitForTimeout(1500);
  console.log('search', JSON.stringify(q.slice(0, 20)).padEnd(26), '| results:', await page.locator('main a, main section button').count(), '| alert-injected:', await page.evaluate(() => !!document.querySelector('img[src="x"]')));
}
// offline: first visit online, then cut the network and open a subject never opened before
await page.goto(base + '#/'); await page.waitForTimeout(4000); // let the service worker precache
await ctx.setOffline(true);
await page.goto(base + '#/s/dawli/l/3'); await page.waitForTimeout(2500);
console.log('offline lesson:', (await page.locator('article h1').first().innerText().catch(() => '(none)')));
await page.goto(base + '#/search?q=' + encodeURIComponent('معاهدة')); await page.waitForTimeout(2500);
console.log('offline search (never searched online):', (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 90));
await ctx.setOffline(false);
console.log('page errors:', errs);
await b.close();
