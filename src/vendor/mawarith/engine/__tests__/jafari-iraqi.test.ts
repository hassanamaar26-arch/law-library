import fc from 'fast-check';
import { solveJafari } from '../jafari';
import { solveIraqi } from '../iraqi';
import { distribute } from '../money';
import { Fraction } from '../fraction';
import { HEIR_KEYS, type Case, type HeirKey, type ResultKey, type Solution } from '../heirs';
import type { Golden } from './golden.sunni';
import { JAFARI_GOLDEN, IRAQI_GOLDEN } from './golden.jafari-iraqi';

function check(g: Golden, s: Solution) {
  const got = Object.fromEntries(s.heirs.filter((h) => h.status !== 'blocked' && h.status !== 'excluded' && (h.sihaam > 0n || g.sihaam[h.key] === 0)).map((h) => [h.key, Number(h.sihaam)]));
  const actual: Record<string, unknown> = { final: Number(s.finalAsl), sihaam: got };
  const expected: Record<string, unknown> = { final: g.finalAsl, sihaam: g.sihaam };
  if (g.baseAsl !== undefined) { actual.base = Number(s.baseAsl); expected.base = g.baseAsl; }
  if (g.kind !== undefined) { actual.kind = s.kind; expected.kind = g.kind; }
  expect(actual).toEqual(expected);
  for (const b of g.blocked ?? []) expect(s.heirs.find((h) => h.key === b)?.status, `${b} should be blocked`).toBe('blocked');
  if (g.estate && g.amounts) {
    const d = distribute(s, BigInt(g.estate));
    for (const [k, v] of Object.entries(g.amounts)) expect(Number(d.groups.get(k as ResultKey) ?? 0n), k).toBe(v);
  }
}

describe("Ja'fari golden cases", () => {
  for (const g of JAFARI_GOLDEN) it(`L${g.lesson}: ${g.name}`, () => check(g, solveJafari(g.case)));
});
describe('Iraqi law golden cases', () => {
  for (const g of IRAQI_GOLDEN) it(`L${g.lesson}: ${g.name}`, () => check(g, solveIraqi(g.case, g.opts)));
});

const caseArb = fc.record(
  Object.fromEntries(HEIR_KEYS.map((k) => {
    const max = ['husband', 'father', 'mother', 'fathersFather', 'fathersMother', 'mothersMother', 'mothersFather', 'mothersMothersMother'].includes(k) ? 1 : k === 'wife' ? 4 : 5;
    return [k, fc.integer({ min: 0, max })];
  })) as Record<HeirKey, fc.Arbitrary<number>>,
).map((c) => { const cc: Case = { ...c }; if (cc.husband && cc.wife) cc.wife = 0; return cc; });

function invariants(s: Solution) {
  const total = Fraction.sum(s.heirs.map((h) => h.share)).add(s.unassigned);
  if (s.heirs.some((h) => !h.share.isZero())) expect(total.eq(Fraction.ONE)).toBe(true);
  for (const h of s.heirs) {
    if (h.status === 'blocked' || h.status === 'excluded') expect(h.share.isZero()).toBe(true);
    expect(h.share.lt(Fraction.ZERO)).toBe(false);
    expect(h.share.mulInt(s.finalAsl).d).toBe(1n);
    if (h.count) expect(h.sihaam % BigInt(h.count)).toBe(0n);
  }
}

describe('invariants (property tests)', () => {
  it("Ja'fari", () => fc.assert(fc.property(caseArb, (c) => invariants(solveJafari(c))), { numRuns: 3000 }));
  it('Iraqi', () => fc.assert(fc.property(caseArb, fc.boolean(), (c, g) => invariants(solveIraqi(c, { grandDaughterAsDaughter: g }))), { numRuns: 3000 }));
  it('Iraqi with wajiba', () => fc.assert(fc.property(caseArb, fc.constantFrom<'son' | 'daughter'>('son', 'daughter'), fc.integer({ min: 0, max: 4 }), fc.integer({ min: 0, max: 4 }), (c, parent, sons, daughters) => {
    const s = solveIraqi(c, { wajiba: { parent, sons, daughters } });
    invariants(s);
    const w = s.heirs.filter((h) => h.key === 'wajibaSon' || h.key === 'wajibaDaughter');
    expect(Fraction.sum(w.map((h) => h.share)).gt(Fraction.of(1, 3))).toBe(false);
  }), { numRuns: 2000 }));
  it('money sums to estate in every school', () => fc.assert(fc.property(caseArb, fc.bigInt({ min: 0n, max: 10n ** 12n }), (c, e) => {
    for (const s of [solveJafari(c), solveIraqi(c)]) {
      const d = distribute(s, e);
      expect(d.persons.reduce((a, p) => a + p.amount, 0n) + d.unassigned).toBe(e);
    }
  }), { numRuns: 1000 }));
});
