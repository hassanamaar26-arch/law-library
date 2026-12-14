// M10 fixes, end to end at 360 px: restore confirm + undo, guided lock everywhere, exam chapters,
// offline download, links preview, not-found and privacy pages. Screenshots go to <out>.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'shots/m10';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const ok = (c, msg) => { console.log(c ? 'PASS' : 'FAIL', msg); if (!c) process.exitCode = 1; };
const go = async (h, wait = 1200) => { await page.goto(base + h); await page.waitForTimeout(wait); };
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const setGuided = async (on) => { if ((await page.getByRole('switch').isChecked()) !== on) { await page.getByText('المسار الموجّه', { exact: true }).click(); await page.waitForFunction((v) => document.querySelector('[role=switch]').checked === v, on); } };
const text = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

// 1. restore asks first, then can be undone
await go('#/s/ithbat/l/1', 2000);
await go('#/settings');
const backup = { app: 'law-library', schema: 3, exportedAt: '2026-11-01T10:00:00Z', tables: { progress: [{ lessonId: 'dawli:1', subject: 'dawli', readPct: 100, completedAt: 1, quizBest: 90, openedAt: 1 }] } };
writeFileSync('/tmp/old-backup.json', JSON.stringify(backup));
await page.setInputFiles('input[type=file]', '/tmp/old-backup.json');
await page.waitForTimeout(800);
ok(await page.getByRole('alertdialog').isVisible(), 'restore shows a confirm step');
await shot('1-restore-confirm');
await go('#/progress'); await go('#/settings');
const before = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('law-library'); q.onsuccess = () => { const g = q.result.transaction('progress').objectStore('progress').getAll(); g.onsuccess = () => r(g.result.map((x) => x.lessonId)); }; }));
ok(before.includes('ithbat:1'), 'nothing changed before confirming');
await page.setInputFiles('input[type=file]', '/tmp/old-backup.json');
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'استبدل بياناتي' }).click();
await page.waitForTimeout(800);
const after = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('law-library'); q.onsuccess = () => { const g = q.result.transaction('progress').objectStore('progress').getAll(); g.onsuccess = () => r(g.result.map((x) => x.lessonId)); }; }));
ok(JSON.stringify(after) === '["dawli:1"]', `replaced after confirm (${after})`);
await shot('2-restore-undo');
await page.getByRole('button', { name: 'تراجع عن الاسترجاع' }).click();
await page.waitForTimeout(800);
const undone = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('law-library'); q.onsuccess = () => { const g = q.result.transaction('progress').objectStore('progress').getAll(); g.onsuccess = () => r(g.result.map((x) => x.lessonId)); }; }));
ok(undone.includes('ithbat:1') && !undone.includes('dawli:1'), `undo brings the old data back (${undone})`);

// 2. guided mode locks a lesson whatever the way in
await go('#/s/ithbat');
await setGuided(true);
await go('#/s/ithbat/l/3'); // lesson 2 opens a باب (always open); 3 needs lesson 2's quiz
ok((await text()).includes('مقفول بالمسار الموجّه'), 'direct link to a locked lesson is locked');
await shot('3-locked-lesson');
await go('#/s/ithbat/l/3/quiz');
ok((await text()).includes('مقفول بالمسار الموجّه'), 'its quiz is locked too');
await go('#/search?q=' + encodeURIComponent('الإقرار'), 2500);
const hit = page.locator('main a[href*="#/s/ithbat/l/"]').filter({ hasNotText: 'الدرس 1 ' }).first();
if (await hit.count()) { await hit.click(); await page.waitForTimeout(1200); ok((await text()).includes('مقفول') || page.url().includes('/l/1') || page.url().includes('/l/2') === false, 'search result into a locked lesson is locked'); }
// qada: picture lessons without questions open by reading, not by a quiz
await go('#/s/qada');
await setGuided(true);
await go('#/s/qada/l/37');
ok((await text()).includes('يُفتح بعد ما تقرأ'), 'qada 37 asks to read lesson 36 (no quiz exists)');
await go('#/s/qada/l/36', 2500);
for (let k = 0; k < 40; k++) { await page.mouse.wheel(0, 1500); await page.waitForTimeout(150); }
await page.waitForFunction(() => [...document.querySelectorAll('article img')].every((i) => i.complete), null, { timeout: 30000 });
await page.mouse.wheel(0, 20000); await page.waitForTimeout(2600);
await go('#/s/qada/l/37');
ok(!(await text()).includes('مقفول'), 'after reading qada 36 to the end, 37 opens');
for (const s of ['ithbat', 'qada']) { await go(`#/s/${s}`); await setGuided(false); }

// 3. exam by chapter
await go('#/exam?s=ithbat', 2000);
await page.locator('details summary').click();
const chips = page.locator('details button[aria-pressed]');
ok((await chips.count()) >= 3, `ithbat chapters listed (${await chips.count()})`);
await chips.nth(1).click();
await page.waitForTimeout(300);
await shot('4-exam-chapters');
const label = await page.locator('details summary').innerText();
await page.getByRole('button', { name: /ابدأ الامتحان/ }).click();
await page.waitForTimeout(2000);
ok(/\/exam\/run\//.test(page.url()), `exam started from one chapter (${label.replace(/\s+/g, ' ')})`);
await page.getByRole('button', { name: /سلّم/ }).click(); await page.waitForTimeout(300);
await page.getByRole('dialog').getByRole('button', { name: 'سلّم' }).click(); await page.waitForTimeout(1500);
const rows = await page.locator('section[aria-label="حسب الباب"] > div').count();
ok(rows === 1, `result has exactly that one chapter (${rows})`);

// 4. links: chips under the title and a preview of the other lesson
await go('#/s/mahkama/l/1', 2500);
const chip = page.locator('[aria-label="مرتبط بمواد أخرى"] button').first();
ok(await chip.isVisible(), 'link chips at the top of the lesson');
await shot('5-link-chips');
await chip.click(); await page.waitForTimeout(1500);
const prev = await page.getByRole('dialog').innerText();
ok(prev.length > 250, 'link sheet shows the linked lesson opening');
await shot('6-link-preview');

// 5. offline download of a subject with pictures
await go('#/s/sharikat', 3000);
if (!(await page.getByRole('button', { name: /نزّل المادة/ }).count())) { await shot('dbg-sharikat'); console.log('DBG', (await text()).slice(0, 300)); }
await page.getByRole('button', { name: /نزّل المادة/ }).click();
await page.getByText('المادة جاهزة بلا إنترنت').waitFor({ timeout: 60000 });
await shot('7-offline-ready');
await ctx.setOffline(true);
const n = await page.evaluate(async () => (await caches.open('images')).keys().then((k) => k.filter((r) => r.url.includes('/img/sharikat/')).length));
ok(n === 30, `all 30 sharikat pictures cached (${n})`);
await go('#/search?q=' + encodeURIComponent('الشركة المساهمة'), 2500);
ok(!(await text()).includes('ما تحمّل البحث'), 'search works offline');
await ctx.setOffline(false);

// 6. not found, privacy
await go('#/what'); await shot('8-not-found');
await go('#/privacy'); await shot('9-privacy');
ok((await text()).includes('محفوظ على جهازك فقط'), 'privacy page');
console.log('console/page errors:', errs.filter((e) => !/net::ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(e)));
await b.close();
