import 'fake-indexeddb/auto';
import { LawDB } from '../../data/db';
import { buildQueue, rateCard, reviewCounts, NEW_PER_DAY } from './review';
import type { Card } from '../../data/content';

const card = (lesson: number, i: number): Card => ({ id: `ithbat:c${lesson}-${i}`, lesson, kind: 'trap', front: `f${i}`, back: `b${i}` });
const cards = [...Array.from({ length: 30 }, (_, i) => card(1, i)), ...Array.from({ length: 5 }, (_, i) => card(2, i))];
const NOW = new Date('2026-12-14T09:00:00Z');

let db: LawDB;
beforeEach(async () => {
  db = new LawDB(`r-${Math.random()}`);
  await db.open();
});
const readLesson = (n: number) => db.progress.put({ lessonId: `ithbat:${n}`, subject: 'ithbat', readPct: 100, completedAt: 1, quizBest: 0, openedAt: 1 });

describe('review queue', () => {
  it('is empty until a lesson is read', async () => {
    expect(await buildQueue(db, { ithbat: cards }, NOW)).toEqual([]);
  });

  it('offers at most 20 new cards a day, only from read lessons', async () => {
    await readLesson(1);
    const q = await buildQueue(db, { ithbat: cards }, NOW);
    expect(q).toHaveLength(NEW_PER_DAY);
    expect(q.every((x) => x.card.lesson === 1 && x.isNew)).toBe(true);
  });

  it('a rated card leaves today’s queue and its due date moves forward', async () => {
    await readLesson(2);
    const [first] = await buildQueue(db, { ithbat: cards }, NOW);
    await rateCard(db, first!.card, 3, NOW);
    const row = await db.fsrs.get(first!.card.id);
    expect(row!.due).toBeGreaterThan(NOW.getTime());
    expect(row!.introduced).toBe('2026-12-14');
    const q = await buildQueue(db, { ithbat: cards }, NOW);
    expect(q.map((x) => x.card.id)).not.toContain(first!.card.id);
  });

  it('new cards introduced today count against the daily limit', async () => {
    await readLesson(1);
    for (const x of (await buildQueue(db, { ithbat: cards }, NOW)).slice(0, 5)) await rateCard(db, x.card, 4, NOW);
    expect((await buildQueue(db, { ithbat: cards }, NOW)).filter((x) => x.isNew)).toHaveLength(NEW_PER_DAY - 5);
  });

  it('cards come back when they are due, «نسيت» sooner than «سهل»', async () => {
    await readLesson(2);
    const q = await buildQueue(db, { ithbat: cards }, NOW);
    await rateCard(db, q[0]!.card, 1, NOW);
    await rateCard(db, q[1]!.card, 4, NOW);
    const again = await db.fsrs.get(q[0]!.card.id);
    const easy = await db.fsrs.get(q[1]!.card.id);
    expect(again!.due).toBeLessThan(easy!.due);
    const later = new Date(again!.due + 1000);
    const back = await buildQueue(db, { ithbat: cards }, later);
    expect(back.find((x) => x.card.id === q[0]!.card.id)?.isNew).toBe(false);
  });

  it('counts due and new without loading cards', async () => {
    await readLesson(1);
    await readLesson(2);
    const c = await reviewCounts(db, { 'ithbat:1': 30, 'ithbat:2': 5 }, NOW);
    expect(c).toEqual({ due: 0, newAvailable: 35, newToday: NEW_PER_DAY });
  });

  it('a subject filter keeps other subjects out', async () => {
    await readLesson(1);
    expect(await buildQueue(db, { ithbat: cards }, NOW, 'uqud')).toEqual([]);
  });
});
