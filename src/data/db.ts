import Dexie, { type Table } from 'dexie';

export interface Progress { lessonId: string; subject: string; readPct: number; pos?: number; completedAt?: number; quizBest: number; openedAt: number }
export interface Attempt { id?: number; sessionId: string; questionId: string; subject: string; chosen: number; correct: boolean; at: number; mode: 'lesson' | 'exam' | 'daily' | 'mistakes' | 'essay' }
export interface Mistake { questionId: string; subject: string; lastWrongAt: number; timesWrong: number; rightStreak: number; cleared: 0 | 1 }
export interface FsrsRow { cardId: string; subject: string; lessonId: string; due: number; introduced: string; state: unknown }
export interface ExamRow { sessionId: string; status: 'running' | 'done'; startedAt: number; finishedAt?: number; questionIds: string[]; answers: Record<string, number>; config: { subjects: string[]; count: number; minutes: number; babs?: string[] } }
export interface Setting { key: string; value: unknown }
export interface Activity { day: string; answers: number; reviews: number; readSec: number }

export class LawDB extends Dexie {
  progress!: Table<Progress, string>;
  attempts!: Table<Attempt, number>;
  mistakes!: Table<Mistake, string>;
  fsrs!: Table<FsrsRow, string>;
  exams!: Table<ExamRow, string>;
  settings!: Table<Setting, string>;
  activity!: Table<Activity, string>;
  constructor(name = 'law-library') {
    super(name);
    this.version(1).stores({
      progress: 'lessonId, subject, completedAt, openedAt',
      attempts: '++id, &[sessionId+questionId], questionId, subject, at',
      mistakes: 'questionId, subject, cleared',
      fsrs: 'cardId, subject, due',
      exams: 'sessionId, status, startedAt',
      settings: 'key',
    });
    // v2 (M5): review rows know their lesson and the Baghdad day they were introduced
    this.version(2).stores({ fsrs: 'cardId, subject, lessonId, due, introduced' });
    // v3 (M8): study activity per Baghdad day
    this.version(3).stores({ activity: 'day' });
  }
}

export const db = new LawDB();

const subjectOf = (lessonId: string) => lessonId.split(':')[0]!;

/** Records that a lesson was opened (and how far it was read). readPct never goes down. */
export async function markLessonOpened(d: LawDB, lessonId: string, readPct = 0): Promise<void> {
  if (!(readPct >= 0 && readPct <= 100)) throw new RangeError(`readPct ${readPct}`);
  await d.transaction('rw', d.progress, async () => {
    const old = await d.progress.get(lessonId);
    await d.progress.put({
      lessonId,
      subject: subjectOf(lessonId),
      readPct: Math.max(old?.readPct ?? 0, Math.round(readPct)),
      completedAt: old?.completedAt,
      quizBest: old?.quizBest ?? 0,
      openedAt: Date.now(),
    });
  });
}

export async function lastOpened(d: LawDB): Promise<{ lessonId: string; readPct: number } | null> {
  const p = await d.progress.orderBy('openedAt').last();
  return p ? { lessonId: p.lessonId, readPct: p.readPct } : null;
}

export async function subjectProgress(d: LawDB, subject: string, total: number) {
  const done = await d.progress.where('subject').equals(subject).filter((p) => p.completedAt !== undefined).count();
  return { done, total, pct: total ? Math.round((100 * done) / total) : 0 };
}

/**
 * Saves reading progress; at COMPLETE_AT (95%) the lesson counts as read. readPct (furthest point) never
 * goes backwards; pos is where the student is now, used to resume. pos undefined = keep the saved one.
 */
export async function recordReading(d: LawDB, lessonId: string, readPct: number, pos?: number): Promise<void> {
  if (!(readPct >= 0 && readPct <= 100)) throw new RangeError(`readPct ${readPct}`);
  if (pos !== undefined && !(pos >= 0 && pos <= 100)) throw new RangeError(`pos ${pos}`);
  await d.transaction('rw', d.progress, async () => {
    const old = await d.progress.get(lessonId);
    const pct = Math.max(old?.readPct ?? 0, Math.round(readPct));
    await d.progress.put({
      lessonId,
      subject: subjectOf(lessonId),
      readPct: pct,
      ...(pos !== undefined ? { pos: Math.round(pos) } : old?.pos !== undefined ? { pos: old.pos } : {}),
      completedAt: old?.completedAt ?? (pct >= 95 ? Date.now() : undefined),
      quizBest: old?.quizBest ?? 0,
      openedAt: Date.now(),
    });
  });
}
