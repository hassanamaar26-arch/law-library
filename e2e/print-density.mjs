// Pages for a whole subject (lesson text) at each print size, measured with the app's own splitter.
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4173/';
const subjects = (process.argv[3] ?? 'ithbat,umada,sharikat,murafaat').split(',');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
let page;
const rows = [];
for (const s of subjects) {
  const row = { s };
  for (const [d, label] of [['normal', 'عادي'], ['compact', 'مضغوط'], ['dense', 'مضغوط جداً']]) {
    if (page) await page.close();
    page = await ctx.newPage();
    await page.goto(base + '#/print/new'); await page.waitForTimeout(1500);
    await page.getByLabel('المادة', { exact: true }).selectOption(s); await page.waitForTimeout(1200);
    await page.getByRole('radio', { name: 'نص الدروس' }).click();
    await page.getByRole('button', { name: 'المادة كاملة' }).click();
    await page.getByRole('radio', { name: label, exact: true }).click();
    const t = Date.now();
    await page.getByRole('button', { name: 'جهّز الصفحات' }).click();
    try {
      await page.getByText(/اختر اللي تريدها/).waitFor({ timeout: Number(process.env.WAIT ?? 300000) });
    } catch (e) {
      await page.screenshot({ path: `/tmp/density-stuck-${s}-${d}.png`, fullPage: true });
      console.error('STUCK', s, d, (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(-300));
      throw e;
    }
    row[d] = await page.getByRole('list').locator('[role=listitem]').count();
    row[d + 's'] = Math.round((Date.now() - t) / 1000);
  }
  rows.push(row);
  console.log(JSON.stringify(row));
}
await b.close();
