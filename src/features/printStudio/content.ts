// What one entry of the print list contains, as HTML chunks. Each chunk starts on a new page
// (a lesson, a picture); the page splitter then cuts each chunk into A4 pages.
import type { Card, Essay, EssayType, Lesson, Question } from '../../data/content';
import { cardsHtml, questionsHtml } from '../../print/printDoc';
import { masalaPrintHtml } from '../../print/masalaPrint';
import { imagePaths } from '../offline/offline';
import type { Density } from '../../print/book';

export type PrintKind = 'text' | 'questions' | 'answers' | 'cards' | 'pictures' | 'essays' | 'essays-answers';

export const KIND_LABEL: Record<PrintKind, string> = {
  text: 'نص الدروس',
  questions: 'الأسئلة',
  answers: 'الأسئلة مع الأجوبة',
  cards: 'بطاقات الفخاخ والحفظ',
  pictures: 'ملخصات الصور',
  essays: 'الأسئلة المقالية',
  'essays-answers': 'الأسئلة المقالية مع الأجوبة',
};

/** Boxes inside lesson text that a print may leave out (class after «box»), in the order shown. */
export const BOX_KINDS = ['ex', 'anal', 'link', 'mnem', 'trap', 'note', 'big'] as const;
export type BoxKind = (typeof BOX_KINDS)[number];
export const BOX_LABEL: Record<BoxKind, string> = { ex: 'الأمثلة', anal: 'التشبيهات', link: 'الربط', mnem: 'التحفيظ', trap: 'الفخاخ', note: 'الملاحظات', big: 'الصورة الكبيرة' };

/** Removes whole `<div class="box KIND">…</div>` blocks (nested divs included) for the given kinds. */
export function stripBoxes(html: string, omit: readonly string[]): string {
  if (!omit.length) return html;
  const want = new RegExp(`<div class="box (?:${omit.join('|')})(?: [^"]*)?"`, 'g');
  let out = '';
  let from = 0;
  for (let m = want.exec(html); m; m = want.exec(html)) {
    if (m.index < from) continue;
    let depth = 0;
    const tag = /<div\b|<\/div>/g;
    tag.lastIndex = m.index;
    let end = html.length;
    for (let t = tag.exec(html); t; t = tag.exec(html)) {
      depth += t[0] === '</div>' ? -1 : 1;
      if (depth === 0) {
        end = tag.lastIndex;
        break;
      }
    }
    out += html.slice(from, m.index);
    from = end;
    want.lastIndex = end;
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

export interface SubjectData { lessons: Lesson[]; questions: Question[]; cards: Card[]; extras: unknown; essays?: Essay[] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inRange = (n: number, from: number, to: number) => n >= Math.min(from, to) && n <= Math.max(from, to);
const BREAK = '<div class="pg-break"></div>';

/** Local pictures of a subject (summary pages), in order. */
export const subjectPictures = (d: Pick<SubjectData, 'lessons' | 'extras'>) => imagePaths([d.lessons.map((l) => l.html), d.extras]);

/** HTML chunks for an entry; each chunk starts a new page. Empty when the range has nothing of that kind. */
export function itemChunks(kind: PrintKind, d: SubjectData, from: number, to: number, omit: readonly string[] = []): string[] {
  const lessons = d.lessons.filter((l) => inRange(l.n, from, to));
  const sec = (l: Lesson, what: string) => `<h2 class="pl-sec">${what} ${esc(l.num)}: ${esc(l.title)}</h2>`;
  switch (kind) {
    case 'text':
      return lessons.map((l) => `<h1 class="pl-title">${esc(l.num)}: ${esc(l.title)}</h1>${l.meta ? `<p class="pl-meta">${esc(l.meta)}</p>` : ''}${masalaPrintHtml(stripBoxes(l.html, omit))}`);
    case 'questions':
    case 'answers': {
      const parts = lessons.flatMap((l) => {
        const qs = d.questions.filter((q) => q.lesson === l.n);
        return qs.length ? [`${sec(l, 'أسئلة')}<div class="qs">${questionsHtml(qs, kind === 'answers')}</div>`] : [];
      });
      return parts.length ? [parts.join('')] : [];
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
      const html = essaySheet((d.essays ?? []).filter((e) => inRange(e.lesson, from, to)), kind === 'essays-answers');
      return html ? [html] : [];
    }
    case 'pictures':
      return subjectPictures(d)
        .filter((_, i) => inRange(i + 1, from, to))
        .map((src) => `<figure class="pl-pic unsplittable"><img src="${esc(src)}" alt=""></figure>`);
  }
}

const ESSAY_ORDER: [EssayType, string][] = [['def', 'التعاريف'], ['enum', 'التعدادات'], ['explain', 'التوضيح'], ['compare', 'المقارنات'], ['discuss', 'التكلّم'], ['blank', 'ملء الفراغات']];

/** An exam sheet: essay questions grouped by type, numbered across the sheet; model answers optional. */
export function essaySheet(list: Essay[], answers: boolean): string {
  let k = 0;
  const groups = ESSAY_ORDER.flatMap(([t, title]) => {
    const qs = list.filter((e) => e.type === t).sort((a, b) => a.lesson - b.lesson || a.id.localeCompare(b.id, 'en', { numeric: true }));
    if (!qs.length) return [];
    const items = qs.map((e) => {
      const prompt = e.type === 'blank' ? esc(e.text!).replace(/_{3,}/g, '........') : esc(e.prompt);
      const ans = !answers ? '' : e.type === 'enum' ? `<ol class="ans">${e.points!.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : `<p class="ans">${esc(e.answer).replace(/\n/g, '<br>')}</p>`;
      return `<div class="pq"><p><b>${++k}.</b> ${prompt}</p>${ans}</div>`;
    });
    return [`<h2 class="pl-sec">${title}</h2>${items.join('')}`];
  });
  return groups.join('');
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
