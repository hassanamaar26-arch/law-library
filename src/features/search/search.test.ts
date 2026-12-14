import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createEngine } from './search';

const ROOT = join(__dirname, '../../..');
const engine = createEngine(async (id) => readFileSync(join(ROOT, 'content', id, 'search.json'), 'utf8'));

describe('global search', () => {
  it('finds a lesson section by words from its heading, with any hamza/taa spelling', async () => {
    const r = await engine.search('شروط الواقعه');
    const top = r.lessons[0]!;
    expect(top.subject).toBe('ithbat');
    expect(top.title).toContain('شروط');
  });

  it('searches every subject and groups results by kind', async () => {
    const r = await engine.search('الحجز');
    expect(new Set(r.lessons.map((x) => x.subject)).size).toBeGreaterThan(1);
    expect(r.questions.length).toBeGreaterThan(0);
    expect(r.cards.length).toBeGreaterThanOrEqual(0);
  });

  it('can be limited to one subject', async () => {
    const r = await engine.search('الحجز', ['murafaat']);
    expect(r.lessons.every((x) => x.subject === 'murafaat')).toBe(true);
  });

  it('finds words with attached prepositions («بالكتابة» → «الكتابة»)', async () => {
    const r = await engine.search('بالكتابة', ['ithbat']);
    expect(r.lessons.length).toBeGreaterThan(0);
  });

  it('returns nothing for empty or one-letter queries', async () => {
    expect((await engine.search('  ')).lessons).toEqual([]);
    expect((await engine.search('م')).lessons).toEqual([]);
  });

  it('answers in under 150 ms once the indexes are loaded', async () => {
    await engine.search('دعوى');
    const t = performance.now();
    for (const q of ['الإثبات بالشهادة', 'عقد البيع', 'الطعن بالتمييز', 'الوصية الواجبة', 'الجرائم الماسة']) await engine.search(q);
    expect((performance.now() - t) / 5).toBeLessThan(150);
  });
});
