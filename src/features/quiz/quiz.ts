import { isCatchAll } from '../../lib/catchAll';
import type { Question } from '../../data/content';
import type { LawDB, Attempt } from '../../data/db';
import { bump } from '../progress/progress';

export const PASS = 80;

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
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);
export const makeSession = () => (globalThis.crypto?.randomUUID?.() ?? `s-${Date.now()}-${Math.random()}`);

/** n distinct questions, deterministic for a seed. */
export const pickQuestions = (all: Question[], n: number, seed: number): Question[] => shuffle(all, rng(seed)).slice(0, n);

export interface Prepared extends Question { order: number[] }
/** Shuffles the options; `answer` points at the same text as before. */
export function prepare(q: Question, seed: number): Prepared {
  // «جميع ما ذكر» and the like only make sense after the other options, so they keep their place at the end.
  const idx = q.options.map((_, i) => i);
  const tail = idx.filter((i) => isCatchAll(q.options[i]!));
  const order = [...shuffle(idx.filter((i) => !tail.includes(i)), rng(seed ^ hash(q.id))), ...tail];
  return { ...q, options: order.map((i) => q.options[i]!), answer: order.indexOf(q.answer), order };
}
function hash(s: string) {
  let h = 0x811c9dc5;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  return h;
}

const subjectOf = (questionId: string) => questionId.split(':')[0]!;

/**
 * Records one answer in one transaction: the attempt (unique per session+question, so a
 * double tap or retry is ignored) and the mistakes bank.
 */
export async function answerQuestion(
  d: LawDB,
  a: { sessionId: string; question: Question; chosen: number; correct: boolean; mode: Attempt['mode'] },
): Promise<{ recorded: boolean }> {
  const qid = a.question.id;
  return d.transaction('rw', d.attempts, d.mistakes, d.activity, async () => {
    const dup = await d.attempts.where('[sessionId+questionId]').equals([a.sessionId, qid]).first();
    if (dup) return { recorded: false };
    const at = Date.now();
    await d.attempts.add({ sessionId: a.sessionId, questionId: qid, subject: subjectOf(qid), chosen: a.chosen, correct: a.correct, at, mode: a.mode });
    await bump(d, { answers: 1 }, new Date(at));
    const m = await d.mistakes.get(qid);
    if (!a.correct) {
      await d.mistakes.put({ questionId: qid, subject: subjectOf(qid), lastWrongAt: at, timesWrong: (m?.timesWrong ?? 0) + 1, rightStreak: 0, cleared: 0 });
    } else if (m && !m.cleared && a.mode === 'mistakes') {
      // SPEC 9: a question leaves the bank after 2 correct retries *in the mistakes bank*
      const streak = m.rightStreak + 1;
      await d.mistakes.put({ ...m, rightStreak: streak, cleared: streak >= 2 ? 1 : 0 });
    }
    return { recorded: true };
  });
}

/** Saves a finished lesson quiz; the best score is kept. */
export async function finishLessonQuiz(d: LawDB, lessonId: string, pct: number): Promise<void> {
  if (!(pct >= 0 && pct <= 100)) throw new RangeError(`score ${pct}`);
  await d.transaction('rw', d.progress, async () => {
    const old = await d.progress.get(lessonId);
    await d.progress.put({
      lessonId,
      subject: lessonId.split(':')[0]!,
      readPct: old?.readPct ?? 0,
      completedAt: old?.completedAt,
      quizBest: Math.max(old?.quizBest ?? 0, Math.round(pct)),
      openedAt: old?.openedAt ?? Date.now(),
    });
  });
}

/** Ids of questions still in the bank (optionally for one subject), most recent mistakes first. */
export async function mistakesToPractice(d: LawDB, subject?: string): Promise<string[]> {
  const rows = await d.mistakes.where('cleared').equals(0).toArray();
  return rows.filter((m) => !subject || m.subject === subject).sort((a, b) => b.lastWrongAt - a.lastWrongAt).map((m) => m.questionId);
}
