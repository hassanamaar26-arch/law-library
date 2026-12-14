// What one entry of the print list contains, as HTML chunks. Each chunk starts on a new page
// (a lesson, a picture); the page splitter then cuts each chunk into A4 pages.
import type { Card, Lesson, Question } from '../../data/content';
import { cardsHtml, questionsHtml } from '../../print/printDoc';
import { masalaPrintHtml } from '../../print/masalaPrint';
import { imagePaths } from '../offline/offline';

export type PrintKind = 'text' | 'questions' | 'answers' | 'cards' | 'pictures';

export const KIND_LABEL: Record<PrintKind, string> = {
  text: 'نص الدروس',
  questions: 'الأسئلة',
  answers: 'الأسئلة مع الأجوبة',
  cards: 'بطاقات الفخاخ والحفظ',
  pictures: 'ملخصات الصور',
};

export interface PrintItem {
  key: string;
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

export interface SubjectData { lessons: Lesson[]; questions: Question[]; cards: Card[]; extras: unknown }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inRange = (n: number, from: number, to: number) => n >= Math.min(from, to) && n <= Math.max(from, to);
const BREAK = '<div class="pg-break"></div>';

/** Local pictures of a subject (summary pages), in order. */
export const subjectPictures = (d: Pick<SubjectData, 'lessons' | 'extras'>) => imagePaths([d.lessons.map((l) => l.html), d.extras]);

/** HTML chunks for an entry; each chunk starts a new page. Empty when the range has nothing of that kind. */
export function itemChunks(kind: PrintKind, d: SubjectData, from: number, to: number): string[] {
  const lessons = d.lessons.filter((l) => inRange(l.n, from, to));
  const sec = (l: Lesson, what: string) => `<h2 class="pl-sec">${what} ${esc(l.num)}: ${esc(l.title)}</h2>`;
  switch (kind) {
    case 'text':
      return lessons.map((l) => `<h1 class="pl-title">${esc(l.num)}: ${esc(l.title)}</h1>${l.meta ? `<p class="pl-meta">${esc(l.meta)}</p>` : ''}${masalaPrintHtml(l.html)}`);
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
    case 'pictures':
      return subjectPictures(d)
        .filter((_, i) => inRange(i + 1, from, to))
        .map((src) => `<figure class="pl-pic unsplittable"><img src="${esc(src)}" alt=""></figure>`);
  }
}

/** Joins chunks into one flow for the splitter, with a forced page break before each chunk. */
export const flowHtml = (chunks: string[]) => chunks.map((c) => BREAK + c).join('');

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
