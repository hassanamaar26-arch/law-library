// العقود المسماة + المواريث: content is markup parsed by their own (vendored) parsers.
import type { Card, CardKind, Lesson, Question } from './schema';
import type { Imported } from './shared';
import { renderBlocks, type RBlock } from './render';
import { esc, indexSections, minutesFor, uniqueIds } from './util';
import { parseLesson as parseUqud } from '../../src/vendor/uqud/content/parse';
import { CHAPTERS as UQ_CH, LESSON_SOURCES as UQ_SRC } from '../../src/vendor/uqud/content/lessons';
import { allCards as uqCards } from '../../src/vendor/uqud/study/cards';
import { bankQuestions, rng, tableQuestions } from '../../src/vendor/uqud/study/quiz';
import { DRILL } from '../../src/vendor/uqud/content/drill';
import compareSrc from '../../src/vendor/uqud/content/compare.md?raw';
import { parseLesson as parseMaw } from '../../src/vendor/mawarith/content/parse';
import { CHAPTERS as MW_CH, LESSON_SOURCES as MW_SRC } from '../../src/vendor/mawarith/content/lessons';
import { allCards as mwCards } from '../../src/vendor/mawarith/study/cards';
import { questionPool } from '../../src/vendor/mawarith/study/quiz';

const attr = (s: string) => esc(s).replace(/"/g, '&quot;');

function masalaHtml(b: RBlock): string {
  const data = { school: b.school, case: b.case, opts: b.opts, estate: b.estate, stage: b.stage };
  return `<figure class="masala" data-masala="${attr(JSON.stringify(data))}"><figcaption>مسألة: ${esc(String(b.title ?? ''))}</figcaption></figure>`;
}

function lessonsFrom(id: string, chapters: { title: string; lessons: { n: number; title: string }[] }[], src: Record<number, string>, parse: (s: string, name?: string) => { title: string; subtitle: string; blocks: unknown[] }): Lesson[] {
  const out: Lesson[] = [];
  for (const ch of chapters) {
    for (const l of ch.lessons) {
      const source = src[l.n];
      if (!source) throw new Error(`${id}: lesson ${l.n} has no source`);
      const parsed = parse(source, `${id}/${l.n}`);
      const { html, sections } = indexSections(renderBlocks(parsed.blocks as RBlock[], masalaHtml));
      out.push({ id: `${id}:${l.n}`, n: l.n, num: `الدرس ${l.n}`, title: l.title, meta: parsed.subtitle, bab: ch.title, fasl: '', pages: null, minutes: minutesFor(html), sections, html });
    }
  }
  return out.sort((a, b) => a.n - b.n);
}

const toCard = (id: string) => (c: { id: string; lesson: number; kind: string; front: string; back: string; masala?: any }): Card => ({
  id: `${id}:${c.id}`, lesson: c.lesson, kind: c.kind as CardKind, front: c.front, back: c.back,
  ...(c.masala ? { masala: c.masala } : {}),
});
const toQuestion = (id: string) => (q: { id: string; lesson: number; prompt: string; options: string[]; correct: number; explain: string }): Question => ({
  id: `${id}:${q.id}`, lesson: q.lesson, prompt: q.prompt, options: q.options, answer: q.correct, explain: q.explain,
});

export function importUqud(id: string): Imported {
  const lessons = lessonsFrom(id, UQ_CH, UQ_SRC, parseUqud);
  const cards = uqCards();
  const questions = [...bankQuestions(null, rng(1)), ...tableQuestions(null, cards)].map(toQuestion(id));
  const cmp = parseUqud(compareSrc, 'compare');
  return {
    lessons,
    questions: uniqueIds(questions),
    cards: uniqueIds(cards.map(toCard(id))),
    extras: {
      compare: { title: cmp.title, subtitle: cmp.subtitle, html: indexSections(renderBlocks(cmp.blocks as RBlock[])).html },
      whichContract: DRILL.map((d) => ({ ...d, id: `${id}:${d.id}` })),
    },
    images: [],
  };
}

export function importMawarith(id: string): Imported {
  const lessons = lessonsFrom(id, MW_CH, MW_SRC, parseMaw);
  const cards = mwCards();
  const questions = lessons.flatMap((l) => questionPool(l.n, cards)).map(toQuestion(id));
  return { lessons, questions: uniqueIds(questions), cards: uniqueIds(cards.map(toCard(id))), extras: {}, images: [] };
}
