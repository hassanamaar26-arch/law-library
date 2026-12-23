// Essay questions end to end at 360 px: entry points, enum/blank auto-checks, self-rating, mistakes bank,
// subject practice by type, and the printed exam sheet (with and without answers).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'shots/essays';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const go = async (h, w = 1500) => { await page.goto(base + h); await page.waitForTimeout(w); };
const text = async () => (await page.locator('main').innerText()).replace(/\s+/g, ' ');
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });

// 1. entry points
await go('#/s/ithbat');
ok((await text()).includes('الأسئلة المقالية') && (await text()).includes('168 سؤالاً'), 'subject page: essay card with 168 questions');
await go('#/s/murafaat');
ok((await text()).includes('الأسئلة المقالية') && (await text()).includes('409 سؤالاً'), 'murafaat (last subject written) shows its 409 essays');
await go('#/s/ithbat/l/17', 2000);
const card = page.getByRole('link', { name: /الأسئلة المقالية لهذا الدرس/ });
await card.scrollIntoViewIfNeeded();
ok(await card.isVisible(), 'lesson 17 ends with its essay card');

// 2. run lesson 17 essays: write something for each, check the auto-checks, rate the first «ما عرفته»
await card.click(); await page.waitForTimeout(1200);
const total = Number((await page.locator('main span.text-\\[13px\\]').first().innerText()).split('/')[1]);
ok(total === 7, `lesson 17 has 7 essay questions (${total})`);
let sawEnum = false, sawBlank = false;
for (let k = 0; k < total; k++) {
  const chip = await page.locator('main span.rounded-full').first().innerText();
  if (chip === 'عدّد') {
    await page.locator('textarea').fill('السندات الرسمية\nالأوراق المتفق عليها\nيحيل الموضوع إلى قاضي التحقيق');
    if (!sawEnum) await shot('1-enum-typed');
  } else if (chip === 'املأ الفراغ') {
    await page.getByLabel('الفراغ 1').fill('الرسمي');
  } else {
    await page.locator('textarea').fill('جواب تجريبي');
  }
  await page.getByRole('button', { name: /اكشف الجواب|تحقق واكشف/ }).click();
  await page.waitForTimeout(300);
  const t = await text();
  if (chip === 'عدّد') { ok(/كتبت [1-4] من [34] نقاط/.test(t), `enum auto-check: «${/كتبت \d من \d نقاط/.exec(t)?.[0]}»`); if (!sawEnum) await shot('2-enum-revealed'); sawEnum = true; }
  if (chip === 'املأ الفراغ') { ok(t.includes('صح ✓'), 'blank «الرسمي» accepted'); await shot('3-blank'); sawBlank = true; }
  await page.getByRole('button', { name: k === 0 ? 'ما عرفته' : 'عرفته', exact: true }).click();
  await page.getByRole('button', { name: /السؤال التالي|النتيجة/ }).click();
  await page.waitForTimeout(300);
}
ok(sawEnum && sawBlank, 'met an enumeration and a blank');
ok((await text()).includes(`6/${total}`), `result: 6/${total} known`);
await shot('4-result');
const rows = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('law-library'); q.onsuccess = () => { const tx = q.result.transaction(['attempts', 'mistakes']); const a = tx.objectStore('attempts').getAll(); const m = tx.objectStore('mistakes').getAll(); tx.oncomplete = () => r({ a: a.result.filter((x) => x.mode === 'essay').length, m: m.result.filter((x) => /:e\d+$/.test(x.questionId)).length }); }; }));
ok(rows.a === 7 && rows.m === 1, `7 essay attempts saved, 1 in the mistakes bank (${JSON.stringify(rows)})`);

// 3. mistakes bank → essays
await go('#/mistakes');
const mb = page.getByRole('link', { name: /الأسئلة المقالية اللي ما عرفتها \(1\)/ });
ok(await mb.isVisible(), 'mistakes page offers the essay mistake');
await mb.click(); await page.waitForTimeout(1200);
ok((await text()).includes('1/1'), 'mistakes essay runner has that one question');

