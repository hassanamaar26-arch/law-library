// Runs the page splitter inside real Chrome (the tests' Node environment has no DOM). No extra
// dependency: TypeScript turns paginate.ts into plain JS, Playwright's system Chrome runs it.
// "Overflow" is simulated as a character limit so the cases are exact; e2e/print-studio.mjs checks real A4 layout.
import { readFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from '@playwright/test';
import fc from 'fast-check';
import ts from 'typescript';

const LIMIT = 100;
let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  page = await browser.newPage();
  const js = ts.transpileModule(readFileSync('src/print/paginate.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText.replace(/^export /gm, '').replace(/^Object\.defineProperty\(exports.*$/m, '').replace(/^exports\.\w+ = .*$/gm, '');
  await page.setContent('<!doctype html><html><body></body></html>');
  await page.addScriptTag({ content: `${js}\nwindow.paginate = paginate;` });
}, 30_000);
afterAll(() => browser?.close());

interface Result { all: string; text: string[]; tags: string[][]; first: (string | undefined)[]; bold: string | null; heads: string[]; lis: number; olStarts: (string | null)[]; rows: string[]; numbers: number[]; splitQ: number }
async function run(html: string, limit = LIMIT): Promise<Result> {
  return page.evaluate(([html, limit]) => {
    const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
    document.body.innerHTML = '';
    const src = document.createElement('div');
    src.innerHTML = html as string;
    const all = norm(src.textContent ?? '');
    const pages: HTMLElement[] = (window as any).paginate(src, {
      newPage: () => { const p = document.createElement('div'); document.body.appendChild(p); return p; },
      overflows: (b: HTMLElement) => norm(b.textContent ?? '').length > (limit as number),
    });
    return {
      all,
      text: pages.map((p) => norm(p.textContent ?? '')),
      tags: pages.map((p) => [...p.children].map((c) => c.tagName)),
      first: pages.map((p) => p.firstElementChild?.tagName),
      bold: pages[0]?.querySelector('b')?.textContent ?? null,
      heads: pages.flatMap((p) => [...p.querySelectorAll('table')].map((t) => t.querySelector('thead th')?.textContent ?? '')),
      lis: pages.reduce((n, p) => n + p.querySelectorAll('li:not(.pg-cont)').length, 0), // a continued item is the same item
      olStarts: pages.flatMap((p) => [...p.querySelectorAll('ol')].map((o) => o.getAttribute('start'))),
      splitQ: pages.reduce((n, p) => n + p.querySelectorAll('.pq.pg-cont').length, 0),
      rows: pages.flatMap((p) => [...p.querySelectorAll('tbody td:first-child')].map((t) => t.textContent ?? '')),
      // the number each complete item gets: <ol start> + its position (a split item's hidden part counts)
      numbers: pages.flatMap((p) => [...p.querySelectorAll('ol')].flatMap((o) => [...o.children].map((li, k) => [li, Number(o.getAttribute('start') ?? 1) + k] as const).filter(([li]) => !li.classList.contains('pg-cont')).map(([, n]) => n))),
    };
  }, [html, limit] as const);
}
/** Text with no spaces: page joins add/remove spaces between blocks, the words must stay the same. */
const norm = (s: string) => s.replace(/\s+/g, '');

describe('paginate (in Chrome)', () => {
  it('fills pages in order and loses nothing', async () => {
    const r = await run(Array.from({ length: 12 }, (_, i) => `<p>فقرة رقم ${i} فيها كلام قانوني قصير</p>`).join(''));
    expect(r.text.length).toBeGreaterThan(2);
    expect(r.text.every((t) => t.length <= LIMIT)).toBe(true);
    expect(norm(r.text.join(' '))).toBe(norm(r.all));
  });

  it('splits a long paragraph between words, keeping its bold parts', async () => {
    const r = await run(`<p>${Array.from({ length: 60 }, (_, i) => (i === 3 ? '<b>مهم</b>' : `كلمة${i}`)).join(' ')}</p>`);
    expect(r.text.length).toBeGreaterThan(1);
    expect(r.bold).toBe('مهم');
    expect(r.first.every((t) => t === 'P')).toBe(true);
    expect(norm(r.text.join(' '))).toBe(norm(r.all));
  });

  it('splits a list by items and a table by rows, repeating the table head', async () => {
    const rows = Array.from({ length: 10 }, (_, i) => `<tr><td>صف ${i}</td><td>قيمة طويلة نوعاً ما ${i}</td></tr>`).join('');
    const items = Array.from({ length: 10 }, (_, i) => `<li>عنصر ${i} من القائمة</li>`).join('');
    const r = await run(`<ol>${items}</ol><div class="tw"><table><thead><tr><th>العنوان</th></tr></thead><tbody>${rows}</tbody></table></div>`);
    expect(r.heads.length).toBeGreaterThan(1);
    expect(r.heads.every((h) => h === 'العنوان')).toBe(true);
    expect(r.lis).toBe(10);
    expect(r.rows).toEqual(Array.from({ length: 10 }, (_, i) => `صف ${i}`)); // no row lost, none twice
    expect(r.numbers).toEqual(Array.from({ length: 10 }, (_, i) => i + 1)); // the list keeps counting across pages
    expect(norm(r.text.join(' ').replace(/العنوان/g, ''))).toBe(norm(r.all.replace(/العنوان/g, '')));
  });

  it('never leaves a heading alone at the bottom of a page', async () => {
    // what follows cannot be split, so it moves to the next page — and takes its heading with it
    const r = await run(`<p>${'أ '.repeat(40)}</p><h2>عنوان القسم</h2><div class="unsplittable">${'ب '.repeat(30)}</div>`);
    for (const t of r.tags) expect(t[t.length - 1]).not.toBe('H2');
    expect(r.tags[1]).toEqual(['H2', 'DIV']);
    // a splittable paragraph may start under its heading on the same page
    const r2 = await run(`<p>${'أ '.repeat(40)}</p><h2>عنوان القسم</h2><p>${'ب '.repeat(30)}</p>`);
    expect(r2.tags[0]).toEqual(['P', 'H2', 'P']);
  });

  it('starts a new page at a forced break, but never leaves an empty page', async () => {
    const r = await run('<p>أول</p><div class="pg-break"></div><p>ثاني</p><div class="pg-break"></div><div class="pg-break"></div><p>ثالث</p>');
    expect(r.text).toEqual(['أول', 'ثاني', 'ثالث']);
  });

  it('places an element too big for any page on its own page instead of looping', async () => {
    const r = await run(`<p>قبل</p><div class="unsplittable">${'ض'.repeat(150)}</div><p>بعد</p>`);
    expect(r.text).toHaveLength(3);
    expect(norm(r.text.join(' '))).toBe(norm(r.all));
  });

  it('keeps a question (or card) together, moving it whole to the next page', async () => {
    const q = (i: number) => `<div class="pq"><p>${i}. سؤال عن المادة ${i}</p><ol><li>خيار أول</li><li>خيار ثاني</li><li>خيار ثالث</li></ol></div>`;
    const r = await run([1, 2, 3, 4, 5].map(q).join(''));
    expect(r.text.length).toBeGreaterThan(1);
    expect(r.splitQ).toBe(0);
    // the same inside a wrapper (as the questions section is built)
    const wrapped = await run(`<div class="qs">${[1, 2, 3, 4, 5].map(q).join('')}</div>`);
    expect(wrapped.splitQ).toBe(0);
    expect(norm(wrapped.text.join(''))).toBe(norm(wrapped.all));
    // one bigger than a whole page is still split, not lost
    const big = await run(`<div class="pq"><p>${'كلمة '.repeat(40)}</p><ol><li>${'خيار '.repeat(20)}</li></ol></div>`);
    expect(big.text.length).toBeGreaterThan(1);
    expect(norm(big.text.join(''))).toBe(norm(big.all));
  });

  it('handles empty input', async () => {
    expect((await run('')).text).toHaveLength(0);
  });

  it('property: random lessons at random page sizes — every word kept once, in order; no page over the limit', async () => {
    const word = fc.constantFrom('الدعوى', 'الإلغاء', 'المادة', '(405)', 'القرار', 'الإداري', 'م2', 'ب', 'الطعن');
    const text = fc.array(word, { minLength: 1, maxLength: 25 }).map((w) => w.join(' '));
    const block = fc.oneof(
      text.map((t) => `<p>${t}</p>`),
      text.map((t) => `<h2>${t.slice(0, 20)}</h2>`),
      fc.array(text, { minLength: 1, maxLength: 6 }).map((xs) => `<ol>${xs.map((x) => `<li>${x}</li>`).join('')}</ol>`),
      fc.array(text, { minLength: 1, maxLength: 6 }).map((xs) => `<div class="box trap">${xs.map((x) => `<p>${x}</p>`).join('')}</div>`),
      fc.array(fc.tuple(text, text), { minLength: 1, maxLength: 6 }).map((rs) => `<div class="tw"><table><tbody>${rs.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>`),
      fc.constant('<div class="pg-break"></div>'),
    );
    await fc.assert(
      fc.asyncProperty(fc.array(block, { minLength: 1, maxLength: 14 }), fc.integer({ min: 160, max: 600 }), async (blocks, limit) => {
        const r = await run(blocks.join(''), limit);
        expect(norm(r.text.join(' '))).toBe(norm(r.all));
        // a page is over the limit only when one unsplittable piece (a table row / one word run) is bigger than a page
        for (const t of r.text) expect(t.length <= limit || t.split(' ').length <= 26 * 2).toBe(true);
      }),
      { numRuns: 60 },
    );
  }, 120_000);
});

describe('pictures in the hidden measuring copy (in Chrome)', () => {
  it('a lazy picture in a detached element still loads (the whole-subject hang)', async () => {
    const js = ts.transpileModule(readFileSync('src/print/layout.ts', 'utf8').slice(readFileSync('src/print/layout.ts', 'utf8').indexOf('/**\n * Waits until every picture')).split('export interface LayoutFrame')[0]!.replace(/^export /gm, ''), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText.replace(/^export /gm, '');
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const r = await page.evaluate(async ([js, png]) => {
      // eslint-disable-next-line no-new-func
      const imagesReady = new Function(`${js}; return imagesReady;`)();
      const box = document.createElement('div'); // never attached: like the measuring copy before layout
      box.innerHTML = `<p><img loading="lazy" src="${png}"></p><p><img loading="lazy" src="missing-file.webp"></p>`;
      const t = performance.now();
      await imagesReady(box, 1500);
      const [ok, missing] = [...box.querySelectorAll('img')];
      return { ms: performance.now() - t, loaded: ok!.naturalWidth, lazyLeft: box.querySelectorAll('img[loading="lazy"]').length, missingDone: missing!.complete };
    }, [js, png] as const);
    expect(r.loaded).toBe(1);
    expect(r.lazyLeft).toBe(0);
    expect(r.ms).toBeLessThan(3000); // a missing file does not hang the print
  });
});
