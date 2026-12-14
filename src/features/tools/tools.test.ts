import { storyOfDay, gradeCase, gradeDrill, cleanCase, randomMasala, scoreLabel } from './tools';

describe('court: case of the day', () => {
  const stories = Array.from({ length: 22 }, (_, i) => ({ lesson: i + 1, title: `t${i}`, text: '' }));
  it('is the same all day in Baghdad and changes the next day', () => {
    const a = storyOfDay(stories, new Date('2026-12-14T21:30:00Z'));
    expect(storyOfDay(stories, new Date('2026-12-15T20:00:00Z'))).toBe(a);
    expect(storyOfDay(stories, new Date('2026-12-15T21:30:00Z'))).not.toBe(a);
  });
  it('cycles through every story', () => {
    const seen = new Set(Array.from({ length: 22 }, (_, d) => storyOfDay(stories, new Date(Date.UTC(2026, 0, 1 + d, 12))).lesson));
    expect(seen.size).toBe(22);
  });
});

describe('takyeef trainer', () => {
  const c = { crimes: ['أ', 'ب'], crime: 1, articles: ['280', '289'], article: 0 };
  it('grades the crime and the article separately', () => {
    expect(gradeCase(c, 1, 0)).toEqual({ crime: true, article: true, points: 2 });
    expect(gradeCase(c, 0, 0)).toEqual({ crime: false, article: true, points: 1 });
    expect(gradeCase(c, 1, 1)).toEqual({ crime: true, article: false, points: 1 });
  });
  it('labels a score', () => {
    expect(scoreLabel(10, 10)).toBe('ممتاز');
    expect(scoreLabel(6, 10)).toBe('جيد');
    expect(scoreLabel(2, 10)).toBe('راجع الدروس');
  });
});

describe('which contract', () => {
  it('compares by text, not by position', () => {
    expect(gradeDrill({ answer: 'بيع' }, 'بيع')).toBe(true);
    expect(gradeDrill({ answer: 'بيع' }, 'هبة')).toBe(false);
  });
});

describe('mawarith calculator', () => {
  it('drops zero counts and rejects a husband when the deceased is a man', () => {
    expect(cleanCase({ wife: 1, son: 0, daughter: 2 })).toEqual({ wife: 1, daughter: 2 });
    expect(() => cleanCase({ husband: 1 }, 'male')).toThrow();
    expect(() => cleanCase({}, 'male')).toThrow();
  });
  it('random problems are valid and solvable in each school', () => {
    for (const school of ['sunni', 'jafari', 'iraqi'] as const) {
      for (let seed = 1; seed < 30; seed++) {
        const g = randomMasala(seed, school);
        expect(g, `${school} ${seed}`).toBeDefined();
        expect(g!.solution.heirs.length).toBeGreaterThan(0);
      }
    }
  });
});
