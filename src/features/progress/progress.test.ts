import 'fake-indexeddb/auto';
import { LawDB } from '../../data/db';
import { bump, streak, weekActivity, accuracy, weakLessons } from './progress';

let db: LawDB;
beforeEach(async () => {
  db = new LawDB(`p-${Math.random()}`);
  await db.open();
});
const at = (iso: string) => new Date(iso);

describe('activity', () => {
  it('adds up per Baghdad day', async () => {
    await bump(db, { answers: 1 }, at('2026-12-14T08:00:00Z'));
    await bump(db, { answers: 1, readSec: 30 }, at('2026-12-14T20:00:00Z'));
    await bump(db, { reviews: 1 }, at('2026-12-14T21:30:00Z')); // already the 15th in Baghdad
    expect(await db.activity.get('2026-12-14')).toMatchObject({ answers: 2, readSec: 30, reviews: 0 });
    expect(await db.activity.get('2026-12-15')).toMatchObject({ reviews: 1 });
  });

  it('streak counts consecutive active days ending today (or yesterday)', async () => {
    for (const d of ['2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14']) await db.activity.put({ day: d, answers: 1, reviews: 0, readSec: 0 });
    expect(await streak(db, at('2026-12-14T10:00:00Z'))).toBe(3);
    expect(await streak(db, at('2026-12-15T10:00:00Z'))).toBe(3); // today not studied yet
    expect(await streak(db, at('2026-12-16T10:00:00Z'))).toBe(0);
  });

  it('gives the last 7 days, oldest first, zeros for empty days', async () => {
    await db.activity.put({ day: '2026-12-14', answers: 3, reviews: 2, readSec: 600 });
    const w = await weekActivity(db, at('2026-12-14T10:00:00Z'));
    expect(w).toHaveLength(7);
    expect(w[6]).toMatchObject({ day: '2026-12-14', minutes: 10, actions: 5 });
    expect(w[0]).toMatchObject({ day: '2026-12-08', minutes: 0, actions: 0 });
  });
});

describe('accuracy and weak lessons', () => {
  it('accuracy is right answers over all answers (null when none)', async () => {
    expect(await accuracy(db)).toBeNull();
    await db.attempts.bulkAdd([
      { sessionId: 'a', questionId: 'x:1', subject: 'x', chosen: 0, correct: true, at: 1, mode: 'lesson' },
      { sessionId: 'a', questionId: 'x:2', subject: 'x', chosen: 1, correct: false, at: 1, mode: 'lesson' },
      { sessionId: 'a', questionId: 'x:3', subject: 'x', chosen: 0, correct: true, at: 1, mode: 'lesson' },
      { sessionId: 'a', questionId: 'x:4', subject: 'x', chosen: 0, correct: true, at: 1, mode: 'lesson' },
    ]);
    expect(await accuracy(db)).toBe(75);
  });
  it('weak lessons = tried but under 80%, weakest first', async () => {
    await db.progress.bulkPut([
      { lessonId: 'ithbat:9', subject: 'ithbat', readPct: 100, quizBest: 58, openedAt: 1 },
      { lessonId: 'murafaat:3', subject: 'murafaat', readPct: 100, quizBest: 70, openedAt: 1 },
      { lessonId: 'ithbat:2', subject: 'ithbat', readPct: 100, quizBest: 90, openedAt: 1 },
      { lessonId: 'ithbat:4', subject: 'ithbat', readPct: 50, quizBest: 0, openedAt: 1 },
    ]);
    expect((await weakLessons(db)).map((w) => w.lessonId)).toEqual(['ithbat:9', 'murafaat:3']);
  });
});
