// M5 flow: review cards after reading a lesson; exam survives a reload and submits once.
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await b.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const all = (store) => page.evaluate((s) => new Promise((res) => { const r = indexedDB.open('law-library'); r.onsuccess = () => { const g = r.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => res(g.result); }; }), store);

await page.goto(base + '#/'); await page.waitForTimeout(800);
await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('law-library'); r.onsuccess = () => { const t = r.result.transaction('progress', 'readwrite'); t.objectStore('progress').put({ lessonId: 'ithbat:2', subject: 'ithbat', readPct: 100, completedAt: Date.now(), quizBest: 0, openedAt: Date.now() }); t.oncomplete = res; }; }));
await page.reload(); await page.waitForTimeout(1200);
console.log('home review tile:', (await page.locator('a[href="#/review"]').innerText()).replace(/\n/g, ' | '));
await page.goto(base + '#/review'); await page.waitForTimeout(1200);
await page.getByRole('button', { name: 'أظهر الجواب' }).click(); await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/m5-review.png' });
for (const g of ['جيد', 'نسيت', 'سهل']) {
  await page.getByRole('button', { name: new RegExp(g) }).first().dblclick();
  await page.waitForTimeout(300);
  const show = page.getByRole('button', { name: 'أظهر الجواب' });
  if (await show.count()) await show.click();
}
console.log('fsrs rows after 3 ratings (with double taps):', (await all('fsrs')).length);

await page.goto(base + '#/exam?s=ithbat'); await page.waitForTimeout(800);
await page.getByRole('button', { name: '20', exact: true }).click();
await page.getByRole('button', { name: '30 د' }).click();
await page.screenshot({ path: 'shots/m5-setup.png' });
await page.getByRole('button', { name: /ابدأ الامتحان/ }).click(); await page.waitForTimeout(1500);
for (let k = 0; k < 3; k++) {
  await page.locator('[role="radiogroup"] button').nth(k % 4).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'التالي' }).click();
}
await page.screenshot({ path: 'shots/m5-exam.png' });
const url = page.url();
await page.reload(); await page.waitForTimeout(1500); // the app was "killed"
const answeredAfterReload = Object.keys((await all('exams'))[0].answers).length;
console.log('same exam after reload:', page.url() === url, 'answers kept:', answeredAfterReload);
await page.getByRole('button', { name: /سلّم \(/ }).click();
await page.getByRole('button', { name: 'سلّم', exact: true }).dblclick();
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/m5-result.png', fullPage: true });
const ex = (await all('exams'))[0];
const att = (await all('attempts')).filter((a) => a.mode === 'exam');
console.log('exam status:', ex.status, 'exam attempts:', att.length, 'questions:', ex.questionIds.length);
await page.goto(base + '#/exam'); await page.waitForTimeout(600);
console.log('running exam card shown:', await page.getByText('عندك امتحان جارٍ').count(), 'errors:', errs);
await b.close();
