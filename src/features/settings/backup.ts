import type { LawDB } from '../../data/db';
import { baghdadDayKey } from '../../lib/day';

export const BACKUP_APP = 'law-library';

export interface Backup { app: string; schema: number; exportedAt: string; tables: Record<string, unknown[]> }

export async function exportBackup(d: LawDB): Promise<Backup> {
  const tables: Record<string, unknown[]> = {};
  await d.transaction('r', d.tables, async () => {
    for (const t of d.tables) tables[t.name] = await t.toArray();
  });
  return { app: BACKUP_APP, schema: d.verno, exportedAt: new Date().toISOString(), tables };
}

// ---- per-field validation: a file is accepted only if every row has the right shape ----
type Check = (v: unknown) => boolean;
const str: Check = (v) => typeof v === 'string' && v.length > 0 && v.length < 500;
const anyStr: Check = (v) => typeof v === 'string' && v.length < 500;
const int = (min: number, max: number): Check => (v) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const time: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e14;
const bool: Check = (v) => typeof v === 'boolean';
const opt = (c: Check): Check => (v) => v === undefined || c(v);
const oneOf = (...xs: unknown[]): Check => (v) => xs.includes(v);
const day: Check = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const idList: Check = (v) => Array.isArray(v) && v.length <= 1000 && v.every(str);
const answers: Check = (v) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v as object).length <= 1000 && Object.entries(v as object).every(([k, x]) => str(k) && int(-1, 20)(x));
const plain: Check = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (typeof v === 'object' && v !== null);

const SCHEMA: Record<string, { key: string; fields: Record<string, Check> }> = {
  progress: { key: 'lessonId', fields: { lessonId: str, subject: str, readPct: int(0, 100), pos: opt(int(0, 100)), completedAt: opt(time), quizBest: int(0, 100), openedAt: time } },
  attempts: { key: 'id', fields: { id: int(1, Number.MAX_SAFE_INTEGER), sessionId: str, questionId: str, subject: str, chosen: int(-1, 20), correct: bool, at: time, mode: oneOf('lesson', 'exam', 'daily', 'mistakes', 'essay') } },
  mistakes: { key: 'questionId', fields: { questionId: str, subject: str, lastWrongAt: time, timesWrong: int(1, 1e6), rightStreak: int(0, 1e6), cleared: oneOf(0, 1) } },
  fsrs: { key: 'cardId', fields: { cardId: str, subject: str, lessonId: str, due: time, introduced: anyStr, state: (v) => !!v && typeof v === 'object' && !Array.isArray(v) } },
  exams: {
    key: 'sessionId',
    fields: {
      sessionId: str, status: oneOf('running', 'done'), startedAt: time, finishedAt: opt(time), questionIds: idList, answers,
      config: (v) => !!v && typeof v === 'object' && idList((v as { subjects: unknown }).subjects) && int(1, 1000)((v as { count: unknown }).count) && int(0, 600)((v as { minutes: unknown }).minutes) && opt(idList)((v as { babs?: unknown }).babs),
    },
  },
  settings: { key: 'key', fields: { key: str, value: plain } },
  activity: { key: 'day', fields: { day, answers: int(0, 1e7), reviews: int(0, 1e7), readSec: int(0, 1e9) } },
};

function validRow(table: string, r: unknown): boolean {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  const s = SCHEMA[table]!;
  const keys = Object.keys(r);
  if (keys.some((k) => !(k in s.fields))) return false; // unknown fields (incl. __proto__) are refused
  return Object.entries(s.fields).every(([k, c]) => c((r as Record<string, unknown>)[k]));
}

/** Rebuilds per-day answer counts from attempts, for a file that has no activity table. */
function activityFromAttempts(rows: { at: number }[]) {
  const m = new Map<string, number>();
  for (const a of rows) m.set(baghdadDayKey(new Date(a.at)), (m.get(baghdadDayKey(new Date(a.at))) ?? 0) + 1);
  return [...m].map(([day, answers]) => ({ day, answers, reviews: 0, readSec: 0 }));
}

/** Reads and checks a backup without touching the database. Throws an Arabic message on a bad file. */
export function parseBackup(raw: unknown, dbVersion: number): Backup {
  const b = raw as Partial<Backup>;
  if (!b || typeof b !== 'object' || b.app !== BACKUP_APP || typeof b.schema !== 'number' || typeof b.tables !== 'object' || !b.tables || Array.isArray(b.tables))
    throw new Error('هذا الملف ليس نسخة احتياطية من المكتبة القانونية');
  if (b.schema > dbVersion) throw new Error('النسخة من إصدار أحدث للتطبيق. حدّث التطبيق أولاً');
  const tables: Record<string, unknown[]> = {};
  for (const name of Object.keys(b.tables)) {
    const rows = (b.tables as Record<string, unknown>)[name];
    if (!Object.prototype.hasOwnProperty.call(SCHEMA, name) || !Array.isArray(rows)) throw new Error(`جدول غير معروف: ${name}`);
    rows.forEach((r, i) => {
      if (!validRow(name, r)) throw new Error(`بيانات غير صالحة في ${name} (الصف ${i + 1})`);
    });
    const key = SCHEMA[name]!.key;
    if (new Set(rows.map((r) => (r as Record<string, unknown>)[key])).size !== rows.length) throw new Error(`صفوف مكررة في ${name}`);
    tables[name] = rows;
  }
  if (!tables.activity && tables.attempts) tables.activity = activityFromAttempts(tables.attempts as { at: number }[]);
  return { app: BACKUP_APP, schema: b.schema, exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : '', tables };
}

/** Rows per table, for the confirm screen. */
export const backupSummary = (b: Backup) => Object.fromEntries(Object.entries(b.tables).map(([k, v]) => [k, v.length]));

/** Replaces all data with the backup, in one transaction. Throws (and changes nothing) on a bad file. */
export async function importBackup(d: LawDB, raw: unknown): Promise<{ rows: number }> {
  const b = parseBackup(raw, d.verno);
  let n = 0;
  await d.transaction('rw', d.tables, async () => {
    for (const t of d.tables) {
      await t.clear();
      const rows = b.tables[t.name] ?? [];
      await t.bulkAdd(rows);
      n += rows.length;
    }
  });
  return { rows: n };
}
