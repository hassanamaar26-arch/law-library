// قانون العقوبات — القسم الخاص (penal-special: window.APP_DATA).
import { join } from 'node:path';
import type { Card, Lesson, Question } from './schema';
import type { Imported } from './shared';
import { indexSections, loadGlobals, minutesFor, uniqueIds } from './util';
import { pipeTablesInParagraphs } from './fixups';

export function importPenal(id: string, dir: string): Imported {
  const D = loadGlobals(join(dir, 'content.js')).APP_DATA;
  const lessons: Lesson[] = [];
  const questions: Question[] = [];
  const cards: Card[] = [];
  const cases: unknown[] = [];
  const lessonOf = new Map<string, number>();
  let n = 0;
  for (const ch of D.chapters) {
    for (const l of ch.lessons) {
      n += 1;
      lessonOf.set(l.id, n);
      const { html, sections } = indexSections(pipeTablesInParagraphs(l.html));
      lessons.push({ id: `${id}:${n}`, n, num: `الدرس ${n}`, title: l.title, meta: l.sub ?? '', bab: ch.title, fasl: '', pages: null, minutes: minutesFor(html), sections, html });
      for (const q of l.quiz) questions.push({ id: `${id}:${q.id}`, lesson: n, prompt: q.q, options: q.o, answer: q.a, explain: q.e ?? '' });
      for (const c of l.cards) cards.push({ id: `${id}:${c.id}`, lesson: n, kind: 'note', front: c.f, back: c.b });
      for (const c of l.cases ?? []) {
        cases.push({ id: `${id}:${c.id ?? `case-${n}-${cases.length}`}`, lesson: n, text: c.f, crimes: c.c, crime: c.ca, articles: c.a, article: c.aa, why: c.w });
      }
    }
  }
  const chapterTitle = new Map<string, string>(D.chapters.map((c: any) => [c.id, c.title]));
  for (const q of D.exampool) {
    questions.push({ id: `${id}:${q.id}`, lesson: null, chapter: chapterTitle.get(q.ch) ?? q.ch, prompt: q.q, options: q.o, answer: q.a, explain: q.e ?? '' });
  }
  return { lessons, questions, cards: uniqueIds(cards), extras: { cases: uniqueIds(cases as { id: string }[]) }, images: [] };
}
