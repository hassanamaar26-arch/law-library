import 'fake-indexeddb/auto';
import { LawDB } from '../../data/db';
import { exportBackup, importBackup, BACKUP_APP } from './backup';

async function fill(db: LawDB) {
  await db.progress.put({ lessonId: 'ithbat:1', subject: 'ithbat', readPct: 100, completedAt: 5, quizBest: 90, openedAt: 5 });
  await db.attempts.add({ sessionId: 's', questionId: 'ithbat:01-01', subject: 'ithbat', chosen: 2, correct: false, at: 5, mode: 'lesson' });
  await db.mistakes.put({ questionId: 'ithbat:01-01', subject: 'ithbat', lastWrongAt: 5, timesWrong: 1, rightStreak: 0, cleared: 0 });
  await db.fsrs.put({ cardId: 'ithbat:cx', subject: 'ithbat', lessonId: 'ithbat:1', due: 123456, introduced: '2026-12-14', state: { stability: 3.2, due: '2026-12-20T00:00:00.000Z' } });
  await db.exams.put({ sessionId: 'e', status: 'done', startedAt: 1, questionIds: ['ithbat:01-01'], answers: { 'ithbat:01-01': 2 }, config: { subjects: ['ithbat'], count: 20, minutes: 0 } });
  await db.settings.put({ key: 'fontSize', value: 2 });
  await db.activity.put({ day: '2026-12-14', answers: 1, reviews: 0, readSec: 60 });
}
const dump = async (db: LawDB) => Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)));

describe('backup', () => {
  it('export → wipe → import restores every table exactly', async () => {
    const a = new LawDB(`b-${Math.random()}`);
    await fill(a);
    const before = await dump(a);
    const file = JSON.stringify(await exportBackup(a));
    await Promise.all(a.tables.map((t) => t.clear()));
    await importBackup(a, JSON.parse(file));
    expect(await dump(a)).toEqual(before);
  });

  it('moves progress to a new device (another empty database)', async () => {
    const a = new LawDB(`b-${Math.random()}`);
    await fill(a);
    const b = new LawDB(`b-${Math.random()}`);
    await b.settings.put({ key: 'old', value: 1 });
    await importBackup(b, JSON.parse(JSON.stringify(await exportBackup(a))));
    expect(await dump(b)).toEqual(await dump(a)); // replaced, not merged
  });

  it('rejects files that are not a backup of this app, changing nothing', async () => {
    const a = new LawDB(`b-${Math.random()}`);
    await fill(a);
    const before = await dump(a);
    await expect(importBackup(a, { hello: 1 })).rejects.toThrow();
    await expect(importBackup(a, { app: BACKUP_APP, schema: 999, tables: {} })).rejects.toThrow();
    await expect(importBackup(a, { app: BACKUP_APP, schema: 3, tables: { progress: [{ nope: 1 }] } })).rejects.toThrow();
    expect(await dump(a)).toEqual(before);
  });
});
