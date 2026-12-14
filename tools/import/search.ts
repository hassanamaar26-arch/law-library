// Builds one MiniSearch index per subject (serialised to content/<id>/search.json).
import MiniSearch from 'minisearch';
import type { Card, Lesson, Question } from './schema';
import { tokens } from '../../src/lib/arabic';
import { stripTags } from './util';

export interface SearchDoc { id: string; kind: 'L' | 'Q' | 'C'; ref: string; lesson: number | null; sec: number; title: string; text: string; pre: string }

export const SEARCH_OPTIONS = {
  fields: ['title', 'text'],
  storeFields: ['kind', 'ref', 'lesson', 'sec', 'title', 'pre'],
  tokenize: (s: string) => tokens(s),
  processTerm: (t: string) => t,
};

const pre = (s: string) => (s.length > 150 ? `${s.slice(0, 150)}…` : s);

export function searchDocs(subject: string, lessons: Lesson[], questions: Question[], cards: Card[]): SearchDoc[] {
  const docs: SearchDoc[] = [];
  for (const l of lessons) {
    // section 0 = text before the first h2 (or the whole lesson), then one doc per h2
    const parts = l.html.split(/(?=<h2[\s>])/);
    parts.forEach((part, i) => {
      const heading = /^<h2[^>]*>([\s\S]*?)<\/h2>/.exec(part);
      const text = stripTags(part);
      if (!text) return;
      const secIdx = heading ? l.sections.indexOf(stripTags(heading[1]!)) : -1;
      docs.push({ id: `L|${l.id}|${i}`, kind: 'L', ref: l.id, lesson: l.n, sec: secIdx, title: heading ? `${l.title} — ${stripTags(heading[1]!)}` : l.title, text, pre: pre(text) });
    });
  }
  for (const q of questions) {
    const text = [q.prompt, q.options[q.answer], q.explain].join(' ');
    docs.push({ id: `Q|${q.id}`, kind: 'Q', ref: q.id, lesson: q.lesson, sec: -1, title: q.prompt, text, pre: pre(`الجواب: ${q.options[q.answer]}`) });
  }
  for (const c of cards) {
    docs.push({ id: `C|${c.id}`, kind: 'C', ref: c.id, lesson: c.lesson, sec: -1, title: c.front, text: c.back, pre: pre(c.back) });
  }
  void subject;
  return docs;
}

export function buildIndex(docs: SearchDoc[]): string {
  const ms = new MiniSearch<SearchDoc>(SEARCH_OPTIONS);
  ms.addAll(docs);
  return JSON.stringify(ms);
}
