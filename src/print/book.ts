// The fixed A4 page frame shared by the page preview (in the app) and the printed file, so a page
// looks and breaks the same in both. @page has no margin: each .pg box *is* the sheet.
import { printCss } from './printDoc';

export const PAGE_CSS_BASE = `
@page { size: A4; margin: 0; }
.pg { width: 210mm; height: 297mm; padding: 14mm 15mm 10mm; display: flex; flex-direction: column; box-sizing: border-box;
  overflow: hidden; background: #fff; color: #111; break-after: page; page-break-after: always; }
.pg:last-child { break-after: auto; page-break-after: auto; }
.pg-head, .pg-foot { flex: none; display: flex; justify-content: space-between; gap: 10pt; font-family: 'Amiri', Roboto, Arial, sans-serif; font-size: 9.5pt; line-height: 1.5; color: #444; }
.pg-head { border-bottom: 1.5pt solid #1E1B4B; padding-bottom: 3pt; margin-bottom: 8pt; }
.pg-foot { border-top: 0.5pt solid #bbb; padding-top: 3pt; margin-top: 6pt; }
.pg-head span:last-child, .pg-foot span:last-child { white-space: nowrap; }
.pg-head span:first-child, .pg-foot span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.pg-body { flex: 1 1 auto; min-height: 0; overflow: hidden; }
.pg-body > :first-child { margin-top: 0; }
.pg-body .pg-cont { margin-top: 0; }
.pg-body .tw { overflow: visible; }
.pg-body img { max-height: 225mm; width: auto; max-width: 100%; display: block; margin: 0 auto; }
/* a summary picture fills what is left of its page and never more (the body height is definite) */
.pg-body .pl-pic { margin: 0; height: 100%; display: flex; align-items: flex-start; justify-content: center; }
.pg-body .pl-pic img { max-height: 100%; max-width: 100%; object-fit: contain; }
.pg-body .pl-sec { font-size: 15pt; font-weight: 700; margin: 0 0 6pt; padding-bottom: 2pt; border-bottom: 0.75pt solid #999; }
`;

export { DENSITIES, DENSITY_LABEL, DENSITY_CSS, type Density } from './density';
import { DENSITY_CSS, type Density } from './density';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const PAGE_CSS = () => PAGE_CSS_BASE + DENSITY_CSS;

export interface PageFrame { subject: string; credit: string; title: string; number: string; density?: Density }

/** One page: header (subject · credit), body (already split HTML), footer (section title · page number). */
export function pageHtml(f: PageFrame, body: string): string {
  const d = `d-${f.density ?? 'normal'}`;
  return `<section class="pg ${d}"><div class="pg-head"><span>${esc(f.subject)}</span><span>${esc(f.credit)}</span></div><div class="pg-body pl-doc ${d}">${body}</div><div class="pg-foot"><span>${esc(f.title)}</span><span>${esc(f.number)}</span></div></section>`;
}

/** The longest page-number text, used while measuring so the footer never changes height later. */
export const NUMBER_PLACEHOLDER = 'صفحة 888 من 888';

export interface BookPart { subject: string; credit: string; title: string; pages: string[]; density?: Density }

/** The final file: every chosen page, numbered across the whole print («صفحة 3 من 20»). */
export function bookHtml(parts: BookPart[], fonts: { amiri400?: string; amiri700?: string } = {}, name = 'طباعة'): string {
  const total = parts.reduce((n, p) => n + p.pages.length, 0);
  if (!total) throw new Error('لا توجد صفحات للطباعة');
  let k = 0;
  const pages = parts.flatMap((p) => p.pages.map((b) => pageHtml({ subject: p.subject, credit: p.credit, title: p.title, density: p.density, number: `صفحة ${++k} من ${total}` }, b)));
  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(name)}</title>
<style>html,body{margin:0;padding:0;background:#fff}${printCss(fonts, false)}${PAGE_CSS()}</style></head><body>${pages.join('\n')}</body></html>`;
}
