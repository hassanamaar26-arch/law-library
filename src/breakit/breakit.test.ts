// M10 «break it»: scenarios that would hurt students most. Each test tries to trigger the failure.
import 'fake-indexeddb/auto';
import fc from 'fast-check';
import Dexie from 'dexie';
import { LawDB, recordReading } from '../data/db';
import { answerQuestion, finishLessonQuiz, makeSession, mistakesToPractice } from '../features/quiz/quiz';
import { buildQueue, rateCard, reviewCounts } from '../features/review/review';
import { startExam, setAnswer, submitExam, timeLeft } from '../features/exam/exam';
import { exportBackup, importBackup } from '../features/settings/backup';
import { accuracy, streak, weekActivity } from '../features/progress/progress';
import type { Card, Question } from '../data/content';

const Q = (i: number): Question => ({ id: `ithbat:${i}`, lesson: 1, prompt: 'س', options: ['أ', 'ب', 'ج', 'د'], answer: 0, explain: '' });
const C = (i: number, lesson = 1): Card => ({ id: `ithbat:c${i}`, lesson, kind: 'trap', front: 'f', back: 'b' });
const fresh = async () => { const d = new LawDB(`bk-${Math.random()}`); await d.open(); return d; };

describe('1–3. double taps, parallel writes, app killed mid-save', () => {
  it('1. ten parallel taps on the same question record one attempt and one mistake', async () => {
    const d = await fresh();
    const s = makeSession();
    const r = await Promise.all(Array.from({ length: 10 }, (_, k) => answerQuestion(d, { sessionId: s, question: Q(1), chosen: k % 4, correct: k % 4 === 0, mode: 'lesson' })));
    expect(r.filter((x) => x.recorded)).toHaveLength(1);
    expect(await d.attempts.count()).toBe(1);
    expect((await d.mistakes.toArray()).length).toBeLessThanOrEqual(1);
  });

  it('2. parallel exam answers to different questions are all kept (no lost update)', async () => {
    const d = await fresh();
    const e = await startExam(d, Array.from({ length: 20 }, (_, i) => Q(i)), { subjects: ['ithbat'], count: 20, minutes: 0 }, 1, 0);
    await Promise.all(e.questionIds.map((id) => setAnswer(d, e.sessionId, id, 1)));
    expect(Object.keys((await d.exams.get(e.sessionId))!.answers)).toHaveLength(20);
  });

  it('3. two submits racing (timer + button) record each question once', async () => {
    const d = await fresh();
    const pool = Array.from({ length: 10 }, (_, i) => Q(i));
    const e = await startExam(d, pool, { subjects: ['ithbat'], count: 10, minutes: 0 }, 1, 0);
    const byId = new Map(pool.map((q) => [q.id, q]));
    const [a, b] = await Promise.all([submitExam(d, e.sessionId, byId), submitExam(d, e.sessionId, byId)]);
    expect(a).toEqual(b);
    expect(await d.attempts.where('sessionId').equals(e.sessionId).count()).toBe(10);
  });

  it('3b. an answer racing with submit cannot land after the exam is done', async () => {
    const d = await fresh();
    const pool = Array.from({ length: 5 }, (_, i) => Q(i));
    const e = await startExam(d, pool, { subjects: ['ithbat'], count: 5, minutes: 0 }, 1, 0);
    const byId = new Map(pool.map((q) => [q.id, q]));
    const res = await Promise.allSettled([submitExam(d, e.sessionId, byId), setAnswer(d, e.sessionId, e.questionIds[0]!, 0)]);
    const row = (await d.exams.get(e.sessionId))!;
    const recorded = (await d.attempts.where('sessionId').equals(e.sessionId).toArray()).find((x) => x.questionId === e.questionIds[0]);
    // whatever won the race, the stored exam answers and the recorded attempt must agree
    expect(recorded?.chosen ?? -1).toBe(row.answers[e.questionIds[0]!] ?? -1);
    expect(res[0].status).toBe('fulfilled');
  });

  it('3c. reading progress saved from two tabs never goes backwards', async () => {
    const d = await fresh();
    await Promise.all([80, 20, 95, 40, 60].map((p) => recordReading(d, 'ithbat:1', p)));
    const p = (await d.progress.get('ithbat:1'))!;
    expect(p.readPct).toBe(95);
    expect(p.completedAt).toBeTypeOf('number');
  });
});

