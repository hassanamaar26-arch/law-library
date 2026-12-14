import type { Question } from '../../data/content';
import type { ExamRow, LawDB } from '../../data/db';
import { answerQuestion, makeSession, pickQuestions } from '../quiz/quiz';

export interface ExamConfig { subjects: string[]; count: number; minutes: number; babs?: string[] }
export interface ExamResult { total: number; right: number; pct: number }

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

/** Ends the exam once: every question is recorded (unanswered = wrong) and wrong ones go to the mistakes bank. */
export async function submitExam(d: LawDB, sessionId: string, byId: Map<string, Question>): Promise<ExamResult> {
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
}

export function timeLeft(e: { startedAt: number; minutes: number }, now = Date.now()): number | null {
  if (!e.minutes) return null;
  return Math.max(0, e.startedAt + e.minutes * 60_000 - now);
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
