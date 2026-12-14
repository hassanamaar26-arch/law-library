import { Fraction, lcm, gcd } from './fraction';
import { type Case, type HeirKey, type HeirResult, type Kind, type School, type Solution, type Status, HEIR_KEYS } from './heirs';

export interface Role {
  basis: string;
  fard?: Fraction;
  /** Denominator of the whole class's fard, for أصل المسألة (e.g. 6 for shared السدس). */
  baseDen?: bigint;
  /** The class fard shared with other groups, for display. */
  classFard?: Fraction;
  /** false = not counted in أصل المسألة (e.g. ثلث الباقي في العمرية). */
  inBase?: boolean;
  asaba?: { rank: number; weight: number };
  /** Share already decided (grandfather with siblings path). */
  fixedShare?: Fraction;
  blockedBy?: HeirKey[];
  excluded?: boolean;
  spouse?: boolean;
  mushtaraka?: boolean;
  /** Excluded from الرد (Ja'fari: mother blocked to 1/6 by brothers). */
  noRadd?: boolean;
}

const active = (r: Role) => !r.blockedBy && !r.excluded;

export function finalize(school: School, c: Case, roles: Map<HeirKey, Role>, notes: string[], opts: { raddToHusbandAlone?: boolean } = {}): Solution {
  const n = (k: HeirKey) => c[k] ?? 0;
  const keys = HEIR_KEYS.filter((k) => roles.has(k));
  const share = new Map<HeirKey, Fraction>();
  let kind: Kind = 'adila';
  let unassigned = Fraction.ZERO;

  // أصل المسألة قبل العول والرد
  const fardKeys = keys.filter((k) => active(roles.get(k)!) && roles.get(k)!.fard);
  let baseAsl = 1n;
  const seenClass = new Set<string>();
  for (const k of fardKeys) {
    const r = roles.get(k)!;
    if (r.inBase === false) continue;
    const den = r.baseDen ?? r.fard!.d;
    const tag = r.baseDen ? `${r.basis}|${r.baseDen}` : k;
    if (seenClass.has(tag)) continue;
    seenClass.add(tag);
    baseAsl = lcm(baseAsl, den);
  }

  const fixedPath = keys.some((k) => roles.get(k)!.fixedShare !== undefined);
  let aslAfter: bigint;

  if (fixedPath) {
    for (const k of keys) {
      const r = roles.get(k)!;
      if (!active(r)) continue;
      share.set(k, r.fixedShare ?? r.fard ?? Fraction.ZERO);
    }
    const total = Fraction.sum([...share.values()]);
    if (total.gt(Fraction.ONE)) {
      kind = 'awl';
      for (const [k, v] of share) share.set(k, v.div(total));
    }
    if (fardKeys.length === 0) baseAsl = unitsAsl(keys, roles, n);
    aslAfter = kind === 'awl' ? total.mulInt(baseAsl).n : baseAsl;
  } else {
    const fardTotal = Fraction.sum(fardKeys.map((k) => roles.get(k)!.fard!));
    const asabaKeys = keys.filter((k) => active(roles.get(k)!) && roles.get(k)!.asaba);
    const topRank = Math.min(...asabaKeys.map((k) => roles.get(k)!.asaba!.rank));
    const top = asabaKeys.filter((k) => roles.get(k)!.asaba!.rank === topRank);
    for (const k of asabaKeys) {
      if (top.includes(k)) continue;
      const r = roles.get(k)!;
      if (r.fard) r.asaba = undefined; // keeps its fard only
      else roles.set(k, { basis: 'محجوب بعاصب أقرب', blockedBy: top.filter((t) => t !== k) });
    }
    for (const k of fardKeys) share.set(k, roles.get(k)!.fard!);

    if (fardKeys.length === 0) baseAsl = unitsAsl(top, roles, n);

    if (fardTotal.gt(Fraction.ONE)) {
      kind = 'awl';
      for (const k of fardKeys) share.set(k, roles.get(k)!.fard!.div(fardTotal));
      for (const k of top) if (!share.has(k)) share.set(k, Fraction.ZERO);
      aslAfter = fardTotal.mulInt(baseAsl).n;
    } else {
      const residue = Fraction.ONE.sub(fardTotal);
      aslAfter = baseAsl;
      if (top.length) {
        const w = top.reduce((s, k) => s + roles.get(k)!.asaba!.weight * n(k), 0);
        for (const k of top) {
          const part = residue.mulInt(roles.get(k)!.asaba!.weight * n(k)).divInt(w);
          share.set(k, (share.get(k) ?? Fraction.ZERO).add(part));
        }
      } else if (!residue.isZero()) {
        let raddKeys = fardKeys.filter((k) => !roles.get(k)!.spouse && !roles.get(k)!.noRadd);
        if (!raddKeys.length && opts.raddToHusbandAlone && fardKeys.length === 1 && fardKeys[0] === 'husband') {
          raddKeys = ['husband'];
          notes.push('يُردّ على الزوج إذا انفرد (الفقه الجعفري)');
        }
        if (raddKeys.length) {
          kind = 'radd';
          const spouseKeys = fardKeys.filter((k) => !raddKeys.includes(k));
          const raddSum = Fraction.sum(raddKeys.map((k) => roles.get(k)!.fard!));
          const spouseTotal = Fraction.sum(spouseKeys.map((k) => roles.get(k)!.fard!));
          for (const k of raddKeys) share.set(k, Fraction.ONE.sub(spouseTotal).mul(roles.get(k)!.fard!).div(raddSum));
          // stage أصل after الرد
          const sih = raddKeys.map((k) => roles.get(k)!.fard!.mulInt(baseAsl).n);
          const g = sih.reduce((a, b) => gcd(a, b));
          const T = sih.reduce((a, b) => a + b) / g;
          if (spouseKeys.length) {
            const S = spouseTotal.d;
            const Rm = S - spouseTotal.n * (S / spouseTotal.d);
            aslAfter = (S * T) / gcd(Rm, T);
          } else aslAfter = sih.reduce((a, b) => a + b);
        } else {
          unassigned = residue;
          notes.push('الباقي لا يُردّ على الزوجين في هذا المذهب — يذهب لذوي الأرحام أو بيت المال');
        }
      }
    }
  }

  // أصل النهائي بعد التصحيح
  let finalAsl = aslAfter;
  for (const [k, v] of share) if (n(k) > 0) finalAsl = lcm(finalAsl, v.divInt(n(k)).d);
  if (!unassigned.isZero()) finalAsl = lcm(finalAsl, unassigned.d);

  const heirs: HeirResult[] = keys.map((k) => {
    const r = roles.get(k)!;
    const s = share.get(k) ?? Fraction.ZERO;
    const status: Status = r.excluded ? 'excluded' : r.blockedBy ? 'blocked'
      : r.fixedShare !== undefined ? (r.fard ? 'fard' : 'asaba')
      : r.fard && r.asaba ? 'fard+asaba' : r.fard ? 'fard' : 'asaba';
    return {
      key: k, count: n(k), status, fard: r.fard, classFard: r.classFard, basis: r.basis, blockedBy: r.blockedBy,
      share: s, sihaam: s.mulInt(finalAsl).n,
    };
  });
  return { school, heirs, baseAsl, kind, aslAfter, finalAsl, unassigned, notes };
}

function unitsAsl(keys: HeirKey[], roles: Map<HeirKey, Role>, n: (k: HeirKey) => number): bigint {
  const u = keys.reduce((s, k) => s + (roles.get(k)?.asaba?.weight ?? (roles.get(k)?.fixedShare ? 1 : 0)) * n(k), 0);
  return BigInt(Math.max(1, u));
}
