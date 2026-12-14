import { PASS } from './quiz';

/**
 * «المسار الموجّه»: a lesson opens when the previous lesson is passed: its quiz ≥ 80%, or — for a
 * lesson that has no questions (e.g. picture summaries) — it was read to the end.
 * The first lesson of every باب is always open. Off = everything open.
 */
export function lockedLessons(
  lessons: { id: string; n: number; bab: string; questions?: number }[],
  quizBest: Record<string, number>,
  guided: boolean,
  read: Set<string> = new Set(),
): Set<string> {
  const locked = new Set<string>();
  if (!guided) return locked;
  lessons.forEach((l, i) => {
    const prev = lessons[i - 1];
    if (!prev || prev.bab !== l.bab) return;
    const passed = prev.questions === 0 ? read.has(prev.id) : (quizBest[prev.id] ?? 0) >= PASS;
    if (!passed) locked.add(l.id);
  });
  return locked;
}
