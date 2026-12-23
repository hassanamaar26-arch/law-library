// What one entry of the print list contains, as HTML chunks. Each chunk starts on a new page
// (a lesson, a picture); the page splitter then cuts each chunk into A4 pages.
import type { Card, Essay, EssayType, Lesson, Question } from '../../data/content';
import { cardsHtml, questionsHtml } from '../../print/printDoc';
import { masalaPrintHtml } from '../../print/masalaPrint';
import { imagePaths } from '../offline/offline';
import type { Density } from '../../print/book';
import { summaryCount, summaryHtml, type LessonSummary } from '../summary/summaryHtml';

export type PrintKind = 'text' | 'summary' | 'questions' | 'answers' | 'cards' | 'pictures' | 'essays' | 'essays-answers' | 'wizari' | 'wizari-answers';

export const KIND_LABEL: Record<PrintKind, string> = {
  text: 'نص الدروس',
  summary: 'الملخص',
  questions: 'الأسئلة',
  answers: 'الأسئلة مع الأجوبة',
  cards: 'بطاقات الفخاخ والحفظ',
  pictures: 'ملخصات الصور',
  essays: 'الأسئلة المقالية',
  'essays-answers': 'الأسئلة المقالية مع الأجوبة',
  wizari: 'الأسئلة الوزارية',
  'wizari-answers': 'الأسئلة الوزارية مع الأجوبة',
};

/** Boxes inside lesson text that a print may leave out (class after «box»), in the order shown. */
export const BOX_KINDS = ['ex', 'anal', 'link', 'mnem', 'trap', 'note', 'big'] as const;
export type BoxKind = (typeof BOX_KINDS)[number];
export const BOX_LABEL: Record<BoxKind, string> = { ex: 'الأمثلة', anal: 'التشبيهات', link: 'الربط', mnem: 'التحفيظ', trap: 'الفخاخ', note: 'الملاحظات', big: 'الصورة الكبيرة' };

/** uqubat writes its boxes as `<blockquote class="…">` with other names. */
const QUOTE_KIND: Record<string, string> = { idea: 'anal', mem: 'mnem', warn: 'trap', link: 'link', note: 'note' };

/** End index of the element opened at `at` (nested tags of the same name counted). */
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

/**
 * Removes the parts of a lesson that the print chips leave out:
 * `<div class="box KIND">` blocks, uqubat's `<blockquote class="…">` boxes, the «الصورة الكبيرة» section
 * when it is a heading (up to the next `<h2`), and qada's unboxed «فكر فيها هكذا» paragraphs.
 */
export function stripBoxes(html: string, omit: readonly string[]): string {
  if (!omit.length) return html;
  const kinds = new Set(omit);
  const cuts: [number, number][] = [];
  const add = (re: RegExp, close: (m: RegExpExecArray) => number, keep: (m: RegExpExecArray) => boolean = () => true) => {
    for (let m = re.exec(html); m; m = re.exec(html)) if (keep(m)) cuts.push([m.index, close(m)]);
  };
  add(/<div class="box ([a-z]+)(?: [^"]*)?"/g, (m) => closeOf(html, m.index, 'div'), (m) => kinds.has(m[1]!));
  add(/<blockquote class="([a-z]+)"/g, (m) => closeOf(html, m.index, 'blockquote'), (m) => kinds.has(QUOTE_KIND[m[1]!] ?? ''));
  if (kinds.has('anal')) add(/<p>[^<]*فك(?:ّ)?ر فيها[^]*?<\/p>/g, (m) => m.index + m[0].length);
  if (kinds.has('big')) add(/<h2[^>]*>[^<]*الصورة الكبيرة[^<]*<\/h2>/g, (m) => { const n = html.indexOf('<h2', m.index + m[0].length); return n < 0 ? html.length : n; });
  cuts.sort((a, b) => a[0] - b[0]);
  let out = '';
  let from = 0;
  for (const [a, b] of cuts) {
    if (a < from) continue;
    out += html.slice(from, a);
    from = b;
  }
  return out + html.slice(from);
}

export interface PrintItem {
  key: string;
  /** Box kinds left out of lesson text (text kind only). */
  omit?: BoxKind[];
  /** Print size; missing (entries saved before it existed) = normal. */
  density?: Density;
  subject: string;
  kind: PrintKind;
  /** Lessons from–to (n), or pictures from–to (1-based) for «pictures». */
  from: number;
  to: number;
  /** Chosen pages of this entry, 1-based, inclusive. */
  pageFrom: number;
  pageTo: number;
  /** How many pages the entry had when it was added (shown in the list). */
  pages: number;
}