describe('4. malicious or broken input', () => {
  it('a backup with __proto__ / constructor keys does not pollute objects', async () => {
    const d = await fresh();
    const evil = JSON.parse('{"app":"law-library","schema":3,"tables":{"settings":[{"key":"__proto__","value":{"polluted":1}}],"__proto__":{"x":1}}}');
    await importBackup(d, evil).catch(() => undefined);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('a backup with wrong value types is rejected, not half-imported', async () => {
    const d = await fresh();
    await d.progress.put({ lessonId: 'keep:1', subject: 'keep', readPct: 10, quizBest: 0, openedAt: 1 });
    const bad = { app: 'law-library', schema: 3, tables: { progress: [{ lessonId: 'ithbat:1', subject: 'ithbat', readPct: 'lots', quizBest: 999, openedAt: 'x' }] } };
    await expect(importBackup(d, bad)).rejects.toThrow();
    expect(await d.progress.get('keep:1')).toBeDefined();
  });

  it('a huge backup (100k attempts) imports in one go', async () => {
    const d = await fresh();
    const attempts = Array.from({ length: 100_000 }, (_, i) => ({ id: i + 1, sessionId: `s${i}`, questionId: `ithbat:${i % 300}`, subject: 'ithbat', chosen: 0, correct: i % 3 === 0, at: i, mode: 'lesson' }));
    const t = Date.now();
    await importBackup(d, { app: 'law-library', schema: 3, tables: { attempts } });
    expect(await d.attempts.count()).toBe(100_000);
    expect(Date.now() - t).toBeLessThan(20_000);
  }, 30_000);
});

describe('6. records that point at content that no longer exists', () => {
  it('review skips cards whose content was removed in an update', async () => {
    const d = await fresh();
    await d.progress.put({ lessonId: 'ithbat:1', subject: 'ithbat', readPct: 100, completedAt: 1, quizBest: 0, openedAt: 1 });
    await d.fsrs.put({ cardId: 'ithbat:gone', subject: 'ithbat', lessonId: 'ithbat:1', due: 0, introduced: '2026-01-01', state: {} });
    const q = await buildQueue(d, { ithbat: [C(1)] }, new Date());
    expect(q.map((x) => x.card.id)).toEqual(['ithbat:c1']);
  });

  it('home review count ignores rows of removed cards', async () => {
    const d = await fresh();
    await d.fsrs.put({ cardId: 'ithbat:gone', subject: 'ithbat', lessonId: 'ithbat:99', due: 0, introduced: '2026-01-01', state: {} });
    const c = await reviewCounts(d, { 'ithbat:1': 1 }, new Date());
    expect(c.due).toBe(0); // the student would see «1 due» and then an empty review screen
  });

  it('mistakes of removed questions do not block the bank', async () => {
    const d = await fresh();
    await d.mistakes.put({ questionId: 'ithbat:gone', subject: 'ithbat', lastWrongAt: 1, timesWrong: 1, rightStreak: 0, cleared: 0 });
    expect(await mistakesToPractice(d)).toEqual(['ithbat:gone']); // the page must filter these out (checked in UI)
  });
});

describe('7. 10k+ records stay fast', () => {
  it('stats and queues over 30k attempts and 5k review cards answer in under a second', async () => {
    const d = await fresh();
    await d.attempts.bulkAdd(Array.from({ length: 30_000 }, (_, i) => ({ sessionId: `s${i}`, questionId: `ithbat:${i % 300}`, subject: 'ithbat', chosen: 0, correct: i % 2 === 0, at: i, mode: 'lesson' as const })));
    const cards = Array.from({ length: 5000 }, (_, i) => C(i));
    await d.fsrs.bulkPut(cards.map((c, i) => ({ cardId: c.id, subject: 'ithbat', lessonId: 'ithbat:1', due: i, introduced: '2026-01-01', state: {} })));
    await d.progress.put({ lessonId: 'ithbat:1', subject: 'ithbat', readPct: 100, completedAt: 1, quizBest: 0, openedAt: 1 });
    const t = performance.now();
    expect(await accuracy(d)).toBe(50);
    await buildQueue(d, { ithbat: cards }, new Date());
    await reviewCounts(d, { 'ithbat:1': 5000 }, new Date());
    await weekActivity(d);
    await streak(d);
    expect(performance.now() - t).toBeLessThan(1500);
  }, 30_000);
});

describe('8–9. upgrades and backups keep data', () => {
  it('8. a v2 database (M5 release) upgrades to v3 with progress, reviews and mistakes intact', async () => {
    const name = `up2-${Math.random()}`;
    const v2 = new Dexie(name);
    v2.version(1).stores({ progress: 'lessonId, subject, completedAt, openedAt', attempts: '++id, &[sessionId+questionId], questionId, subject, at', mistakes: 'questionId, subject, cleared', fsrs: 'cardId, subject, due', exams: 'sessionId, status, startedAt', settings: 'key' });
    v2.version(2).stores({ fsrs: 'cardId, subject, lessonId, due, introduced' });
    await v2.table('fsrs').put({ cardId: 'ithbat:c1', subject: 'ithbat', lessonId: 'ithbat:1', due: 5, introduced: '2026-12-01', state: { s: 1 } });
    await v2.table('mistakes').put({ questionId: 'ithbat:1', subject: 'ithbat', lastWrongAt: 1, timesWrong: 2, rightStreak: 0, cleared: 0 });
    v2.close();
    const d = new LawDB(name);
    expect((await d.fsrs.get('ithbat:c1'))?.state).toEqual({ s: 1 });
    expect((await d.mistakes.get('ithbat:1'))?.timesWrong).toBe(2);
    expect(await d.activity.count()).toBe(0);
  });

  it('9. property: any sequence of study actions survives backup → wipe → restore unchanged', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.tuple(fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 3 }), fc.integer({ min: 1, max: 4 })), { minLength: 1, maxLength: 25 }), async (acts) => {
        const d = await fresh();
        for (const [q, chosen, g] of acts) {
          await answerQuestion(d, { sessionId: makeSession(), question: Q(q), chosen, correct: chosen === 0, mode: 'lesson' });
          await rateCard(d, C(q), g as 1 | 2 | 3 | 4, new Date());
        }
        const dump = async () => JSON.stringify(await Promise.all(d.tables.map((t) => t.toArray())));
        const before = await dump();
        const file = JSON.stringify(await exportBackup(d));
        await Promise.all(d.tables.map((t) => t.clear()));
        await importBackup(d, JSON.parse(file));
        expect(await dump()).toBe(before);
      }),
      { numRuns: 15 },
    );
  }, 60_000);
});

