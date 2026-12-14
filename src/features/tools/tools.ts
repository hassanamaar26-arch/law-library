import { dayIndex } from '../../lib/day';
import { HEIR_KEYS, validateCase, type Case, type HeirKey, type School } from '../../vendor/mawarith/engine/heirs';
import { generateCase } from '../../vendor/mawarith/practice/generator';

export interface Story { lesson: number; title: string; text: string }
export const storyOfDay = <T,>(stories: T[], d = new Date()): T => stories[((dayIndex(d) % stories.length) + stories.length) % stories.length]!;

export interface PenalCase { id?: string; lesson?: number; text?: string; crimes: string[]; crime: number; articles: string[]; article: number; why?: string }
export function gradeCase(c: Pick<PenalCase, 'crime' | 'article'>, crime: number, article: number) {
  const r = { crime: crime === c.crime, article: article === c.article };
  return { ...r, points: Number(r.crime) + Number(r.article) };
}
export const scoreLabel = (got: number, max: number) => (got / max >= 0.9 ? 'ممتاز' : got / max >= 0.6 ? 'جيد' : 'راجع الدروس');

export interface Drill { id: string; lesson: number; text: string; options: string[]; answer: string; why: string }
export const gradeDrill = (d: Pick<Drill, 'answer'>, picked: string) => picked === d.answer;

/** Counts from the form → a valid case (throws a RangeError with the reason otherwise). */
export function cleanCase(counts: Partial<Record<HeirKey, number>>, deceased: 'male' | 'female' = 'male'): Case {
  const c: Case = {};
  for (const [k, v] of Object.entries(counts) as [HeirKey, number][]) if (v > 0) c[k] = v;
  if (!Object.keys(c).length) throw new RangeError('اختر وارثاً واحداً على الأقل');
  validateCase(c, deceased);
  return c;
}

export const randomMasala = (seed: number, school: School) => generateCase(seed, { school, heirs: [...HEIR_KEYS] });
