// M9: every print scope → captured print document → real PDF (page count, content checks).
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173/';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await b.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
// capture what would be sent to the printer instead of opening the dialog
await page.addInitScript(() => {
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.tagName === 'IFRAME') n.contentWindow.print = () => { window.__printed = n.contentDocument.documentElement.outerHTML; };
  }))).observe(document, { childList: true, subtree: true });
});
const pdfPage = await b.newPage();
async function run(route, scopeLabel, file, check, setup) {
  await page.goto(base + route); await page.waitForTimeout(1200);
  await page.evaluate(() => (window.__printed = null));
  await page.getByRole('button', { name: 'طباعة' }).first().click(); await page.waitForTimeout(400);
  await page.getByText(scopeLabel, { exact: false }).first().click();
  if (setup) await setup();
  if (file === 'sections') await page.screenshot({ path: 'shots/m9-sheet.png' });
  await page.getByRole('button', { name: 'اطبع' }).click();
  await page.waitForFunction(() => window.__printed, null, { timeout: 60000 });
  const html = await page.evaluate(() => window.__printed);
  writeFileSync(`shots/m9-${file}.html`, html);
  await pdfPage.setContent(html, { waitUntil: 'load' });
  await pdfPage.evaluate(() => document.fonts.ready);
  const pdf = await pdfPage.pdf({ path: `shots/m9-${file}.pdf`, preferCSSPageSize: true, printBackground: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  console.log(file.padEnd(10), 'pages', String(pages).padStart(3), '|', check(html));
}
await run('#/s/ithbat/l/26', 'هذا الدرس كاملاً', 'lesson', (h) => `lessons=${(h.match(/class="pl-lesson"/g) || []).length} title=${h.includes('احلف')}`);
await run('#/s/ithbat/l/26', 'أقسام أختارها', 'sections', (h) => `h2=${(h.match(/<h2/g) || []).length}`, async () => { await page.locator('fieldset input').nth(1).check(); await page.locator('fieldset input').nth(3).check(); });
await run('#/s/ithbat/l/26', 'أسئلة الدرس (بدون', 'questions', (h) => `questions=${(h.match(/class="pq"/g) || []).length} answers=${(h.match(/الجواب:/g) || []).length}`);
await run('#/s/ithbat/l/26', 'أسئلة الدرس مع', 'answers', (h) => `questions=${(h.match(/class="pq"/g) || []).length} answers=${(h.match(/الجواب:/g) || []).length}`);
await run('#/s/ithbat/l/26', 'بطاقات الدرس', 'cards', (h) => `cards=${(h.match(/class="pc"/g) || []).length}`);
await run('#/s/mawarith/l/5', 'هذا الدرس كاملاً', 'masala', (h) => `solved tables=${(h.match(/masala-print/g) || []).length - 2} leftover figures=${(h.match(/data-masala/g) || []).length}`);
await run('#/s/qada/l/36', 'هذا الدرس كاملاً', 'images', (h) => `inline images=${(h.match(/src="data:image/g) || []).length} relative=${(h.match(/src="img\//g) || []).length}`);
await run('#/s/ithbat', 'باب كامل', 'bab', (h) => `lessons=${(h.match(/class="pl-lesson"/g) || []).length}`);
console.log('errors', errs);
await b.close();
