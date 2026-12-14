// Multiple-choice questions: the hand-written bank first, then questions built from the lesson tables.
import { BANK } from '../content/bank';
import type { StudyCard } from './cards';

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
  explain: string;
  lesson: number;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Bank MCQs, options shuffled per seed (the explanation never refers to a letter). */
export function bankQuestions(lessons: Set<number> | null, r: () => number): Question[] {
  return BANK.filter((q) => q.type === 'mcq' && (!lessons || lessons.has(q.lesson))).map((q) => {
    const opts = shuffle(q.options!, r);
    return { id: q.id, lesson: q.lesson, prompt: q.prompt, options: opts, correct: opts.indexOf(q.options![q.correct!]!), explain: q.explain };
  });
}

/** Questions from table rows: distractors are other answers to the same column of the same table. */
export function tableQuestions(lessons: Set<number> | null, cards: StudyCard[]): Question[] {
  const mine = cards.filter((c) => c.kind === 'table' && (!lessons || lessons.has(c.lesson)));
  const out: Question[] = [];
  for (const c of mine) {
    const others = [...new Set(mine.filter((o) => o.id !== c.id && o.group === c.group && o.back !== c.back && o.back.length < 150).map((o) => o.back))];
    if (others.length < 2 || c.back.length >= 150) continue;
    const r = rng(parseInt(c.id, 36));
    const opts = shuffle([c.back, ...shuffle(others, r).slice(0, 3)], r);
    out.push({ id: `t${c.id}`, lesson: c.lesson, prompt: c.front, options: opts, correct: opts.indexOf(c.back), explain: c.back });
  }
  return out;
}

const valid = (q: Question) => q.correct >= 0 && new Set(q.options).size === q.options.length && q.options.length >= 2;

/** A lesson check: bank questions first, topped up from the tables. */
export function lessonQuiz(lesson: number, cards: StudyCard[], seed: number, size = 6): Question[] {
  const r = rng(seed);
  const set = new Set([lesson]);
  const bank = shuffle(bankQuestions(set, r).filter(valid), r);
  const tables = shuffle(tableQuestions(set, cards).filter(valid), r);
  return shuffle([...bank, ...tables].slice(0, size), r);
}

/** A mixed exam over several lessons, spread across them. */
export function examQuiz(lessons: number[], cards: StudyCard[], seed: number, size: number, withTables = true): Question[] {
  const r = rng(seed);
  const set = new Set(lessons);
  const pool = shuffle([...bankQuestions(set, r), ...(withTables ? tableQuestions(set, cards) : [])].filter(valid), r);
  // round-robin over lessons so one long lesson does not dominate
  const by = new Map<number, Question[]>();
  for (const q of pool) by.set(q.lesson, [...(by.get(q.lesson) ?? []), q]);
  const queues = shuffle([...by.values()], r);
  const out: Question[] = [];
  while (out.length < size && queues.some((q) => q.length)) {
    for (const q of queues) { const x = q.shift(); if (x && out.length < size) out.push(x); }
  }
  return out;
}

export const PASS = 0.8;
