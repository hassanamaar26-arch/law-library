import 'fake-indexeddb/auto';
import { LawDB } from './db';
import { completedBySubject, dueCount, lessonStates } from './stats';

const db = new LawDB('stats-test');
beforeAll(async () => {
  await db.progress.bulkPut([
    { lessonId: 'ithbat:1', subject: 'ithbat', readPct: 100, completedAt: 1, quizBest: 90, openedAt: 1 },
    { lessonId: 'ithbat:2', subject: 'ithbat', readPct: 35, quizBest: 0, openedAt: 2 },
    { lessonId: 'uqud:4', subject: 'uqud', readPct: 100, completedAt: 5, quizBest: 80, openedAt: 5 },
  ]);
  await db.fsrs.bulkPut([
    { cardId: 'a', subject: 'ithbat', lessonId: 'ithbat:1', due: 100, introduced: '2026-12-01', state: {} },
    { cardId: 'b', subject: 'ithbat', lessonId: 'ithbat:1', due: 999, introduced: '2026-12-01', state: {} },
  ]);
});

it('counts completed lessons per subject', async () => {
  expect(await completedBySubject(db)).toEqual({ ithbat: 1, uqud: 1 });
});
it('counts cards due now', async () => {
  expect(await dueCount(db, 500)).toBe(1);
});
it('gives each opened lesson its state', async () => {
  expect(await lessonStates(db, 'ithbat')).toEqual({ 'ithbat:1': 'done', 'ithbat:2': 35 });
});
