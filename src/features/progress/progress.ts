import type { Activity, LawDB } from '../../data/db';
import { baghdadDayKey } from '../../lib/day';
import { PASS } from '../quiz/quiz';

type Delta = Partial<Pick<Activity, 'answers' | 'reviews' | 'readSec'>>;

/** Adds study activity to today's (Baghdad) row. Safe inside other transactions that include `activity`. */
export async function bump(d: LawDB, delta: Delta, now = new Date()): Promise<void> {
  const day = baghdadDayKey(now);
  await d.transaction('rw', d.activity, async () => {
    const a = (await d.activity.get(day)) ?? { day, answers: 0, reviews: 0, readSec: 0 };
    await d.activity.put({ day, answers: a.answers + (delta.answers ?? 0), reviews: a.reviews + (delta.reviews ?? 0), readSec: a.readSec + (delta.readSec ?? 0) });
  });
}

const dayBefore = (key: string) => {
  const t = new Date(`${key}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
};

export async function streak(d: LawDB, now = new Date()): Promise<number> {
  const days = new Set((await d.activity.toArray()).filter((a) => a.answers + a.reviews + a.readSec > 0).map((a) => a.day));
  let k = baghdadDayKey(now);
  if (!days.has(k)) k = dayBefore(k); // today can still be studied
  let n = 0;
  while (days.has(k)) {
    n++;
    k = dayBefore(k);
  }
  return n;
}

export async function weekActivity(d: LawDB, now = new Date()) {
  const keys: string[] = [];
  let k = baghdadDayKey(now);
  for (let i = 0; i < 7; i++) {
    keys.unshift(k);
    k = dayBefore(k);
  }
  const rows = new Map((await d.activity.where('day').anyOf(keys).toArray()).map((a) => [a.day, a]));
  return keys.map((day) => {
    const a = rows.get(day);
    return { day, minutes: Math.round((a?.readSec ?? 0) / 60), actions: (a?.answers ?? 0) + (a?.reviews ?? 0) };
  });
}

export async function accuracy(d: LawDB): Promise<number | null> {
  let all = 0;
  let right = 0;
  await d.attempts.each((a) => {
    all++;
    if (a.correct) right++;
  });
  return all ? Math.round((100 * right) / all) : null;
}

export async function weakLessons(d: LawDB) {
  const rows = await d.progress.filter((p) => p.quizBest > 0 && p.quizBest < PASS).toArray();
  return rows.sort((a, b) => a.quizBest - b.quizBest);
}
