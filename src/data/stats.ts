import type { LawDB } from './db';

/** Completed lessons per subject. */
export async function completedBySubject(d: LawDB): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  await d.progress.filter((p) => p.completedAt !== undefined).each((p) => {
    out[p.subject] = (out[p.subject] ?? 0) + 1;
  });
  return out;
}

export const dueCount = (d: LawDB, now = Date.now()) => d.fsrs.where('due').belowOrEqual(now).count();

/** Status of each lesson of a subject: 'done' | number (read %) | undefined. */
export async function lessonStates(d: LawDB, subject: string): Promise<Record<string, 'done' | number>> {
  const out: Record<string, 'done' | number> = {};
  await d.progress.where('subject').equals(subject).each((p) => {
    out[p.lessonId] = p.completedAt !== undefined ? 'done' : p.readPct;
  });
  return out;
}