export interface SubjectData { lessons: Lesson[]; questions: Question[]; cards: Card[]; extras: unknown; essays?: Essay[]; summary?: LessonSummary[] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inRange = (n: number, from: number, to: number) => n >= Math.min(from, to) && n <= Math.max(from, to);
const BREAK = '<div class="pg-break"></div>';

/** Local pictures of a subject (summary pages), in order. */
export const subjectPictures = (d: Pick<SubjectData, 'lessons' | 'extras'>) => imagePaths([d.lessons.map((l) => l.html), d.extras]);

/** Lesson band of the styled question papers: «الدرس N» pill + title. */
const band = (l: Pick<Lesson, 'num' | 'title'>) => `<h2 class="qx-head"><span class="k">${esc(l.num)}</span><span class="t">${esc(l.title)}</span></h2>`;
/** Cover of a styled question paper: kind, lesson span, count. */
function cover(kind: string, ls: Pick<Lesson, 'num'>[], count: number): string {
  const span = !ls.length ? '' : ls.length === 1 ? esc(ls[0]!.num) : `${esc(ls[0]!.num)} – ${esc(ls[ls.length - 1]!.num)}`;
  return `<h1 class="qx-cover"><span class="k">${esc(kind)}</span><span class="t">${span}</span><span class="m">${count} سؤالاً</span></h1>`;
}

/** HTML chunks for an entry; each chunk starts a new page. Empty when the range has nothing of that kind. */
export function itemChunks(kind: PrintKind, d: SubjectData, from: number, to: number, omit: readonly string[] = []): string[] {
  const lessons = d.lessons.filter((l) => inRange(l.n, from, to));
  const sec = (l: Lesson, what: string) => `<h2 class="pl-sec">${what} ${esc(l.num)}: ${esc(l.title)}</h2>`;
  switch (kind) {
    case 'text':
      return lessons.map((l) => `<h1 class="pl-title">${esc(l.num)}: ${esc(l.title)}</h1>${l.meta ? `<p class="pl-meta">${esc(l.meta)}</p>` : ''}${masalaPrintHtml(stripBoxes(l.html, omit))}`);
    case 'summary': {
      const have = lessons.flatMap((l) => {
        const sm = d.summary?.find((x) => x.lesson === l.n);
        return sm && summaryCount(sm) ? [{ l, sm }] : [];
      });
      if (!have.length) return [];
      const span = have.length === 1 ? esc(have[0]!.l.num) : `${esc(have[0]!.l.num)} – ${esc(have[have.length - 1]!.l.num)}`;
      const cover = `<h1 class="smx-cover"><span class="k">ملخص ليلة الامتحان</span><span class="t">${span}</span><span class="lg"><i class="c-defs">التعاريف</i><i class="c-nums">المدد والأرقام</i><i class="c-tables">المقارنات</i><i class="c-traps">الفخاخ</i></span></h1>`;
      return [`<div class="smx">${cover}${have.map(({ l, sm }) => `<h2 class="smx-head"><span class="k">ملخص ${esc(l.num)}</span><span class="t">${esc(l.title)}</span></h2><div class="sm">${summaryHtml(sm)}</div>`).join('')}</div>`];
    }
    case 'questions':
    case 'answers': {
      const parts = lessons.flatMap((l) => {
        const qs = d.questions.filter((q) => q.lesson === l.n && !q.wizari);
        return qs.length ? [{ l, n: qs.length, html: `${band(l)}<div class="qs">${questionsHtml(qs, kind === 'answers')}</div>` }] : [];
      });
      if (!parts.length) return [];
      return [`<div class="qx t-q">${cover(kind === 'answers' ? 'أسئلة الاختيارات مع الأجوبة' : 'أسئلة الاختيارات', parts.map((p) => p.l), parts.reduce((a, p) => a + p.n, 0))}${parts.map((p) => p.html).join('')}</div>`];
    }
    case 'cards': {
      const parts = lessons.flatMap((l) => {
        const cs = d.cards.filter((c) => c.lesson === l.n);
        return cs.length ? [`${sec(l, 'بطاقات')}<div class="cs">${cardsHtml(cs)}</div>`] : [];
      });
      return parts.length ? [parts.join('')] : [];
    }
    case 'essays':
    case 'essays-answers': {
      const list = (d.essays ?? []).filter((e) => inRange(e.lesson, from, to));
      const html = essaySheet(list, kind === 'essays-answers', d.lessons);
      return html ? [`<div class="qx t-e">${cover(kind === 'essays-answers' ? 'الأسئلة المقالية مع الأجوبة النموذجية' : 'الأسئلة المقالية', d.lessons.filter((l) => list.some((e) => e.lesson === l.n)), list.length)}${html}</div>`] : [];
    }
    case 'wizari':
    case 'wizari-answers': {
      const list = d.questions.filter((q) => q.wizari && q.lesson !== null && inRange(q.lesson, from, to));
      const html = wizariSheet(list, kind === 'wizari-answers', d.lessons);
      return html ? [`<div class="qx t-w">${cover(kind === 'wizari-answers' ? 'الأسئلة الوزارية مع مفتاح الأجوبة' : 'الأسئلة الوزارية', d.lessons.filter((l) => list.some((q) => q.lesson === l.n)), list.length)}${html}</div>`] : [];
    }
    case 'pictures':
      return subjectPictures(d)
        .filter((_, i) => inRange(i + 1, from, to))
        .map((src) => `<figure class="pl-pic unsplittable"><img src="${esc(src)}" alt=""></figure>`);
  }
}

const ESSAY_ORDER: [EssayType, string][] = [['def', 'التعاريف'], ['enum', 'التعدادات'], ['explain', 'التوضيح'], ['compare', 'المقارنات'], ['discuss', 'التكلّم'], ['blank', 'ملء الفراغات']];

/** An exam sheet: essay questions grouped by type, numbered across the sheet; model answers optional. */
const WZ_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ'];
/** A ministerial-style paper: per lesson, numbered stems, options أ–هـ in the authored order; key at the end of each lesson when asked. */
export function wizariSheet(list: Question[], answers: boolean, lessons: Lesson[] = []): string {
  const ns = [...new Set(list.map((q) => q.lesson!))].sort((x, y) => x - y);
  return ns.map((n) => {
    const l = lessons.find((x) => x.n === n);
    const qs = list.filter((q) => q.lesson === n);
    const items = qs.map((q, i) => `<div class="pq wz"><p><b class="n">${i + 1}</b> ${esc(q.prompt)}</p><ul class="wz-o">${q.options.map((o, k) => `<li${answers && k === q.answer ? ' class="ok"' : ''}><b>${WZ_LETTERS[k]}-</b> ${esc(o)}</li>`).join('')}</ul></div>`);
    const key = answers ? `<p class="wz-key"><b>مفتاح الأجوبة:</b> ${qs.map((q, i) => `${i + 1}-${WZ_LETTERS[q.answer]}`).join('  ·  ')}</p>` : '';
    return `${band(l ?? { num: `الدرس ${n}`, title: '' })}${items.join('')}${key}`;
  }).join('');
}

export function essaySheet(list: Essay[], answers: boolean, lessons: Lesson[] = []): string {
  const ns = [...new Set(list.map((e) => e.lesson))].sort((x, y) => x - y);
  return ns.map((n) => {
    const l = lessons.find((x) => x.n === n);
    let k = 0;
    const groups = ESSAY_ORDER.flatMap(([t, title]) => {
      const qs = list.filter((e) => e.lesson === n && e.type === t).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
      if (!qs.length) return [];
      const items = qs.map((e) => {
        const prompt = e.type === 'blank' ? esc(e.text!).replace(/_{3,}/g, '........') : esc(e.prompt);
        const ans = !answers ? '' : e.type === 'enum' ? `<ol class="ans">${e.points!.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : `<p class="ans">${esc(e.answer).replace(/\n/g, '<br>')}</p>`;
        return `<div class="pq"><p><b class="n">${++k}</b> ${prompt}</p>${ans}</div>`;
      });
      return [`<h3 class="es-type">${title}</h3>${items.join('')}`];
    });
    return `${band(l ?? { num: `الدرس ${n}`, title: '' })}${groups.join('')}`;
  }).join('');
}

/**
 * Joins chunks into one flow for the splitter. Normal size starts every chunk (lesson) on a new page;
 * the compact sizes run lessons on, except pictures, which always get a page each.
 */
export const flowHtml = (chunks: string[], density: Density = 'normal', kind?: PrintKind) =>
  density === 'normal' || kind === 'pictures' ? chunks.map((c) => BREAK + c).join('') : BREAK + chunks.join('');

/** «نص الدروس 1–5» … the footer title of an entry. */
export function itemTitle(it: Pick<PrintItem, 'kind' | 'from' | 'to'>): string {
  const a = Math.min(it.from, it.to);
  const b = Math.max(it.from, it.to);
  const range = a === b ? String(a) : `${a}–${b}`;
  if (it.kind === 'pictures') return `${KIND_LABEL.pictures} ${range}`;
  return `${KIND_LABEL[it.kind]} — ${a === b ? 'الدرس' : 'الدروس'} ${range}`;
}

/** Keeps a chosen page range inside 1..pages, from ≤ to. */
export function clampPages(from: number, to: number, pages: number): [number, number] {
  const c = (x: number) => Math.min(Math.max(1, Math.round(x) || 1), Math.max(1, pages));
  const [a, b] = [c(from), c(to)];
  return a <= b ? [a, b] : [b, a];
}
