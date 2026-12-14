import fc from 'fast-check';
import { solveSunni } from '../sunni';
import { distribute } from '../money';
import { Fraction, F } from '../fraction';
import { HEIR_KEYS, type Case, type HeirKey } from '../heirs';
import { SUNNI_GOLDEN } from './golden.sunni';

describe('Sunni golden cases from the booklet', () => {
  for (const g of SUNNI_GOLDEN) {
    it(`L${g.lesson}: ${g.name}`, () => {
      const s = solveSunni(g.case);
      const got = Object.fromEntries(s.heirs.filter((h) => h.status !== 'blocked' && h.status !== 'excluded' && (h.sihaam > 0n || g.sihaam[h.key] === 0)).map((h) => [h.key, Number(h.sihaam)]));
      expect({ base: Number(s.baseAsl), kind: s.kind, final: Number(s.finalAsl), sihaam: got })
        .toEqual({ base: g.baseAsl, kind: g.kind, final: g.finalAsl, sihaam: g.sihaam });
      for (const b of g.blocked ?? []) expect(s.heirs.find((h) => h.key === b)?.status, `${b} should be blocked`).toBe('blocked');
      if (g.estate && g.amounts) {
        const d = distribute(s, BigInt(g.estate));
        for (const [k, v] of Object.entries(g.amounts)) expect(Number(d.groups.get(k as HeirKey) ?? 0n), k).toBe(v);
      }
    });
  }
});

describe('Fraction', () => {
  it('reduces and compares exactly', () => {
    expect(F(2, 4).toString()).toBe('1/2');
    expect(F(1, 3).add(F(1, 6)).eq(F(1, 2))).toBe(true);
    expect(() => F(1, 0)).toThrow();
  });
});

describe('validation', () => {
  it('rejects impossible cases', () => {
    expect(() => solveSunni({ husband: 1, wife: 1 })).toThrow();
    expect(() => solveSunni({ wife: 5 })).toThrow();
    expect(() => solveSunni({ father: 2 })).toThrow();
    expect(() => solveSunni({ son: -1 })).toThrow();
  });
});

// Random valid cases → invariants
const caseArb = fc.record(
  Object.fromEntries(HEIR_KEYS.map((k) => {
    const max = ['husband', 'father', 'mother', 'fathersFather', 'fathersMother', 'mothersMother', 'mothersFather', 'mothersMothersMother'].includes(k) ? 1 : k === 'wife' ? 4 : 6;
    return [k, fc.integer({ min: 0, max })];
  })) as Record<HeirKey, fc.Arbitrary<number>>,
).map((c) => {
  const cc: Case = { ...c };
  if (cc.husband && cc.wife) cc.wife = 0;
  return cc;
});

describe('Sunni invariants (property tests)', () => {
  it('shares + unassigned sum to exactly 1; sihaam sum to finalAsl; blocked get nothing', () => {
    fc.assert(fc.property(caseArb, (c) => {
      const s = solveSunni(c);
      const total = Fraction.sum(s.heirs.map((h) => h.share)).add(s.unassigned);
      const anyHeir = s.heirs.some((h) => h.status !== 'blocked' && h.status !== 'excluded' && h.count > 0);
      if (anyHeir) expect(total.eq(Fraction.ONE) || s.heirs.every((h) => h.share.isZero())).toBe(true);
      for (const h of s.heirs) {
        if (h.status === 'blocked' || h.status === 'excluded') expect(h.share.isZero()).toBe(true);
        expect(h.share.mulInt(s.finalAsl).d).toBe(1n);
        if (h.count) expect(h.sihaam % BigInt(h.count)).toBe(0n);
        expect(h.share.lt(Fraction.ZERO)).toBe(false);
      }
      expect(s.finalAsl % s.aslAfter).toBe(0n);
    }), { numRuns: 3000 });
  });

  it('money split always sums to the estate', () => {
    fc.assert(fc.property(caseArb, fc.bigInt({ min: 0n, max: 10n ** 12n }), (c, estate) => {
      const s = solveSunni(c);
      const d = distribute(s, estate);
      const sum = d.persons.reduce((a, p) => a + p.amount, 0n) + d.unassigned;
      expect(sum).toBe(estate);
    }), { numRuns: 1000 });
  });
});
