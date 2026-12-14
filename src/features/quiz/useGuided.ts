import { db } from '../../data/db';
import { loadIndex } from '../../data/content';
import { useAsync, useLive } from '../../ui/useLive';
import { lockedLessons } from './guided';

/** The guided-mode lock state of one subject, shared by every screen that opens a lesson. */
export function useGuided(subject: string) {
  const { data: idx } = useAsync(() => loadIndex(subject), [subject]);
  const live = useLive(async () => {
    const guided = (await db.settings.get(`guided:${subject}`))?.value === true;
    const rows = await db.progress.where('subject').equals(subject).toArray();
    return { guided, best: Object.fromEntries(rows.map((p) => [p.lessonId, p.quizBest])), read: new Set(rows.filter((p) => p.completedAt !== undefined).map((p) => p.lessonId)) };
  }, [subject]);
  const ready = !!idx && !!live;
  const locked = ready ? lockedLessons(idx, live.best, live.guided, live.read) : new Set<string>();
  /** The lesson to pass first, for a locked one. */
  const before = (lessonId: string) => (idx ? idx[idx.findIndex((l) => l.id === lessonId) - 1] : undefined);
  return { ready, guided: live?.guided ?? false, locked, before, best: live?.best ?? {} };
}
