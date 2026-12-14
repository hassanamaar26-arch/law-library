import type { LawDB } from '../../data/db';

export const BACKUP_APP = 'law-library';
const KEYS: Record<string, string> = { progress: 'lessonId', attempts: 'id', mistakes: 'questionId', fsrs: 'cardId', exams: 'sessionId', settings: 'key', activity: 'day' };

export interface Backup { app: string; schema: number; exportedAt: string; tables: Record<string, unknown[]> }

export async function exportBackup(d: LawDB): Promise<Backup> {
  const tables: Record<string, unknown[]> = {};
  await d.transaction('r', d.tables, async () => {
    for (const t of d.tables) tables[t.name] = await t.toArray();
  });
  return { app: BACKUP_APP, schema: d.verno, exportedAt: new Date().toISOString(), tables };
}

/** Replaces all data with the backup, in one transaction. Throws (and changes nothing) on a bad file. */
export async function importBackup(d: LawDB, raw: unknown): Promise<{ rows: number }> {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== BACKUP_APP || typeof b.schema !== 'number' || typeof b.tables !== 'object' || !b.tables) throw new Error('هذا الملف ليس نسخة احتياطية من المكتبة القانونية');
  if (b.schema > d.verno) throw new Error('النسخة من إصدار أحدث للتطبيق. حدّث التطبيق أولاً');
  for (const [name, rows] of Object.entries(b.tables)) {
    const key = KEYS[name];
    if (!key || !Array.isArray(rows)) throw new Error(`جدول غير معروف: ${name}`);
    for (const r of rows) if (!r || typeof r !== 'object' || !(key in (r as object))) throw new Error(`صف غير صالح في ${name}`);
  }
  let n = 0;
  await d.transaction('rw', d.tables, async () => {
    for (const t of d.tables) {
      await t.clear();
      const rows = b.tables![t.name] ?? [];
      await t.bulkAdd(rows);
      n += rows.length;
    }
  });
  return { rows: n };
}
