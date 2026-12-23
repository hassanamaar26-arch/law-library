// Exam-night summary (M13, Dec 2026): for every lesson, the parts Hasan asked for, copied verbatim from
// the lesson itself — definitions, periods and numbers, comparison tables, exam traps. Nothing is
// written here; every item is a block of the lesson's own HTML, so the summary cannot drift from the text.
import type { Lesson } from './schema';

export interface SummaryTable { title: string; html: string }
/** A definition or concept: the heading it sits under (the term) and the lesson's own sentence. */
export interface SummaryDef { term: string; html: string }
export interface LessonSummary { lesson: number; defs: SummaryDef[]; nums: string[]; tables: SummaryTable[]; traps: string[] }

const DEF = /تعريف|المقصود|يُقصد|يقصد ب|مفهوم|معنى/;
const NUM = /(?:\d+|ثلاث|أربع|خمس|ست|سبع|ثمان|تسع|عشر|ثلاثين|ستين|تسعين)[^\s<]*\s*(?:يوم|أيام|يومًا|يوماً|شهر|أشهر|شهور|سنة|سنوات|ساعة|ساعات|دينار)|\d+\s*%/;
const TABLE = /مقارنة|الفرق|الفروق|مقابل|جامع|وجه|بين/;
const SKIP = /خريطة/;
/** Headings that are not a concept of their own. */
const NOT_TERM = /الصورة الكبيرة|القصة|قصة|مثال|خريطة|جدول|ملخص|خلاصة|تمهيد|مقدمة|أسئلة|اختبر|سؤال|ربط|^\d+\.?$/;
/** uqubat's boxes are blockquotes; its «warn» ones are the traps. */
const TRAP_OPEN = /<div class="box trap(?: [^"]*)?">|<blockquote class="warn">/g;

const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();

function closeOf(html: string, at: number, name: string): number {
  const tag = new RegExp(`<${name}\\b|</${name}>`, 'g');
  tag.lastIndex = at;
  let depth = 0;
  for (let t = tag.exec(html); t; t = tag.exec(html)) {
    depth += t[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return tag.lastIndex;
  }
  return html.length;
}

/** Removes every classed box (div.box, classed blockquote); returns the rest. */
function withoutBoxes(html: string): string {
  const open = /<div class="box[ "]|<blockquote class="/g;
  let out = '';
  let from = 0;
  for (let m = open.exec(html); m; m = open.exec(html)) {
    if (m.index < from) continue;
    out += html.slice(from, m.index);
    from = closeOf(html, m.index, m[0].startsWith('<div') ? 'div' : 'blockquote');
    open.lastIndex = from;
  }
  return out + html.slice(from);
}

const inner = (block: string) => block.replace(/^<[^>]+>/, '').replace(/<\/[a-z0-9]+>$/, '').trim();

export function summarize(lesson: Lesson): LessonSummary {
  const h = lesson.html;
  const traps: string[] = [];
  for (let m = TRAP_OPEN.exec(h); m; m = TRAP_OPEN.exec(h)) traps.push(inner(h.slice(m.index, closeOf(h, m.index, m[0].startsWith('<div') ? 'div' : 'blockquote'))));
  TRAP_OPEN.lastIndex = 0;

  const body = withoutBoxes(h);
  const defs: SummaryDef[] = [];
  const nums: string[] = [];
  const tables: SummaryTable[] = [];
  const seen = new Set<string>();
  let heading = '';
  let since = 0;
  const block = /<(h[2-4])\b[^>]*>[\s\S]*?<\/\1>|<blockquote>[\s\S]*?<\/blockquote>|<div class="tw">[\s\S]*?<\/table><\/div>|<p>[\s\S]*?<\/p>|<li>[\s\S]*?<\/li>/g;
  for (let m = block.exec(body); m; m = block.exec(body)) {
    const b = m[0];
    const t = text(b);
    if (/^<h[2-4]/.test(b)) { heading = t; since = 0; continue; }
    since++;
    if (b.startsWith('<div class="tw">')) {
      const head = text(/<thead>[\s\S]*?<\/thead>/.exec(b)?.[0] ?? '');
      if (!SKIP.test(heading) && TABLE.test(`${heading} ${head}`)) tables.push({ title: heading, html: b });
      continue;
    }
    if (t.length < 12 || seen.has(t) || SKIP.test(heading)) continue;
    const html = inner(b);
    const first = since === 1 && !b.startsWith('<li>') && t.length <= 350 && heading !== '' && !NOT_TERM.test(heading);
    const explicit = (DEF.test(heading) && since <= 4 && !b.startsWith('<li>')) || DEF.test(t.slice(0, 30));
    if ((explicit || first) && /[:：]$/.test(t)) continue; // a sentence that only opens a list
    if (explicit || (first && !NUM.test(t))) defs.push({ term: heading.replace(/\s*\(ص[^)]*\)/g, '').trim(), html });
    else if (NUM.test(t)) nums.push(html);
    else continue;
    seen.add(t);
  }
  return { lesson: lesson.n, defs, nums, tables, traps };
}

export const summaryHasItems = (s: LessonSummary) => s.defs.length + s.nums.length + s.tables.length + s.traps.length > 0;
