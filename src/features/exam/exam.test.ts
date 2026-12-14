import 'fake-indexeddb/auto';
import { LawDB } from '../../data/db';
import { startExam, setAnswer, submitExam, runningExam, timeLeft, breakdown } from './exam';
import type { Question } from '../../data/content';

const q = (i: number, lesson: number | null = 1): Question => ({ id: `ithbat:${i}`, lesson, prompt: `س${i}`, options: ['أ', 'ب', 'ج', 'د'], answer: 0, explain: '', ...(lesson === null ? { chapter: 'باب الحجز' } : {}) });
const pool = Array.from({ length: 50 }, (_, i) => q(i, (i % 5) + 1));

let db: LawDB;
beforeEach(async () => {
  db = new LawDB(`e-${Math.random()}`);
  await db.open();
});

describe('exam', () => {
  it('freezes its questions at start and is found again after the app is killed', async () => {
    const e = await startExam(db, pool, { subjects: ['ithbat'], count: 20, minutes: 30 }, 7, 1000);
    expect(e.questionIds).toHaveLength(20);
    const again = new LawDB(db.name); // a fresh connection = app reopened
    const r = await runningExam(again);
    expect(r?.sessionId).toBe(e.sessionId);
    expect(r?.questionIds).toEqual(e.questionIds);
  });

  it('saves each answer as it is chosen, and the latest choice wins', async () => {
    const e = await startExam(db, pool, { subjects: ['ithbat'], count: 5, minutes: 0 }, 1, 0);
    const id = e.questionIds[0]!;
    await setAnswer(db, e.sessionId, id, 2);
    await setAnswer(db, e.sessionId, id, 0);
    expect((await db.exams.get(e.sessionId))?.answers[id]).toBe(0);
  });

  it('refuses answers after submit and submits only once', async () => {
    const e = await startExam(db, pool, { subjects: ['ithbat'], count: 3, minutes: 0 }, 1, 0);
    await setAnswer(db, e.sessionId, e.questionIds[0]!, 0);
    const byId = new Map(pool.map((x) => [x.id, x]));
    const r1 = await submitExam(db, e.sessionId, byId);
    const r2 = await submitExam(db, e.sessionId, byId);
    expect(r1).toEqual(r2);
    expect(r1.right).toBe(1);
    expect(r1.total).toBe(3);
    expect(await db.attempts.count()).toBe(3); // unanswered count as wrong, once
    expect(await db.mistakes.count()).toBe(2);
    await expect(setAnswer(db, e.sessionId, e.questionIds[1]!, 0)).rejects.toThrow();
    expect(await runningExam(db)).toBeUndefined();
  });

  it('only one exam runs at a time', async () => {
    await startExam(db, pool, { subjects: ['ithbat'], count: 3, minutes: 0 }, 1, 0);
    await expect(startExam(db, pool, { subjects: ['ithbat'], count: 3, minutes: 0 }, 2, 0)).rejects.toThrow();
  });

  it('counts time down from the start and never below zero', () => {
    expect(timeLeft({ startedAt: 0, minutes: 30 }, 10 * 60_000)).toBe(20 * 60_000);
    expect(timeLeft({ startedAt: 0, minutes: 30 }, 99 * 60_000)).toBe(0);
    expect(timeLeft({ startedAt: 0, minutes: 0 }, 99 * 60_000)).toBeNull();
  });

  it('breaks results down by باب (exam-pool questions by their chapter)', () => {
    const qs = [q(1, 1), q(2, 1), q(3, 2), q(4, null)];
    const babOf = (n: number) => (n === 1 ? 'الباب الأول' : 'الباب الثاني');
    const rows = breakdown(qs, { 'ithbat:1': 0, 'ithbat:2': 1, 'ithbat:4': 0 }, babOf);
    expect(rows).toEqual([
      { chapter: 'الباب الأول', right: 1, total: 2 },
      { chapter: 'الباب الثاني', right: 0, total: 1 },
      { chapter: 'باب الحجز', right: 1, total: 1 },
    ]);
  });
});
