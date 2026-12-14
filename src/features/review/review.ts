import type { Card } from '../../data/content';
import type { LawDB } from '../../data/db';
import { baghdadDayKey } from '../../lib/day';
import { bump } from '../progress/progress';
import { newCard, review, type Grade4, type StoredCard } from '../../vendor/uqud/study/srs';

export const NEW_PER_DAY = 20;
const lessonOf = (c: Card) => `${c.id.split(':')[0]}:${c.lesson}`;

export interface QueueItem { card: Card; isNew: boolean; state: StoredCard }

async function readLessons(d: LawDB, subject?: string): Promise<Set<string>> {
  const rows = await d.progress.filter((p) => p.completedAt !== undefined && (!subject || p.subject === subject)).toArray();
  return new Set(rows.map((p) => p.lessonId));
}

/** Today's review: due cards first (oldest due first), then new cards from read lessons, up to the daily limit. */
export async function buildQueue(d: LawDB, cardsBySubject: Record<string, Card[]>, now = new Date(), subject?: string): Promise<QueueItem[]> {
  const today = baghdadDayKey(now);
  const rows = await d.fsrs.toArray();
  const known = new Map(rows.map((r) => [r.cardId, r]));
  const byId = new Map(Object.values(cardsBySubject).flat().map((c) => [c.id, c]));
  const due: QueueItem[] = rows
    .filter((r) => r.due <= now.getTime() && (!subject || r.subject === subject) && byId.has(r.cardId))
    .sort((a, b) => a.due - b.due)
    .map((r) => ({ card: byId.get(r.cardId)!, isNew: false, state: r.state as StoredCard }));
  const introducedToday = rows.filter((r) => r.introduced === today).length;
  const room = Math.max(0, NEW_PER_DAY - introducedToday);
  const read = await readLessons(d, subject);
  const fresh: QueueItem[] = [];
  for (const [s, list] of Object.entries(cardsBySubject)) {
    if (subject && s !== subject) continue;
    for (const c of list) {
      if (fresh.length >= room) break;
      if (!known.has(c.id) && read.has(lessonOf(c))) fresh.push({ card: c, isNew: true, state: newCard(now) });
    }
  }
  return [...due, ...fresh];
}

/** Saves a rating (1 نسيت · 2 صعب · 3 جيد · 4 سهل) in one write; returns the card's new state. */
export async function rateCard(d: LawDB, c: Card, grade: Grade4, now = new Date()): Promise<StoredCard> {
  return d.transaction('rw', d.fsrs, d.activity, async () => {
    const old = await d.fsrs.get(c.id);
    await bump(d, { reviews: 1 }, now);
    const next = review((old?.state as StoredCard | undefined) ?? newCard(now), grade, now);
    await d.fsrs.put({ cardId: c.id, subject: c.id.split(':')[0]!, lessonId: lessonOf(c), due: new Date(next.due).getTime(), introduced: old?.introduced ?? baghdadDayKey(now), state: next });
    return next;
  });
}

/** Counts for the home tile, from per-lesson card counts (no card text loaded). */
export async function reviewCounts(d: LawDB, cardsPerLesson: Record<string, number>, now = new Date()) {
  const today = baghdadDayKey(now);
  // rows of lessons that no longer exist in the content are not counted (the review screen skips them too)
  const rows = (await d.fsrs.toArray()).filter((r) => (cardsPerLesson[r.lessonId] ?? 0) > 0);
  const due = rows.filter((r) => r.due <= now.getTime()).length;
  const seenPerLesson = new Map<string, number>();
  for (const r of rows) seenPerLesson.set(r.lessonId, (seenPerLesson.get(r.lessonId) ?? 0) + 1);
  let newAvailable = 0;
  for (const l of await readLessons(d)) newAvailable += Math.max(0, (cardsPerLesson[l] ?? 0) - (seenPerLesson.get(l) ?? 0));
  const room = Math.max(0, NEW_PER_DAY - rows.filter((r) => r.introduced === today).length);
  return { due, newAvailable, newToday: Math.min(room, newAvailable) };
}
