// Screenshots (phone 360 + desktop 1280) of the given routes, empty and with sample progress.
// Usage: node e2e/shots.mjs <baseUrl> <outDir> [route=name ...]
import { chromium } from '@playwright/test';
const [base = 'http://localhost:4173/', out = 'shots', ...rest] = process.argv.slice(2);
const routes = rest.length ? rest.map((r) => r.split('=')) : [['#/', 'home']];
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });

async function seed(page) {
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('law-library');
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('progress', 'readwrite');
      const st = tx.objectStore('progress');
      const now = Date.now();
      for (let n = 1; n <= 4; n++) st.put({ lessonId: `ithbat:${n}`, subject: 'ithbat', readPct: 100, completedAt: now - n * 1e6, quizBest: 90, openedAt: now - n * 1e6 });
      st.put({ lessonId: 'ithbat:5', subject: 'ithbat', readPct: 62, quizBest: 0, openedAt: now });
      for (let n = 1; n <= 24; n++) st.put({ lessonId: `muhamat:${n}`, subject: 'muhamat', readPct: 100, completedAt: now - 1e9, quizBest: 80, openedAt: now - 1e9 });
      tx.oncomplete = () => resolve(null);
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  }));
}

for (const [name, w, h] of [['phone', 360, 800], ['desktop', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const state of ['empty', 'seeded']) {
    for (const [route, file] of routes) {
      await page.goto(base + route);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}/${file}-${state}-${name}.png`, fullPage: true });
    }
    if (state === 'empty') { await seed(page); await page.reload(); }
  }
  console.log(name, errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
  await ctx.close();
}
await browser.close();
