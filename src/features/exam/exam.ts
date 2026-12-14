import type { Question } from '../../data/content';
import type { ExamRow, LawDB } from '../../data/db';
import { answerQuestion, makeSession, pickQuestions } from '../quiz/quiz';

export interface ExamConfig { subjects: string[]; count: number; minutes: number; babs?: string[] }
export interface ExamResult { total: number; right: number; pct: number }

/** The pool is filtered before startExam. Keeps questions whose chapter (key «subject|باب») was chosen; no choice = everything. */
export function filterByBabs(pool: Question[], babs: string[] | undefined, babOf: (q: Question) => string): Question[] {
  if (!babs?.length) return pool;
  const want = new Set(babs);
  return pool.filter((q) => want.has(babOf(q)));
}

/** The chapter key of a question: its lesson's باب, or its exam-pool chapter. */
export const chapterKey = (q: Question, babOfLesson: (subject: string, n: number) => string | undefined) => {
  const s = q.id.split(':')[0]!;
  return `${s}|${(q.lesson === null ? q.chapter : babOfLesson(s, q.lesson)) || 'أخرى'}`;
};

export const runningExam = (d: LawDB) => d.exams.where('status').equals('running').first();

/** Starts an exam; its questions are frozen so a reopened app shows the same exam. */
export async function startExam(d: LawDB, pool: Question[], config: ExamConfig, seed: number, now = Date.now()): Promise<ExamRow> {
  return d.transaction('rw', d.exams, async () => {
    if (await runningExam(d)) throw new Error('an exam is already running');
    const row: ExamRow = { sessionId: makeSession(), status: 'running', startedAt: now, questionIds: pickQuestions(pool, config.count, seed).map((q) => q.id), answers: {}, config };
    if (!row.questionIds.length) throw new Error('no questions for this exam');
    await d.exams.add(row);
    return row;
  });
}

export async function setAnswer(d: LawDB, sessionId: string, questionId: string, chosen: number): Promise<void> {
  await d.transaction('rw', d.exams, async () => {
    const e = await d.exams.get(sessionId);
    if (!e || e.status !== 'running') throw new Error('exam is not running');
    if (!e.questionIds.includes(questionId)) throw new Error('question not in this exam');
    await d.exams.update(sessionId, { answers: { ...e.answers, [questionId]: chosen } });
  });
}

/**
 * Ends the exam once, in ONE transaction: status, every attempt (unanswered = wrong) and the mistakes
 * bank commit together or not at all — so an app killed mid-submit leaves the exam still running,
 * and an answer racing with submit either lands before it (and is counted) or is refused.
 */
export async function submitExam(d: LawDB, sessionId: string, byId: Map<string, Question>): Promise<ExamResult> {
  return d.transaction('rw', [d.exams, d.attempts, d.mistakes, d.activity], async () => {
    const e = await d.exams.get(sessionId);
    if (!e) throw new Error('no such exam');
    if (e.status === 'running') {
      await d.exams.update(sessionId, { status: 'done', finishedAt: Date.now() });
      for (const id of e.questionIds) {
        const q = byId.get(id);
        if (!q) continue;
        const chosen = e.answers[id];
        await answerQuestion(d, { sessionId, question: q, chosen: chosen ?? -1, correct: chosen === q.answer, mode: 'exam' });
      }
    }
    const right = e.questionIds.filter((id) => byId.get(id) && e.answers[id] === byId.get(id)!.answer).length;
    const total = e.questionIds.length;
    return { total, right, pct: Math.round((100 * right) / total) };
  });
}

export function timeLeft(e: { startedAt: number; minutes: number }, now = Date.now()): number | null {
  if (!e.minutes) return null;
  const full = e.minutes * 60_000;
  // a clock moved backwards (now < startedAt) must not add time
  return Math.min(full, Math.max(0, e.startedAt + full - now));
}

export function breakdown(qs: Question[], answers: Record<string, number>, babOf: (lesson: number) => string) {
  const rows = new Map<string, { chapter: string; right: number; total: number }>();
  for (const q of qs) {
    const chapter = q.lesson === null ? (q.chapter ?? 'أخرى') : babOf(q.lesson);
    const r = rows.get(chapter) ?? { chapter, right: 0, total: 0 };
    r.total++;
    if (answers[q.id] === q.answer) r.right++;
    rows.set(chapter, r);
  }
  return [...rows.values()];
}
