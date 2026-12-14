import 'fake-indexeddb/auto';
import { LawDB, markLessonOpened, subjectProgress, lastOpened, recordReading } from './db';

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

describe('db upgrade', () => {
  it('opens a v1 database made by the previous release and keeps its progress', async () => {
    const name = `upgrade-${Math.random()}`;
    const { default: Dexie } = await import('dexie');
    const v1 = new Dexie(name);
    v1.version(1).stores({ progress: 'lessonId, subject, completedAt, openedAt', attempts: '++id, &[sessionId+questionId], questionId, subject, at', mistakes: 'questionId, subject, cleared', fsrs: 'cardId, subject, due', exams: 'sessionId, status, startedAt', settings: 'key' });
    await v1.table('progress').put({ lessonId: 'ithbat:1', subject: 'ithbat', readPct: 100, completedAt: 1, quizBest: 90, openedAt: 1 });
    v1.close();
    const v2 = new LawDB(name);
    expect((await v2.progress.get('ithbat:1'))?.quizBest).toBe(90);
    expect(v2.verno).toBe(3);
    await v2.fsrs.where('lessonId').equals('ithbat:1').count();
  });
});

describe('reading position (resume where the student stopped)', () => {
  it('keeps the furthest point for progress but the last point for resuming', async () => {
    const d = new LawDB(`pos-${Math.random()}`);
    await recordReading(d, 'ithbat:1', 60, 60);
    await recordReading(d, 'ithbat:1', 20, 20); // scrolled back up, then left
    const p = (await d.progress.get('ithbat:1'))!;
    expect(p.readPct).toBe(60);
    expect(p.pos).toBe(20);
  });
  it('opening without a position keeps the saved one', async () => {
    const d = new LawDB(`pos-${Math.random()}`);
    await recordReading(d, 'ithbat:1', 50, 35);
    await recordReading(d, 'ithbat:1', 0);
    expect((await d.progress.get('ithbat:1'))!.pos).toBe(35);
  });
});
