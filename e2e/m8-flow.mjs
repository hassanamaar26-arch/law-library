// M8: activity shows on Progress; backup download → wipe → restore gives the same data.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const counts = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open('law-library'); r.onsuccess = () => { const db = r.result; const names = [...db.objectStoreNames]; const t = db.transaction(names); const out = {}; let left = names.length; for (const n of names) { const g = t.objectStore(n).count(); g.onsuccess = () => { out[n] = g.result; if (!--left) res(out); }; } }; }));

// study a little: read a lesson for 12 s and answer its quiz
await page.goto(base + '#/s/ithbat/l/3'); await page.waitForTimeout(12500);
await page.goto(base + '#/s/ithbat/l/3/quiz'); await page.waitForSelector('[aria-label="الخيارات"] button');
for (;;) { await page.locator('[aria-label="الخيارات"] button').first().click(); const btn = page.getByRole('button', { name: /السؤال التالي|النتيجة/ }); const l = await btn.innerText(); await btn.click(); if (l.includes('النتيجة')) break; }
await page.goto(base + '#/progress'); await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/m8-progress.png', fullPage: true });
console.log('progress:', (await page.locator('main section').first().innerText()).replace(/\s+/g, ' ').slice(0, 120));
const before = await counts();
console.log('data before:', JSON.stringify(before));

await page.goto(base + '#/settings'); await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/m8-settings.png' });
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'احفظ نسخة احتياطية' }).click()]);
const path = 'shots/backup.json'; await dl.saveAs(path);
console.log('backup file:', dl.suggestedFilename(), JSON.parse(readFileSync(path, 'utf8')).app);
await page.getByLabel('اكتب احذف للتأكيد').fill('احذف'); await page.getByRole('button', { name: 'احذف', exact: true }).click(); await page.waitForTimeout(500);
console.log('after wipe:', JSON.stringify(await counts()));
await page.locator('input[type=file]').setInputFiles(path); await page.waitForTimeout(800);
await page.getByRole('button', { name: 'استبدل بياناتي' }).click(); await page.waitForTimeout(1000); // M10: restore asks first
console.log('status:', await page.getByRole('status').innerText());
const after = await counts();
console.log('restored equals before:', JSON.stringify(after) === JSON.stringify(before));
await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') }); await page.waitForTimeout(500);
console.log('bad file:', await page.getByRole('status').innerText(), '| data unchanged:', JSON.stringify(await counts()) === JSON.stringify(before));
console.log('errors:', errs);
await b.close();