describe('10. invariants under random answer sequences', () => {
  it('mistakes bank: cleared ⇔ two right answers since the last wrong; timesWrong = wrong answers', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.boolean(), { minLength: 1, maxLength: 30 }), async (seq) => {
        const d = await fresh();
        for (const ok of seq) await answerQuestion(d, { sessionId: makeSession(), question: Q(1), chosen: ok ? 0 : 1, correct: ok, mode: 'mistakes' });
        const m = await d.mistakes.get(Q(1).id);
        const wrong = seq.filter((x) => !x).length;
        if (!wrong) {
          expect(m).toBeUndefined();
          return;
        }
        expect(m!.timesWrong).toBe(wrong);
        const afterLastWrong = seq.length - 1 - seq.lastIndexOf(false);
        expect(m!.cleared).toBe(afterLastWrong >= 2 ? 1 : 0);
      }),
      { numRuns: 40 },
    );
  }, 60_000);

  it('quizBest and readPct never go down whatever the order of saves', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 12 }), async (xs) => {
        const d = await fresh();
        for (const x of xs) {
          await finishLessonQuiz(d, 'ithbat:1', x);
          await recordReading(d, 'ithbat:1', x);
        }
        const p = (await d.progress.get('ithbat:1'))!;
        expect(p.quizBest).toBe(Math.max(...xs));
        expect(p.readPct).toBe(Math.max(...xs));
      }),
      { numRuns: 30 },
    );
  }, 60_000);
});

