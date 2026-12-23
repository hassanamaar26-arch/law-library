import { DENSITY_CSS } from './density';
// Builds the printable document for one or more lessons.
// Lesson HTML comes from our own build-time content (trusted); header text is escaped.

export interface PrintLesson {
  id: string;
  num: string;
  name: string;
  meta: string;
  html: string;
}

export interface PrintOptions {
  subject: string;
  lessons: PrintLesson[];
  /** lessonId → indexes of the h2 sections to keep. Missing = whole lesson. */
  sections?: Record<string, number[]>;
  /** data: URLs of fonts to embed (needed when printing from a separate WebView). */
  fonts?: { amiri400?: string; amiri700?: string };
  credit?: string;
  /** Print size (see book.ts); compact sizes run lessons on and use smaller type and margins. */
  density?: 'normal' | 'compact' | 'dense';
  /** A non-lesson section (questions, cards) printed after the lessons. */
  extra?: { title: string; html: string };
}

export interface PrintDocument {
  css: string;
  body: string;
  html: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Keep only the chosen h2 sections (and nothing before the first h2 unless section 0 is kept). */
export function pickSections(html: string, keep: number[]): string {
  const parts = html.split(/(?=<h2[\s>])/);
  const hasIntro = parts.length > 0 && !/^<h2[\s>]/.test(parts[0] ?? '');
  const intro = hasIntro ? parts.shift() ?? '' : '';
  const set = new Set(keep);
  const kept = parts.filter((_, i) => set.has(i));
  return (set.has(0) ? intro : '') + kept.join('');
}

const ARABIC_RANGE = 'U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FEFC';

export function printCss(fonts: PrintOptions['fonts'] = {}, withPageRule = true): string {
  // The embedded file is Amiri's Arabic subset: limit it to Arabic letters, as on screen, so brackets,
  // Latin digits and punctuation come from the fallback font and mirror correctly in RTL («(الدرس 27)»).
  const face = (url: string | undefined, weight: number) =>
    url ? `@font-face { font-family: 'Amiri'; font-weight: ${weight}; src: url('${url}') format('woff2'); unicode-range: ${ARABIC_RANGE}; }\n` : '';
  const page = withPageRule
    ? `@page { size: A4; margin: 18mm 16mm 20mm;
  @bottom-center { content: "صفحة " counter(page) " من " counter(pages); font: 10pt 'Amiri', Roboto, Arial, sans-serif; color: #555; } }\n`
    : '';
  return `${face(fonts.amiri400, 400)}${face(fonts.amiri700, 700)}
${page}.pl-doc { font-family: 'Amiri', Roboto, 'Segoe UI', Arial, sans-serif; font-size: 12pt; line-height: 1.85; color: #111; background: #fff; direction: rtl; }
.pl-doc * { box-sizing: border-box; }
.pl-head { display: flex; justify-content: space-between; border-bottom: 1.5pt solid #1E1B4B; padding-bottom: 4pt; margin-bottom: 10pt; font-size: 10pt; color: #333; }
.pl-lesson + .pl-lesson { break-before: page; }
.pl-title { font-size: 18pt; font-weight: 700; margin: 0 0 2pt; line-height: 1.5; }
.pl-meta { font-size: 10pt; color: #444; margin: 0 0 10pt; }
.pl-doc h2 { font-size: 14pt; margin: 14pt 0 6pt; break-after: avoid; }
.pl-doc h3 { font-size: 12.5pt; margin: 10pt 0 4pt; break-after: avoid; }
.pl-doc p, .pl-doc li { orphans: 3; widows: 3; }
.pl-doc table { width: 100%; border-collapse: collapse; margin: 8pt 0; font-size: 11pt; }
.pl-doc th, .pl-doc td { border: 0.75pt solid #999; padding: 4pt 6pt; text-align: right; vertical-align: top; }
.pl-doc th { background: #EEF0F6; }
.pl-doc thead { display: table-header-group; }
.pl-doc tr { break-inside: avoid; }
.pl-doc .tw { overflow: visible; }
.pl-doc .box { break-inside: avoid; border: 0.75pt solid #999; border-right: 3pt solid #1E1B4B; border-radius: 4pt; padding: 6pt 9pt; margin: 8pt 0; background: #F7F7FA; }
.pl-doc .box.trap { border-right-color: #B45309; background: #FFF8EB; }
.pl-doc .box.ex { border-right-color: #047857; background: #F0FAF5; }
.pl-doc .hy::before { content: '★'; color: #B45309; }
.pl-doc img { max-width: 100%; break-inside: avoid; }
.pl-doc .pq { break-inside: avoid; margin: 0 0 7pt; padding: 5pt 9pt 5pt 8pt; border: 0.75pt solid #D9DCEB; border-right: 3pt solid var(--qc, #4338CA); border-radius: 5pt; background: #fff; }
.pl-doc .pq > p { margin: 0 0 3pt; font-weight: 700; line-height: 1.7; }
.pl-doc .pq b.n { display: inline-block; min-width: 1.55em; height: 1.55em; line-height: 1.55em; margin-left: 0.35em; padding: 0 0.3em; border-radius: 0.8em; background: var(--qc, #4338CA); color: #fff; font-size: 0.78em; text-align: center; vertical-align: 0.1em; }
.pl-doc .pq ol { margin: 0; padding-inline-start: 22pt; list-style: arabic-indic; }
.pl-doc .pq ol.qo { list-style: none; padding: 0 0.4em 0 0; display: flex; flex-wrap: wrap; gap: 1pt 14pt; }
.pl-doc .pq ol.qo li b { color: var(--qc, #4338CA); margin-left: 0.2em; }
.pl-doc .pq li.ok { font-weight: 700; color: #047857; text-decoration: underline; }
.pl-doc .pq li.ok b { color: #047857; }
.pl-doc .pq .ans { font-weight: 400; margin: 4pt 0 0; padding: 3pt 8pt; border-right: 2.5pt solid #059669; border-radius: 3pt; background: #ECFDF5; font-size: 10.5pt; color: #1F2937; }
.pl-doc .pq .ans b { color: #047857; }
.pl-doc .pq ol.ans { padding-inline-start: 24pt; list-style: arabic-indic; display: block; }
.pl-doc .pc { break-inside: avoid; border: 0.75pt solid #999; border-radius: 4pt; padding: 6pt 9pt; margin: 0 0 8pt; }
.pl-doc .pc b { display: block; margin-bottom: 2pt; }
.pl-doc ul.wz-o { list-style: none; margin: 0; padding: 0 12pt 0 0; display: flex; flex-wrap: wrap; gap: 1pt 16pt; }
.pl-doc ul.wz-o li { margin: 0; }
.pl-doc ul.wz-o li b { color: var(--qc, #0369A1); }
.pl-doc ul.wz-o li.ok { font-weight: 700; color: #047857; text-decoration: underline; }
.pl-doc ul.wz-o li.ok b { color: #047857; }
.pl-doc .wz-key { break-inside: avoid; margin: 6pt 0 10pt; padding: 4pt 8pt; border: 0.75pt solid #BAE6FD; border-right: 3pt solid #0369A1; background: #F0F9FF; font-size: 0.92em; }
.pl-doc .qx.t-q { --qc: #4338CA; --qbg: #EEF0FB; --qln: #C9CCF5; --g1: #1E1B4B; --g2: #3730A3; }
.pl-doc .qx.t-w { --qc: #0369A1; --qbg: #E8F4FB; --qln: #BAE6FD; --g1: #0C2D48; --g2: #0369A1; }
.pl-doc .qx.t-e { --qc: #B45309; --qbg: #FEF3E2; --qln: #F2CF96; --g1: #3B1F0B; --g2: #9A3412; }
.pl-doc .qx h1.qx-cover { display: block; margin: 0 0 0.9em; padding: 0.8em 1.1em 0.7em; border-radius: 8pt; background: var(--g1); background-image: linear-gradient(135deg, var(--g1) 0%, var(--g2) 100%); color: #fff; font-size: 1.5em; line-height: 1.35; }
.pl-doc .qx .qx-cover .k { display: block; font-size: 0.42em; font-weight: 700; color: #FCD34D; }
.pl-doc .qx .qx-cover .t { display: block; font-weight: 700; }
.pl-doc .qx .qx-cover .m { display: block; margin-top: 0.3em; font-size: 0.42em; font-weight: 400; color: #E5E7EB; }
.pl-doc .qx h2.qx-head { display: flex; align-items: baseline; gap: 0.55em; margin: 1.1em 0 0.5em; padding: 0.4em 0.75em; border-radius: 6pt; background: var(--qbg); border-right: 4pt solid var(--qc); color: var(--g1); font-size: 1.1em; line-height: 1.4; break-after: avoid; }
.pl-doc .qx h2.qx-head:first-of-type { margin-top: 0; }
.pl-doc .qx .qx-head .k { flex: none; background: var(--qc); color: #fff; font-size: 0.62em; font-weight: 700; padding: 0.1em 0.75em; border-radius: 1em; }
.pl-doc .qx .qx-head .t { font-weight: 700; }
.pl-doc .qx h3.es-type { display: flex; align-items: center; gap: 0.45em; margin: 0.65em 0 0.35em; color: var(--qc); font-size: 0.95em; font-weight: 700; break-after: avoid; }
.pl-doc .qx h3.es-type::before { content: ''; flex: none; width: 0.55em; height: 0.55em; background: var(--qc); transform: rotate(45deg); }
.pl-doc .qx h3.es-type::after { content: ''; flex: 1; height: 0.75pt; background: var(--qln); }
.pl-doc .qx .pq { border-color: var(--qln); border-right-color: var(--qc); }
.pl-doc .qx.t-e .pq .ans::before { content: 'الجواب النموذجي'; display: block; font-weight: 700; color: #047857; font-size: 0.92em; }
.pl-doc .qx .wz-key { border-color: var(--qln); border-right-color: var(--qc); background: var(--qbg); }
.smx, .pg { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pl-doc .smx { --navy: #1E1B4B; }
.pl-doc .smx .s-defs { --c: #4338CA; --bg: #F3F4FF; --ln: #C9CCF5; }
.pl-doc .smx .s-nums { --c: #0F766E; --bg: #EDFAF6; --ln: #B5E3D8; }
.pl-doc .smx .s-tables { --c: #6D28D9; --bg: #F6F1FF; --ln: #DCCFF5; }
.pl-doc .smx .s-traps { --c: #B45309; --bg: #FFF6E8; --ln: #F2CF96; }
.pl-doc .smx h1.smx-cover { display: block; margin: 0 0 1em; padding: 0.9em 1.1em 0.8em; border-radius: 8pt; background: #1E1B4B; background-image: linear-gradient(135deg, #1E1B4B 0%, #3730A3 100%); color: #fff; font-size: 1.55em; line-height: 1.35; }
.pl-doc .smx .smx-cover .k { display: block; font-size: 0.42em; font-weight: 700; color: #FCD34D; letter-spacing: 0.04em; }
.pl-doc .smx .smx-cover .t { display: block; font-weight: 700; }
.pl-doc .smx .smx-cover .lg { display: flex; flex-wrap: wrap; gap: 0.4em 1em; margin-top: 0.45em; font-size: 0.4em; font-weight: 400; color: #E0E7FF; }
.pl-doc .smx .smx-cover .lg i { font-style: normal; display: inline-flex; align-items: center; gap: 0.35em; }
.pl-doc .smx .smx-cover .lg i::before { content: ''; width: 0.8em; height: 0.8em; border-radius: 2pt; background: var(--d); }
.pl-doc .smx .c-defs { --d: #A5B4FC; } .pl-doc .smx .c-nums { --d: #5EEAD4; } .pl-doc .smx .c-tables { --d: #C4B5FD; } .pl-doc .smx .c-traps { --d: #FCD34D; }
.pl-doc .smx h2.smx-head { display: flex; align-items: baseline; gap: 0.55em; margin: 1.15em 0 0.45em; padding: 0.4em 0.75em; border-radius: 6pt; background: #EEF0FB; border-right: 4pt solid var(--navy); color: var(--navy); font-size: 1.12em; line-height: 1.4; break-after: avoid; }
.pl-doc .smx h2.smx-head:first-of-type { margin-top: 0; }
.pl-doc .smx .smx-head .k { flex: none; background: var(--navy); color: #fff; font-size: 0.62em; font-weight: 700; padding: 0.1em 0.75em; border-radius: 1em; }
.pl-doc .smx .smx-head .t { font-weight: 700; }
.pl-doc .smx h3.sm-part { display: flex; align-items: center; gap: 0.45em; margin: 0.7em 0 0.35em; color: var(--c); font-size: 0.95em; font-weight: 700; break-after: avoid; }
.pl-doc .smx h3.sm-part::before { content: ''; flex: none; width: 0.55em; height: 0.55em; background: var(--c); transform: rotate(45deg); }
.pl-doc .smx h3.sm-part::after { content: ''; flex: 1; height: 0.75pt; background: var(--ln); }
.pl-doc .smx .sm-def { break-inside: avoid; background: var(--bg); border-right: 2.5pt solid var(--c); border-radius: 4pt; padding: 0.3em 0.7em; margin: 0 0 0.35em; }
.pl-doc .smx .sm-term { color: var(--c); font-weight: 700; font-size: 0.92em; }
.pl-doc .smx .sm-def p, .pl-doc .smx .sm-trap p { margin: 0 0 0.15em; }
.pl-doc .smx .sm-def blockquote { margin: 0; padding: 0; border: 0; }
.pl-doc .smx ul.sm-nums { list-style: none; margin: 0 0 0.3em; padding: 0; }
.pl-doc .smx .sm-nums li { position: relative; margin: 0; padding: 0.18em 1.1em 0.18em 0; border-bottom: 0.5pt dashed var(--ln); }
.pl-doc .smx .sm-nums li:last-child { border-bottom: 0; }
.pl-doc .smx .sm-nums li::before { content: ''; position: absolute; right: 0.15em; top: 0.72em; width: 0.45em; height: 0.45em; border-radius: 50%; background: var(--c); }
.pl-doc .smx .sm-tab h4 { margin: 0.45em 0 0.2em; color: var(--c); font-size: 0.9em; break-after: avoid; }
.pl-doc .smx .sm-tab table { margin: 0 0 0.45em; border: 0.75pt solid var(--ln); }
.pl-doc .smx .sm-tab th { background: var(--c); color: #fff; border-color: var(--c); }
.pl-doc .smx .sm-tab td { border-color: var(--ln); }
.pl-doc .smx .sm-tab tbody tr:nth-child(even) td { background: var(--bg); }
.pl-doc .smx .sm-trap { break-inside: avoid; background: var(--bg); border: 0.75pt solid var(--ln); border-right: 2.5pt solid var(--c); border-radius: 4pt; padding: 0.3em 0.7em; margin: 0 0 0.35em; }
.pl-doc .masala-print table { width: auto; min-width: 60%; }
.pl-doc .masala-print figcaption { font-weight: 700; margin-bottom: 4pt; }
`;
}

/** Browser-paginated print (in-lesson sheet on the web): smaller page margins and lessons run on. */
function densityPageCss(d: 'normal' | 'compact' | 'dense'): string {
  if (d === 'normal') return '';
  const m = d === 'compact' ? '10mm 11mm 12mm' : '7mm 8mm 10mm';
  return `${DENSITY_CSS}@page { margin: ${m}; } .pl-doc.d-${d} .pl-lesson + .pl-lesson { break-before: auto; } .pl-doc.d-${d} .pl-head { font-size: 8pt; margin-bottom: 4pt; }`;
}

export function buildPrintDocument(opts: PrintOptions): PrintDocument {
  if (opts.lessons.length === 0 && !opts.extra) throw new Error('nothing selected to print');
  const credit = opts.credit ?? 'إعداد: محمد الزمو';
  const css = printCss(opts.fonts);
  const lessons = opts.lessons
    .map((l) => {
      const keep = opts.sections?.[l.id];
      const html = keep ? pickSections(l.html, keep) : l.html;
      return `<section class="pl-lesson">
<div class="pl-head"><span>${esc(opts.subject)}</span><span>${esc(credit)}</span></div>
<h1 class="pl-title">${esc(l.num)}: ${esc(l.name)}</h1>
<p class="pl-meta">${esc(l.meta)}</p>
${html}
</section>`;
    })
    .join('\n');
  const extra = opts.extra
    ? `<section class="pl-lesson"><div class="pl-head"><span>${esc(opts.subject)}</span><span>${esc(credit)}</span></div><h1 class="pl-title">${esc(opts.extra.title)}</h1>${opts.extra.html}</section>`
    : '';
  const d = opts.density ?? 'normal';
  const body = `<div class="pl-doc d-${d}">${lessons}${extra}</div>`;
  const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(opts.subject)}</title>
<style>body{margin:0}${css}${densityPageCss(d)}</style></head><body>${body}</body></html>`;
  return { css, body, html };
}

/**
 * The same selection as buildPrintDocument, as page-split chunks (one per lesson, then the extra part):
 * used on the phone, where the pages are split by the app and printed as a ready PDF.
 */
export function printChunks(opts: Omit<PrintOptions, 'fonts'>): string[] {
  if (opts.lessons.length === 0 && !opts.extra) throw new Error('nothing selected to print');
  const lessons = opts.lessons.map((l) => {
    const keep = opts.sections?.[l.id];
    return `<h1 class="pl-title">${esc(l.num)}: ${esc(l.name)}</h1>${l.meta ? `<p class="pl-meta">${esc(l.meta)}</p>` : ''}${keep ? pickSections(l.html, keep) : l.html}`;
  });
  return opts.extra ? [...lessons, `<h1 class="pl-title">${esc(opts.extra.title)}</h1>${opts.extra.html}`] : lessons;
}

/** Lesson questions as a numbered list; with answers the right option is marked and explained. */
const Q_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];
export function questionsHtml(qs: { prompt: string; options: string[]; answer: number; explain: string }[], withAnswers: boolean): string {
  return qs
    .map((q, i) => {
      const opts = q.options.map((o, k) => `<li${withAnswers && k === q.answer ? ' class="ok"' : ''}><b>${Q_LETTERS[k] ?? k + 1}</b> ${esc(o)}</li>`).join('');
      const ans = withAnswers ? `<div class="ans"><b>الجواب: ${esc(q.options[q.answer] ?? '')}</b>${q.explain ? ` — ${esc(q.explain)}` : ''}</div>` : '';
      return `<div class="pq"><p><b class="n">${i + 1}</b> ${esc(q.prompt)}</p><ol class="qo">${opts}</ol>${ans}</div>`;
    })
    .join('\n');
}

export function cardsHtml<T extends { front: string; back: string }>(cards: T[]): string {
  return cards.map((c) => `<div class="pc"><b>${esc(c.front)}</b>${esc(c.back).replace(/\n/g, '<br>')}</div>`).join('\n');
}

/** Replaces <img src> with data URLs (so a separate print WebView can show them). Each file is read once. */
export async function inlineImages(html: string, toDataUrl: (src: string) => Promise<string>): Promise<string> {
  const srcs = [...new Set([...html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!))].filter((s) => !s.startsWith('data:'));
  const map = new Map<string, string>();
  for (const src of srcs) map.set(src, await toDataUrl(src));
  return html.replace(/(<img\b[^>]*\ssrc=")([^"]+)(")/g, (_m, a: string, src: string, b: string) => a + (map.get(src) ?? src) + b);
}
