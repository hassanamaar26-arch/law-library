import { lockedLessons } from './guided';

const L = (n: number, bab: string) => ({ id: `s:${n}`, n, bab });
const lessons = [L(1, 'أ'), L(2, 'أ'), L(3, 'أ'), L(4, 'ب'), L(5, 'ب')];

describe('guided mode', () => {
  it('locks nothing when off', () => {
    expect(lockedLessons(lessons, {}, false).size).toBe(0);
  });
  it('opens the first lesson of each باب and the one after a passed quiz', () => {
    const locked = lockedLessons(lessons, { 's:1': 85 }, true);
    expect([...locked].sort()).toEqual(['s:3', 's:5']);
  });
  it('a score under 80 keeps the next lesson locked', () => {
    expect(lockedLessons(lessons, { 's:1': 79 }, true).has('s:2')).toBe(true);
  });
  it('passing every quiz opens everything', () => {
    const best = Object.fromEntries(lessons.map((l) => [l.id, 100]));
    expect(lockedLessons(lessons, best, true).size).toBe(0);
  });
});

describe('guided mode — lessons without questions (qada 36–41)', () => {
  const Q = (n: number, bab: string, questions: number) => ({ id: `s:${n}`, n, bab, questions });
  const ls = [Q(1, 'أ', 5), Q(2, 'ب', 0), Q(3, 'ب', 0), Q(4, 'ب', 0)];
  it('a lesson with no questions is passed by reading it, so the chain is not stuck forever', () => {
    expect([...lockedLessons(ls, {}, true, new Set())]).toEqual(['s:3', 's:4']);
    expect([...lockedLessons(ls, {}, true, new Set(['s:2']))]).toEqual(['s:4']);
    expect(lockedLessons(ls, {}, true, new Set(['s:2', 's:3'])).size).toBe(0);
  });
});
