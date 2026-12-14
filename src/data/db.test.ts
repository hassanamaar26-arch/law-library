import 'fake-indexeddb/auto';
import { LawDB, markLessonOpened, subjectProgress, lastOpened } from './db';

let db: LawDB;
beforeEach(async () => {
  db = new LawDB(`t-${Math.random()}`);
  await db.open();
});

describe('db', () => {
  it('starts empty: no progress, no last lesson', async () => {
    expect(await subjectProgress(db, 'ithbat', 29)).toEqual({ done: 0, total: 29, pct: 0 });
    expect(await lastOpened(db)).toBeNull();
  });

  it('opening a lesson records it as last opened and never lowers readPct', async () => {
    await markLessonOpened(db, 'ithbat:5', 60);
    await markLessonOpened(db, 'ithbat:5', 20);
    const p = await db.progress.get('ithbat:5');
    expect(p?.readPct).toBe(60);
    expect(await lastOpened(db)).toEqual({ lessonId: 'ithbat:5', readPct: 60 });
  });

  it('counts completed lessons per subject only', async () => {
    await db.progress.bulkPut([
      { lessonId: 'ithbat:1', subject: 'ithbat', readPct: 100, completedAt: 1, quizBest: 90, openedAt: 1 },
      { lessonId: 'ithbat:2', subject: 'ithbat', readPct: 40, quizBest: 0, openedAt: 2 },
      { lessonId: 'murafaat:1', subject: 'murafaat', readPct: 100, completedAt: 3, quizBest: 0, openedAt: 3 },
    ]);
    expect(await subjectProgress(db, 'ithbat', 29)).toEqual({ done: 1, total: 29, pct: 3 });
  });

  it('rejects readPct outside 0–100', async () => {
    await expect(markLessonOpened(db, 'ithbat:1', 140)).rejects.toThrow();
    await expect(markLessonOpened(db, 'ithbat:1', -1)).rejects.toThrow();
  });
});
