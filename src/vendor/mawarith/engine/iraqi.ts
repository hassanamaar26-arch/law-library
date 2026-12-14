// Iraqi Personal Status Law 188/1959 (as explained in the booklet):
// Sunni core + art. 91/2 (daughter takes the remainder like a son) + art. 89/4 (full sister blocks like a full brother)
// + art. 74 الوصية الواجبة for children of a predeceased son/daughter (capped at 1/3).

import { Fraction, F, lcm } from './fraction';
import type { Case, HeirResult, Solution } from './heirs';
import { solveSunniLike, type SunniOptions } from './sunni';

export interface Predeceased {
  /** The child who died before the deceased. */
  parent: 'son' | 'daughter';
  sons: number;
  daughters: number;
}

export interface IraqiOptions extends SunniOptions {
  /** م 74 — one predeceased child (booklet scope). */
  wajiba?: Predeceased;
}

export function solveIraqi(c: Case, opts: IraqiOptions = {}): Solution {
  const core = solveSunniLike(c, opts, 'iraqi');
  const w = opts.wajiba;
  if (!w || w.sons + w.daughters === 0) return core;
  if (!Number.isInteger(w.sons) || !Number.isInteger(w.daughters) || w.sons < 0 || w.daughters < 0 || w.sons + w.daughters > 100)
    throw new RangeError('Invalid case: wajiba children counts');

  // 1) نفرض المتوفى حياً ونحسب نصيبه
  const alive = { ...c, [w.parent]: (c[w.parent] ?? 0) + 1 };
  const withParent = solveSunniLike(alive, opts, 'iraqi');
  const g = withParent.heirs.find((h) => h.key === w.parent)!;
  const parentShare = g.share.divInt(g.count);
  // 2) الوصية = الأقل من نصيبه والثلث
  const capped = parentShare.gt(F(1, 3));
  const W = capped ? F(1, 3) : parentShare;
  // 3) الباقي يقسم على الورثة الأحياء
  const rest = Fraction.ONE.sub(W);
  const heirs: HeirResult[] = core.heirs.map((h) => ({ ...h, share: h.share.mul(rest) }));
  const units = 2 * w.sons + w.daughters;
  if (w.sons) heirs.push({ key: 'wajibaSon', count: w.sons, status: 'fard', basis: 'وصية واجبة (م 74): للذكر مثل حظ الأنثيين', share: W.mulInt(2 * w.sons).divInt(units), sihaam: 0n });
  if (w.daughters) heirs.push({ key: 'wajibaDaughter', count: w.daughters, status: 'fard', basis: 'وصية واجبة (م 74): للذكر مثل حظ الأنثيين', share: W.mulInt(w.daughters).divInt(units), sihaam: 0n });

  const unassigned = core.unassigned.mul(rest);
  // Booklet method: أصل = مقام الوصية × أصل الورثة الأحياء، ثم التصحيح على رؤوس الأحفاد
  let finalAsl = W.d * core.finalAsl;
  for (const h of heirs) if (h.count) finalAsl = lcm(finalAsl, h.share.divInt(h.count).d);
  if (!unassigned.isZero()) finalAsl = lcm(finalAsl, unassigned.d);
  for (const h of heirs) h.sihaam = h.share.mulInt(finalAsl).n;

  const notes = [
    ...core.notes,
    `الوصية الواجبة: نصيب ${w.parent === 'son' ? 'الابن' : 'البنت'} المتوفى لو كان حياً = ${parentShare}${capped ? ' وهو أكثر من الثلث فتُعطى الثلث' : ' وهو لا يزيد على الثلث فيُعطى كاملاً'}`,
    'تُخرج الوصية الواجبة أولاً ثم يُقسم الباقي على الورثة',
  ];
  return { ...core, heirs, unassigned, baseAsl: finalAsl, aslAfter: finalAsl, finalAsl, notes, school: 'iraqi' };
}
