import { SUBJECTS, subjectById, loadIndex, loadExtras, branchOf, groupLessons } from './content';

describe('content loader', () => {
  it('knows the 12 subjects without loading any lesson', () => {
    expect(SUBJECTS).toHaveLength(12);
    expect(subjectById('ithbat')?.name).toBe('قانون الإثبات');
    expect(subjectById('nope')).toBeUndefined();
  });

  it('loads a subject index lazily and caches the promise', async () => {
    const a = loadIndex('murafaat');
    expect(loadIndex('murafaat')).toBe(a);
    const idx = await a;
    expect(idx).toHaveLength(42);
    expect('html' in idx[0]!).toBe(false);
  });

  it('rejects an unknown subject', async () => {
    await expect(loadIndex('nope')).rejects.toThrow();
  });

  it('groups lessons by باب then فصل, keeping order', async () => {
    const groups = groupLessons(await loadIndex('ithbat'));
    expect(groups[0]!.bab).toContain('مقدمة');
    expect(groups.flatMap((g) => g.fasls.flatMap((f) => f.lessons)).map((l) => l.n)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
  });

  it('extras of mahkama hold 22 stories for the daily case', async () => {
    const ex = await loadExtras('mahkama');
    expect((ex.stories as unknown[]).length).toBe(22);
  });

  it('every subject belongs to one of the four branches', () => {
    for (const s of SUBJECTS) expect(['الإجراءات', 'القانون العام', 'القانون الخاص', 'المهنة']).toContain(branchOf(s.id));
  });
});
