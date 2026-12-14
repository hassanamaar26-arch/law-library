// The print screen end to end at 360 px: build a list from three subjects, choose pages by typing and
// by tapping, edit and reorder, then print. The printed file is captured (window.__printSink),
// turned into a PDF by Chrome, and checked: PDF pages = pages chosen, no page overflows, numbering.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'shots/print-studio';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const go = async (h, w = 1500) => { await page.goto(base + h); await page.waitForTimeout(w); };

async function addPart(subject, kind, lessons, pick) {
  await go('#/print');
  await page.getByRole('link', { name: /أضف جزءاً/ }).click();
  await page.waitForTimeout(800);
  await page.getByLabel('المادة').selectOption(subject);
  await page.waitForTimeout(800);
  await page.getByRole('radio', { name: kind }).click();
  await page.waitForTimeout(400);
  if (lessons) { await page.getByLabel('من', { exact: true }).selectOption(String(lessons[0])); await page.getByLabel('إلى', { exact: true }).selectOption(String(lessons[1])); }
  await page.getByRole('button', { name: 'جهّز الصفحات' }).click();
  await page.getByRole('list').locator('[role=listitem]').first().waitFor({ timeout: 60000 });
  const n = await page.getByRole('list').locator('[role=listitem]').count();
  await pick(n);
  return n;
}

// 1. empty
await go('#/print');
ok((await page.locator('body').innerText()).includes('القائمة فارغة'), 'empty list explains what to do');
await shot('1-empty');

// 2. part A: umada text, lessons 1–3, pages 2–4 by typing
const nA = await addPart('umada', 'نص الدروس', [1, 3], async () => {
  await page.getByLabel('من صفحة').fill('2'); await page.getByLabel('إلى صفحة').fill('4'); await page.getByLabel('إلى صفحة').blur();
});
ok(nA >= 4, `umada lessons 1–3 = ${nA} A4 pages`);
await page.waitForTimeout(1200);
await shot('2-pages');
await page.getByRole('button', { name: /أضف للقائمة \(3 صفحات\)/ }).click();
await page.waitForTimeout(800);

// 3. part B: ithbat answers, lesson 1, pages by tapping 1 then 2
const nB = await addPart('ithbat', 'الأسئلة مع الأجوبة', [1, 1], async () => {
  const t = page.getByRole('list').locator('[role=listitem]');
  await t.nth(0).click(); await t.nth(1).click();
});
ok(nB >= 2, `ithbat lesson-1 answers = ${nB} pages`);
await page.getByRole('button', { name: /أضف للقائمة \(2 صفحات\)/ }).click();
await page.waitForTimeout(800);

// 4. part C: sharikat pictures 3–5 (one picture per page)
const nC = await addPart('sharikat', 'ملخصات الصور', [3, 5], async () => {});
ok(nC === 3, `3 pictures = 3 pages (${nC})`);
await page.getByRole('button', { name: /أضف للقائمة \(3 صفحات\)/ }).click();
await page.waitForTimeout(1000);
let text = await page.locator('main').innerText();
ok(text.includes('اطبع الكل (8 صفحة)'), 'list total = 3 + 2 + 3 = 8 pages');
await shot('3-list');

// 5. reorder and edit (part A → pages 1–2)
await page.getByRole('button', { name: 'لجوّه' }).first().click(); await page.waitForTimeout(500);
const order = await page.locator('ol[aria-label="قائمة الطباعة"] > li p.text-sm').allInnerTexts();
ok(order[0].includes('الأسئلة مع الأجوبة') && order[1].includes('نص الدروس'), 'moved part A down');
await page.locator('ol[aria-label="قائمة الطباعة"] > li').nth(1).getByRole('link', { name: 'تعديل' }).click();
await page.waitForTimeout(1200);
await page.getByRole('button', { name: 'جهّز الصفحات' }).click();
await page.getByLabel('من صفحة').waitFor();
ok((await page.getByLabel('من صفحة').inputValue()) === '2' && (await page.getByLabel('إلى صفحة').inputValue()) === '4', 'editing keeps the chosen pages');
await page.getByLabel('من صفحة').fill('1'); await page.getByLabel('إلى صفحة').fill('2'); await page.getByLabel('إلى صفحة').blur();
await page.getByRole('button', { name: /احفظ التعديل \(2 صفحات\)/ }).click();
await page.waitForTimeout(1000);
text = await page.locator('main').innerText();
ok(text.includes('اطبع الكل (7 صفحة)'), 'after edit: 7 pages');

// 6. print: capture the file, make a PDF, compare
await page.evaluate(() => { window.__printSink = (html) => { window.__book = html; }; });
await page.getByRole('button', { name: /اطبع الكل/ }).click();
await page.waitForFunction(() => !!window.__book, null, { timeout: 90000 });
const book = await page.evaluate(() => window.__book);
writeFileSync(`${out}/book.html`, book);
const p2 = await ctx.newPage();
await p2.setContent(book, { waitUntil: 'load' });
await p2.evaluate(() => document.fonts.ready);
const info = await p2.evaluate(() => {
  const pgs = [...document.querySelectorAll('.pg')];
  return {
    pages: pgs.length,
    overflow: pgs.map((p, i) => [i + 1, p.querySelector('.pg-body').scrollHeight - p.querySelector('.pg-body').clientHeight]).filter(([, d]) => d > 1),
    feet: pgs.map((p) => p.querySelector('.pg-foot span:last-child').textContent),
    imgs: [...document.images].map((im) => im.naturalWidth > 0 && im.src.startsWith('data:')),
  };
});
ok(info.pages === 7, `file has 7 pages (${info.pages})`);
ok(info.overflow.length === 0, `no page overflows ${JSON.stringify(info.overflow)}`);
ok(info.feet[0] === 'صفحة 1 من 7' && info.feet[6] === 'صفحة 7 من 7', `numbering ${info.feet[0]} … ${info.feet[6]}`);
ok(info.imgs.length === 3 && info.imgs.every(Boolean), 'pictures are embedded in the file');
const pdf = await p2.pdf({ preferCSSPageSize: true, printBackground: true, path: `${out}/print.pdf` });
const pdfPages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
ok(pdfPages === 7, `PDF has exactly 7 A4 pages (${pdfPages})`);
await p2.close();

console.log('errors:', errs);
await b.close();
