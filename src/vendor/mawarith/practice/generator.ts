// Random but valid practice cases, limited to the heirs the student has already studied.
import { solve } from '../engine/solve';
import type { Case, HeirKey, School, Solution } from '../engine/heirs';
import { rng } from '../study/quiz';
import { expected } from './grader';

/** Heirs unlocked by each lesson (a heir becomes available once its lesson is completed). */
export const HEIRS_BY_LESSON: Record<number, HeirKey[]> = {
  2: ['son', 'daughter', 'fullBrother', 'mother'],
  4: ['husband', 'wife', 'father', 'fullUncle'],
  5: ['daughtersSon'],
  7: ['sonsSon', 'sonsDaughter'],
  10: ['patBrother'],
  11: ['fathersFather', 'mothersFather'],
  12: ['mothersMother', 'fathersMother'],
  13: ['fullSister', 'fullNephew'],
  14: ['patSister'],
  15: ['matBrother', 'matSister'],
};

export function availableHeirs(completed: Set<number>, unlockAll = false): HeirKey[] {
  return Object.entries(HEIRS_BY_LESSON).filter(([n]) => unlockAll || completed.has(Number(n))).flatMap(([, ks]) => ks);
}

const SINGLE: ReadonlySet<HeirKey> = new Set(['husband', 'father', 'mother', 'fathersFather', 'fathersMother', 'mothersMother', 'mothersFather']);

export interface GenOptions {
  school: School;
  heirs: HeirKey[];
  /** Prefer cases that contain these heirs (weak concepts). */
  focus?: HeirKey[];
  minTypes?: number;
  maxTypes?: number;
}

export interface Generated { case: Case; solution: Solution; deceased: 'male' | 'female' }

export function generateCase(seed: number, o: GenOptions): Generated | undefined {
  const r = rng(seed);
  const pool: HeirKey[] = o.heirs.filter((k) => k !== 'husband' && k !== 'wife');
  const spouses = o.heirs.filter((k) => k === 'husband' || k === 'wife');
  if (pool.length < 1) return undefined;
  const minT = o.minTypes ?? 2;
  const maxT = Math.min(o.maxTypes ?? 4, pool.length + 1);
  for (let attempt = 0; attempt < 80; attempt++) {
    const c: Case = {};
    const types = minT + Math.floor(r() * (maxT - minT + 1));
    const order = [...pool].sort(() => r() - 0.5);
    if (o.focus?.length && r() < 0.7) {
      const f = o.focus.filter((k) => pool.includes(k));
      if (f.length) order.unshift(f[Math.floor(r() * f.length)]!);
    }
    let deceased: 'male' | 'female' = r() < 0.5 ? 'male' : 'female';
    if (spouses.length && r() < 0.65) {
      const sp: HeirKey = deceased === 'male' ? 'wife' : 'husband';
      if (spouses.includes(sp)) c[sp] = sp === 'wife' && r() < 0.15 ? 2 : 1;
    }
    for (const k of order) {
      if (Object.keys(c).length >= types) break;
      if (c[k]) continue;
      c[k] = SINGLE.has(k) ? 1 : r() < 0.6 ? 1 : 2 + Math.floor(r() * 3);
    }
    if (c.husband) deceased = 'female';
    if (c.wife) deceased = 'male';
    let sol: Solution;
    try { sol = solve(c, o.school); } catch { continue; }
    const inheriting = sol.heirs.filter((h) => h.count > 0 && !h.share.isZero());
    if (inheriting.length < 2) continue; // too trivial
    if (sol.finalAsl > 600n) continue; // keep the arithmetic humane
    if (!sol.unassigned.isZero()) continue;
    if (!expected(sol)) continue; // a share the step-picker can't express
    return { case: c, solution: sol, deceased };
  }
  return undefined;
}

/** Arabic description: «توفي رجل عن زوجة، وأم، وأخوين شقيقين». */
export function describe(g: Generated, label: (k: HeirKey, n: number) => string): string {
  const parts = (Object.entries(g.case) as [HeirKey, number][]).filter(([, n]) => n > 0).map(([k, n]) => label(k, n));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join('، ')}، و${parts.at(-1)}` : parts[0];
  return `${g.deceased === 'male' ? 'توفي رجل' : 'توفيت امرأة'} عن ${list}.`;
}
