import type { ResultKey as HeirKey, Solution } from './heirs';

export interface PersonAmount { key: HeirKey; index: number; amount: bigint }

/**
 * Splits an integer estate (IQD) among individual heirs by exact shares.
 * Largest-remainder rounding: Σ amounts === estate exactly; ties broken by heir order.
 */
export function distribute(sol: Solution, estate: bigint): { persons: PersonAmount[]; groups: Map<HeirKey, bigint>; unassigned: bigint; sahmValue: { n: bigint; d: bigint } } {
  if (estate < 0n) throw new RangeError('estate must be ≥ 0');
  const items: { key: HeirKey; index: number; num: bigint }[] = [];
  const A = sol.finalAsl;
  for (const h of sol.heirs) {
    if (h.count === 0 || h.sihaam === 0n) continue;
    const per = h.sihaam / BigInt(h.count);
    if (per * BigInt(h.count) !== h.sihaam) throw new Error('sihaam not divisible by heads — finalAsl wrong');
    for (let i = 0; i < h.count; i++) items.push({ key: h.key, index: i, num: per * estate }); // amount = num / A
  }
  const unassignedNum = sol.unassigned.mulInt(A).n * estate;
  const floors = items.map((it) => it.num / A);
  let used = floors.reduce((a, b) => a + b, 0n) + unassignedNum / A;
  let left = estate - used;
  const order = items.map((it, i) => ({ i, rem: it.num % A })).sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1));
  for (const o of order) {
    if (left <= 0n) break;
    if (o.rem === 0n) break;
    floors[o.i]! += 1n;
    left -= 1n;
  }
  const unassigned = unassignedNum / A + left; // any leftover dinar stays with unassigned
  used = 0n;
  const persons = items.map((it, i) => ({ key: it.key, index: it.index, amount: floors[i]! }));
  const groups = new Map<HeirKey, bigint>();
  for (const p of persons) groups.set(p.key, (groups.get(p.key) ?? 0n) + p.amount);
  return { persons, groups, unassigned, sahmValue: { n: estate, d: A } };
}
