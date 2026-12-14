import fc from 'fast-check';
import { availableHeirs, generateCase, HEIRS_BY_LESSON, describe as describeCase } from '../generator';
import { expected, grade, shareLabel, stepsFor } from '../grader';
import { makeDrill } from '../drills';
import { solve } from '../../engine/solve';
import { HEIR_KEYS, LABEL_AR, type School } from '../../engine/heirs';

const ALL = Object.values(HEIRS_BY_LESSON).flat();

describe('generator', () => {
  it('only uses heirs from completed lessons', () => {
    expect(availableHeirs(new Set([2]))).toEqual(['son', 'daughter', 'fullBrother', 'mother']);
    for (let s = 0; s < 200; s++) {
      const g = generateCase(s, { school: 'sunni', heirs: availableHeirs(new Set([2, 4])) });
      if (!g) continue;
      for (const k of Object.keys(g.case)) expect([...HEIRS_BY_LESSON[2]!, ...HEIRS_BY_LESSON[4]!]).toContain(k);
    }
  });
  it('every generated case is valid, non-trivial and gradeable, in all schools (property)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 1e9 }), fc.constantFrom<School>('sunni', 'jafari', 'iraqi'), (seed, school) => {
      const g = generateCase(seed, { school, heirs: ALL });
      if (!g) return;
      expect(g.solution.heirs.filter((h) => !h.share.isZero()).length).toBeGreaterThanOrEqual(2);
      expect(g.solution.finalAsl).toBeLessThanOrEqual(600n);
      expect(expected(g.solution)).toBeDefined();
      if (g.case.husband) expect(g.deceased).toBe('female');
      if (g.case.wife) expect(g.deceased).toBe('male');
    }), { numRuns: 600 });
  });
  it('same seed → same case', () => {
    expect(generateCase(7, { school: 'sunni', heirs: ALL })).toEqual(generateCase(7, { school: 'sunni', heirs: ALL }));
  });
  it('focus heirs appear most of the time', () => {
    let hit = 0, n = 0;
    for (let s = 0; s < 100; s++) {
      const g = generateCase(s, { school: 'sunni', heirs: ALL, focus: ['fathersFather'] });
      if (!g) continue;
      n++; if (g.case.fathersFather) hit++;
    }
    expect(hit / n).toBeGreaterThan(0.5);
  });
  it('describes the case in Arabic', () => {
    const t = describeCase({ case: { wife: 1, mother: 1 }, deceased: 'male', solution: solve({ wife: 1, mother: 1 }, 'sunni') }, (k) => LABEL_AR[k]);
    expect(t).toBe('توفي رجل عن زوجة، وأم.');
  });
});

describe('grader', () => {
  const sol = solve({ wife: 1, daughter: 1, mother: 1 }, 'sunni'); // 24 → radd 32
  const e = expected(sol, 32_000_000)!;
  it('builds the expected answers', () => {
    expect(e.share).toEqual({ wife: '1/8', daughter: '1/2', mother: '1/6' });
    expect([e.baseAsl, e.kind, e.aslAfter, e.finalAsl]).toEqual([24, 'radd', 32, 32]);
    expect(e.sihaam).toEqual({ wife: 4, daughter: 21, mother: 7 });
    expect(stepsFor(e)).toContain('money');
  });
  it('grades each step and tags concepts', () => {
    expect(grade('share', e, { wife: '1/8', daughter: '1/2', mother: '1/6' }).ok).toBe(true);
    const bad = grade('share', e, { wife: '1/4', daughter: '1/2', mother: '1/6' });
    expect(bad.ok).toBe(false);
    expect(bad.concepts).toEqual(['fard:wife']);
    expect(grade('kind', e, { kind: 'radd', after: '32' }).ok).toBe(true);
    expect(grade('kind', e, { kind: 'radd', after: '4' }).ok).toBe(false);
    expect(grade('asl', e, { value: ' 24 ' }).ok).toBe(true);
    expect(grade('asl', e, { value: '24.0' }).ok).toBe(false);
    expect(grade('money', e, { wife: 4_000_000, daughter: 21_000_000, mother: 7_000_000 }).ok).toBe(true);
  });
  it('labels special shares', () => {
    const um = solve({ husband: 1, mother: 1, father: 1 }, 'sunni');
    expect(shareLabel(um.heirs.find((h) => h.key === 'mother')!)).toBe('ثلث الباقي');
    const jad = solve({ wife: 1, fathersFather: 1, patBrother: 1 }, 'sunni');
    expect(shareLabel(jad.heirs.find((h) => h.key === 'fathersFather')!)).toBe('مقاسمة');
    const mu = solve({ husband: 1, mother: 1, matBrother: 2, fullBrother: 1 }, 'sunni');
    expect(shareLabel(mu.heirs.find((h) => h.key === 'fullBrother')!)).toBe('1/3');
  });
});

describe('drills', () => {
  it('answers are positive integers and explanations mention them', () => {
    for (let s = 0; s < 500; s++) {
      const d = makeDrill(s);
      expect(Number.isInteger(d.answer) && d.answer > 0).toBe(true);
      expect(d.explain).toContain(String(d.answer));
      if (d.kind === 'awl') expect([7, 8, 9, 10, 13, 15, 17, 27]).toContain(d.answer);
    }
  });
});
// Their Dexie storage tests (attempts + weak concepts) stay in mawarith-study; this app has its own db (M4/M8).
