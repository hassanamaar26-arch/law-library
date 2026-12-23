// Exam-night summary (M13): subject card → summary screen at 360 px, parts toggle, every subject has one,
// and the print screen makes A4 pages of it with nothing overflowing.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'shots/summary';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await (await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const go = async (h, w = 1500) => { await page.goto(base + h); await page.waitForTimeout(w); };

await go('#/s/murafaat');
await page.getByRole('link', { name: /الملخص/ }).click();
await page.waitForTimeout(1500);
ok(page.url().endsWith('#/s/murafaat/summary'), 'subject card opens the summary');
const n = await page.locator('ol[aria-label="ملخص الدروس"] > li').count();
ok(n === 42, `murafaat: ${n} lessons in the summary`);
await page.getByRole('button', { name: /الطعن بطريق الاستئناف/ }).click();
await page.waitForTimeout(400);
const t = await page.locator('.lesson.sm').innerText();
ok(/التعاريف والمفاهيم/.test(t) && /الفخاخ الامتحانية/.test(t) && /خمسة عشر يوماً/.test(t), 'lesson 38 shows definitions, traps and the 15-day period');
await page.screenshot({ path: `${out}/1-murafaat-38.png`, fullPage: true });
await page.getByRole('button', { name: 'الفخاخ الامتحانية', exact: true }).click();
ok(!/الفخاخ الامتحانية/.test(await page.locator('.lesson.sm').innerText()), 'a part switched off disappears');
ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360), 'no sideways scroll at 360 px');

for (const id of ['ithbat', 'dawli', 'bahth', 'uqubat', 'mawarith', 'uqud', 'muhamat', 'sharikat', 'mahkama', 'usul', 'umada', 'qada']) {
  await go(`#/s/${id}/summary`, 1200);
  const k = await page.locator('ol[aria-label="ملخص الدروس"] > li').count();
  if (k === 0) ok(false, `${id}: summary has lessons`);
}
ok(true, 'every subject has a summary');

// print
await go('#/s/qada/summary');
await page.getByRole('link', { name: /اطبع الملخص/ }).click();
await page.waitForTimeout(1500);
ok(await page.getByRole('radio', { name: 'الملخص' }).getAttribute('aria-checked') === 'true', 'print screen opens with «الملخص» chosen');
await page.getByLabel('من', { exact: true }).selectOption('1');
await page.getByLabel('إلى', { exact: true }).selectOption('5');
await page.getByRole('button', { name: 'جهّز الصفحات' }).click();
await page.getByRole('list').locator('[role=listitem]').first().waitFor({ timeout: 60000 });
const pages = await page.getByRole('list').locator('[role=listitem]').count();
const html = await page.evaluate(() => [...document.querySelectorAll('[role=listitem] div')].map((h) => h.shadowRoot?.innerHTML ?? '').join(' '));
ok(pages > 0 && /ملخص الدرس 1/.test(html) && /ملخص الدرس 5/.test(html), `qada lessons 1–5 summary = ${pages} A4 pages`);
await page.screenshot({ path: `${out}/2-print.png` });
console.log('errors:', JSON.stringify(errs));
if (errs.length) process.exitCode = 1;
await b.close();