// 4. subject screen: by lesson (default), then a mixed test by type
await go('#/s/ithbat/essays');
await shot('5-subject-lessons');
const rowsL = page.locator('ol[aria-label="الأسئلة المقالية حسب الدروس"] > li');
const nL = await rowsL.count();
const firstT = await rowsL.first().innerText();
ok(nL >= 25 && /الدرس 1\b|^1/.test(firstT) && /سؤالاً/.test(firstT), `by-lesson list: ${nL} lessons, first is lesson 1 with its count`);
const sum = await page.evaluate(() => [...document.querySelectorAll('ol[aria-label="الأسئلة المقالية حسب الدروس"] > li')].reduce((a, li) => a + Number(/(\d+) سؤالاً/.exec(li.textContent)?.[1] ?? 0), 0));
ok(sum === 168, `lesson counts add up to all 168 essays (${sum})`);
await rowsL.nth(16).locator('a').click(); await page.waitForTimeout(1200);
ok(page.url().includes('/l/17/essays') && (await text()).includes('الدرس 17'), 'tapping a lesson opens that lesson\'s essays');
await go('#/s/ithbat/essays');
await page.getByRole('tab', { name: 'امتحان تجريبي' }).click(); await page.waitForTimeout(400);
await shot('5-subject');
for (const t of ['التعدادات', 'التوضيح', 'المقارنات', 'التكلّم', 'ملء الفراغات']) await page.getByRole('button', { name: new RegExp(t) }).click();
await page.getByRole('button', { name: /^ابدأ/ }).click(); await page.waitForTimeout(1000);
ok((await page.locator('main span.rounded-full').first().innerText()) === 'عرّف', 'only definitions when only التعاريف is chosen');

// 5. print: exam sheet with answers
await go('#/print/new');
await page.getByLabel('المادة', { exact: true }).selectOption('ithbat'); await page.waitForTimeout(800);
await page.getByRole('radio', { name: 'الأسئلة المقالية مع الأجوبة' }).click();
await page.getByLabel('من', { exact: true }).selectOption('1'); await page.getByLabel('إلى', { exact: true }).selectOption('3');
await page.getByRole('radio', { name: 'مضغوط', exact: true }).click();
await page.getByRole('button', { name: 'جهّز الصفحات' }).click();
await page.getByText(/اختر اللي تريدها/).waitFor({ timeout: 60000 });
await page.getByRole('button', { name: /أضف للقائمة/ }).click(); await page.waitForTimeout(800);
await page.evaluate(() => { window.__printSink = (h) => { window.__book = h; }; });
await page.getByRole('button', { name: /اطبع الكل/ }).click();
await page.waitForFunction(() => !!window.__book, null, { timeout: 60000 });
const book = await page.evaluate(() => window.__book);
ok(book.includes('التعاريف') && book.includes('التعدادات') && book.includes('class="ans"'), 'printed sheet: types and model answers');
ok(book.indexOf('الأسئلة المقالية — الدرس 1') > -1 && book.indexOf('الأسئلة المقالية — الدرس 1') < book.indexOf('الأسئلة المقالية — الدرس 2') && book.indexOf('الأسئلة المقالية — الدرس 2') < book.indexOf('الأسئلة المقالية — الدرس 3'), 'printed sheet: grouped by lesson, in order');
const p2 = await ctx.newPage();
await p2.setContent(book, { waitUntil: 'load' });
await p2.evaluate(() => document.fonts.ready);
await p2.pdf({ path: `${out}/sheet.pdf`, preferCSSPageSize: true, printBackground: true });
const over = await p2.evaluate(() => [...document.querySelectorAll('.pg-body')].filter((x) => x.scrollHeight > x.clientHeight + 1).length);
ok(over === 0, 'no printed page overflows');
console.log('errors:', errs);
await b.close();
