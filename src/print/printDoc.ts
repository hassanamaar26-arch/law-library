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

export function printCss(fonts: PrintOptions['fonts'] = {}): string {
  const face = (url: string | undefined, weight: number) =>
    url ? `@font-face { font-family: 'Amiri'; font-weight: ${weight}; src: url('${url}') format('woff2'); }\n` : '';
  return `${face(fonts.amiri400, 400)}${face(fonts.amiri700, 700)}
@page { size: A4; margin: 18mm 16mm 20mm;
  @bottom-center { content: "صفحة " counter(page) " من " counter(pages); font: 10pt 'Amiri', serif; color: #555; } }
.pl-doc { font-family: 'Amiri', 'Noto Naskh Arabic', serif; font-size: 12pt; line-height: 1.85; color: #111; background: #fff; direction: rtl; }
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
`;
}

export function buildPrintDocument(opts: PrintOptions): PrintDocument {
  if (opts.lessons.length === 0) throw new Error('nothing selected to print');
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
  const body = `<div class="pl-doc">${lessons}</div>`;
  const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(opts.subject)}</title>
<style>body{margin:0}${css}</style></head><body>${body}</body></html>`;
  return { css, body, html };
}
