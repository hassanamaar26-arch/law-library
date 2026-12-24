// Ministerial-style (وزاري) MCQs end to end at 360 px: subject card, by-lesson list, lesson quiz with
// five options and the catch-all last, the mock exam, the lesson-end card, and the printed paper + key.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'shots/wizari';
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
const wide = () => page.evaluate(() => document.documentElement.scrollWidth > 361);

// 1. subject cards: only the two ministry-assessed subjects
await go('#/s/uqud');
ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('1291 سؤالاً'), 'uqud: ministerial card with 1291 questions');
await go('#/s/uqubat');
ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('788 سؤالاً'), 'uqubat: ministerial card with 788 questions');
await go('#/s/ithbat');
ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('710 سؤالاً'), 'ithbat: ministerial card with 710 questions');
await go('#/s/murafaat');
ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('1211 سؤالاً'), 'murafaat: ministerial card with 1211 questions');
await go('#/s/usul'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('1109 سؤالاً'), 'usul: ministerial card with 1109 questions');
await go('#/s/qada'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('978 سؤالاً'), 'qada: ministerial card with 978 questions');
await go('#/s/umada'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('567 سؤالاً'), 'umada: ministerial card with 567 questions');
await go('#/s/sharikat'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('541 سؤالاً'), 'sharikat: ministerial card with 541 questions');
await go('#/s/muhamat'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('614 سؤالاً'), 'muhamat: ministerial card with 614 questions');
await go('#/s/dawli'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('767 سؤالاً'), 'dawli: ministerial card with 767 questions');
await go('#/s/mahkama'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('491 سؤالاً'), 'mahkama: ministerial card with 491 questions');
await go('#/s/bahth'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('488 سؤالاً'), 'bahth: ministerial card with 488 questions');
await go('#/s/mawarith'); ok((await text()).includes('الأسئلة الوزارية') && (await text()).includes('467 سؤالاً'), 'mawarith: ministerial card with 467 questions');

// 2. by-lesson list
await go('#/s/uqubat/wizari');
await shot('1-lessons');
const rows = page.locator('ol[aria-label="الأسئلة الوزارية حسب الدروس"] > li');
ok((await rows.count()) === 22, `uqubat: 22 lessons listed (${await rows.count()})`);
const sum = await page.evaluate(() => [...document.querySelectorAll('ol[aria-label="الأسئلة الوزارية حسب الدروس"] > li')].reduce((a, li) => a + Number(/(\d+) سؤالاً/.exec(li.textContent)?.[1] ?? 0), 0));
ok(sum === 788, `lesson counts add up to 788 (${sum})`);
ok(!(await wide()), 'no sideways scroll on the list');

// 3. lesson quiz: five options, catch-all last
await rows.nth(1).locator('a').click(); await page.waitForTimeout(1200);
ok(page.url().includes('/l/2/wizari'), 'opens lesson 2 ministerial quiz');
let sawCatchAll = false;
for (let i = 0; i < 12; i++) {
  const opts = await page.locator('[role=group][aria-label="الخيارات"] button').allInnerTexts();
  if (i === 0) { ok(opts.length === 5, `five options (${opts.length})`); await shot('2-question'); }
  const ca = opts.findIndex((o) => /جميع ما ذكر|غير ما تم ذكره/.test(o));
  if (ca >= 0) { ok(opts.slice(ca).every((o) => /جميع ما ذكر|غير ما تم ذكره/.test(o)), 'catch-all options stay last'); sawCatchAll = true; }
  await page.locator('[role=group][aria-label="الخيارات"] button').first().click(); await page.waitForTimeout(250);
  const next = page.getByRole('button', { name: /التالي|النتيجة|إنهاء/ });
  if (!(await next.count())) break;
  await next.first().click(); await page.waitForTimeout(250);
}
ok(sawCatchAll, 'met a catch-all option');
ok(!(await wide()), 'no sideways scroll in the quiz');

// 4. mock exam
await go('#/s/uqud/wizari');
await page.getByRole('tab', { name: 'امتحان وزاري تجريبي' }).click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: '25', exact: true }).click();
await shot('3-exam-setup');
await page.getByRole('button', { name: /^ابدأ/ }).click(); await page.waitForTimeout(1200);
ok((await text()).includes('امتحان وزاري تجريبي') && (await text()).includes('/25'), 'mock exam starts with 25 questions');

// 5. lesson-end card in the reader
await go('#/s/uqud/l/5', 2000);
ok((await text()).includes('الأسئلة الوزارية لهذا الدرس'), 'lesson ends with its ministerial card');

// 6. print: paper with letters, key only with answers
await go('#/print/new?s=uqubat&k=wizari-answers');
await page.getByLabel('من', { exact: true }).selectOption('1'); await page.getByLabel('إلى', { exact: true }).selectOption('2');
await page.getByRole('button', { name: 'جهّز الصفحات' }).click();
await page.getByText(/اختر اللي تريدها/).waitFor({ timeout: 60000 });
await page.getByRole('button', { name: /أضف للقائمة/ }).click(); await page.waitForTimeout(800);
await page.evaluate(() => { window.__printSink = (h) => { window.__book = h; }; });
await page.getByRole('button', { name: /اطبع الكل/ }).click();
await page.waitForFunction(() => !!window.__book, null, { timeout: 60000 });
const book = await page.evaluate(() => window.__book);
ok(book.includes('qx-cover') && book.includes('<span class="k">الدرس 1</span>') && book.includes('<b>هـ-</b>') && book.includes('مفتاح الأجوبة'), 'printed paper: per lesson, options أ–هـ, answer key');
const p2 = await ctx.newPage();
await p2.setContent(book, { waitUntil: 'load' });
await p2.evaluate(() => document.fonts.ready);
await p2.pdf({ path: `${out}/paper.pdf`, preferCSSPageSize: true, printBackground: true });
const over = await p2.evaluate(() => [...document.querySelectorAll('.pg-body')].filter((x) => x.scrollHeight > x.clientHeight + 1).length);
ok(over === 0, 'no printed page overflows');
console.log('errors:', errs);
await b.close();
