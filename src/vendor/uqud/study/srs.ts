// FSRS-6 scheduling via ts-fsrs. Pure functions; storage lives in src/data/db.ts.
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';

export type Grade4 = 1 | 2 | 3 | 4; // نسيت، صعب، جيد، سهل
export const RATING_AR: Record<Grade4, string> = { 1: 'نسيت', 2: 'صعب', 3: 'جيد', 4: 'سهل' };

/** Card state stored as JSON (dates as ISO strings). */
export type StoredCard = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string };

export const toStored = (c: Card): StoredCard => ({ ...c, due: c.due.toISOString(), last_review: c.last_review?.toISOString() });
export const fromStored = (s: StoredCard): Card => ({ ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined });

export function scheduler(retention = 0.9) {
  if (!(retention >= 0.7 && retention <= 0.97)) throw new RangeError('retention out of range');
  return fsrs(generatorParameters({ request_retention: retention, enable_fuzz: true, enable_short_term: true }));
}

export function newCard(now: Date): StoredCard {
  return toStored(createEmptyCard(now));
}

export function review(state: StoredCard, grade: Grade4, now: Date, retention = 0.9): StoredCard {
  const f = scheduler(retention);
  const res = f.next(fromStored(state), now, grade as unknown as Grade);
  return toStored(res.card);
}

/** Human interval for each button, e.g. «بعد 10 دقائق». */
export function previews(state: StoredCard, now: Date, retention = 0.9): Record<Grade4, string> {
  const f = scheduler(retention);
  const rec = f.repeat(fromStored(state), now);
  const out = {} as Record<Grade4, string>;
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const) out[g as Grade4] = humanDelay(rec[g].card.due.getTime() - now.getTime());
  return out;
}

export function humanDelay(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return min <= 1 ? 'بعد دقيقة' : min === 2 ? 'بعد دقيقتين' : `بعد ${min} دقيقة`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? 'بعد ساعة' : h === 2 ? 'بعد ساعتين' : `بعد ${h} ساعات`;
  const d = Math.round(h / 24);
  if (d < 31) return d === 1 ? 'غداً' : d === 2 ? 'بعد يومين' : `بعد ${d} ${d <= 10 ? 'أيام' : 'يوماً'}`;
  const mo = Math.round(d / 30);
  if (mo < 12) return mo === 1 ? 'بعد شهر' : mo === 2 ? 'بعد شهرين' : `بعد ${mo} ${mo <= 10 ? 'أشهر' : 'شهراً'}`;
  const y = Math.round(mo / 12);
  return y === 1 ? 'بعد سنة' : `بعد ${y} سنوات`;
}
