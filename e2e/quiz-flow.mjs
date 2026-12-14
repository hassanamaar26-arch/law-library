// M4 flow: lesson quiz with double taps → result → mistakes bank → guided mode locks.
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await b.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const idb = (store) => page.evaluate((s) => new Promise((res) => { const r = indexedDB.open('law-library'); r.onsuccess = () => { const g = r.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => res(g.result); }; }), store);

await page.goto(base + '#/s/ithbat/l/1/quiz');
await page.waitForSelector('[aria-label="الخيارات"] button');
let total = 0, shot = false;
while (true) {
  const opts = page.locator('[aria-label="الخيارات"] button');
  await opts.first().dblclick(); // double tap on the first option
  await opts.nth(1).click({ force: true }).catch(() => {}); // a second, different tap must be ignored
  total++;
  if (!shot) { await page.screenshot({ path: 'shots/q-answered.png' }); shot = true; }
  const btn = page.getByRole('button', { name: /السؤال التالي|النتيجة/ });
  const label = await btn.innerText();
  await btn.click();
  if (label.includes('النتيجة')) break;
}
await page.waitForTimeout(500);
await page.screenshot({ path: 'shots/q-result.png', fullPage: true });
const attempts = await idb('attempts');
const mistakes = await idb('mistakes');
const prog = (await idb('progress')).find((p) => p.lessonId === 'ithbat:1');
console.log({ questions: total, attempts: attempts.length, mistakes: mistakes.length, quizBest: prog?.quizBest });

await page.goto(base + '#/mistakes'); await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/q-mistakes.png' });
await page.goto(base + '#/s/ithbat'); await page.waitForTimeout(800);
await page.getByText('المسار الموجّه').click(); await page.waitForTimeout(600); console.log('switch on', await page.getByRole('switch').isChecked());
await page.locator('text=المسار الموجّه').scrollIntoViewIfNeeded();
await page.screenshot({ path: 'shots/q-guided.png' });
console.log('locked rows', await page.locator('button[aria-label$="مقفول"]').count(), 'errors', errs);
await page.goto(base + '#/'); await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/q-home.png' });
await b.close();
