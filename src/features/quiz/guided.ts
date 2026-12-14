import { PASS } from './quiz';

/**
 * «المسار الموجّه»: a lesson opens when the previous lesson's quiz is ≥ 80%.
 * The first lesson of every باب is always open. Off = everything open.
 */
export function lockedLessons(lessons: { id: string; n: number; bab: string }[], quizBest: Record<string, number>, guided: boolean): Set<string> {
  const locked = new Set<string>();
  if (!guided) return locked;
  lessons.forEach((l, i) => {
    const prev = lessons[i - 1];
    if (!prev || prev.bab !== l.bab) return;
    if ((quizBest[prev.id] ?? 0) < PASS) locked.add(l.id);
  });
  return locked;
}