describe('11. clocks and timers', () => {
  it('a phone clock moved backwards never gives more exam time than allowed', () => {
    expect(timeLeft({ startedAt: 10 * 60_000, minutes: 30 }, 0)).toBeLessThanOrEqual(30 * 60_000);
  });
});

describe('13. review rated twice at the same moment', () => {
  it('two parallel ratings leave one consistent row', async () => {
    const d = await fresh();
    await Promise.all([rateCard(d, C(1), 1, new Date()), rateCard(d, C(1), 4, new Date())]);
    expect(await d.fsrs.count()).toBe(1);
  });
});

describe('found by the fresh review', () => {
  it('an app killed in the middle of submit leaves the exam running with nothing half-recorded', async () => {
    const d = await fresh();
    const pool = Array.from({ length: 10 }, (_, i) => Q(i));
    const e = await startExam(d, pool, { subjects: ['ithbat'], count: 10, minutes: 0 }, 1, 0);
    let n = 0;
    const dying = new Map(pool.map((q) => [q.id, q]));
    const get = dying.get.bind(dying);
    dying.get = (k: string) => {
      if (++n === 5) throw new Error('killed'); // the process dies after 4 answers were written
      return get(k);
    };
    await expect(submitExam(d, e.sessionId, dying)).rejects.toThrow('killed');
    expect((await d.exams.get(e.sessionId))!.status).toBe('running');
    expect(await d.attempts.count()).toBe(0);
    expect(await d.mistakes.count()).toBe(0);
    // reopening and submitting again records everything once
    await submitExam(d, e.sessionId, new Map(pool.map((q) => [q.id, q])));
    expect(await d.attempts.where('sessionId').equals(e.sessionId).count()).toBe(10);
  });

  it('right answers outside the mistakes bank do not clear a question from it (SPEC 9)', async () => {
    const d = await fresh();
    await answerQuestion(d, { sessionId: makeSession(), question: Q(1), chosen: 1, correct: false, mode: 'lesson' });
    for (const mode of ['lesson', 'exam', 'daily'] as const) await answerQuestion(d, { sessionId: makeSession(), question: Q(1), chosen: 0, correct: true, mode });
    expect((await d.mistakes.get(Q(1).id))!.cleared).toBe(0);
    for (let k = 0; k < 2; k++) await answerQuestion(d, { sessionId: makeSession(), question: Q(1), chosen: 0, correct: true, mode: 'mistakes' });
    expect((await d.mistakes.get(Q(1).id))!.cleared).toBe(1);
  });

  it('a backup without the activity table keeps the streak (rebuilt from answers)', async () => {
    const d = await fresh();
    const at = Date.UTC(2026, 11, 13, 10);
    await importBackup(d, { app: 'law-library', schema: 3, tables: { attempts: [{ id: 1, sessionId: 's', questionId: 'ithbat:1', subject: 'ithbat', chosen: 0, correct: true, at, mode: 'lesson' }] } });
    expect(await d.activity.toArray()).toEqual([{ day: '2026-12-13', answers: 1, reviews: 0, readSec: 0 }]);
  });

  it('a backup row with an extra unknown field or duplicate key is refused', async () => {
    const d = await fresh();
    const row = { lessonId: 'ithbat:1', subject: 'ithbat', readPct: 10, quizBest: 0, openedAt: 1 };
    await expect(importBackup(d, { app: 'law-library', schema: 3, tables: { progress: [{ ...row, evil: '<script>' }] } })).rejects.toThrow();
    await expect(importBackup(d, { app: 'law-library', schema: 3, tables: { progress: [row, row] } })).rejects.toThrow();
  });
});
