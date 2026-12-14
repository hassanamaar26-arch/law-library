import { parseLesson, inline, LessonParseError } from '../parse';
import { solve } from '../../engine/solve';
import { LESSON_SOURCES } from '../lessons';

describe('lesson parser', () => {
  it('parses headings, tables, callouts and masala', () => {
    const l = parseLesson(`# الدرس
> وصف
## أولاً
نص **مهم** و 1/6 [+]
| أ | ب |
| 1 | 2 |
:::trap
لا تخلط
:::
:::masala sunni {"wife":1,"mother":1,"_estate":100} | زوجة وأم
`);
    expect(l.title).toBe('الدرس');
    expect(l.blocks.map((b) => b.t)).toEqual(['h2', 'p', 'table', 'callout', 'masala']);
    const m = l.blocks[4];
    expect(m?.t === 'masala' && m.estate).toBe(100);
  });
  it('rejects broken markup', () => {
    expect(() => parseLesson('# x\n:::trap\nopen')).toThrow(LessonParseError);
    expect(() => parseLesson('# x\n| a | b |\n| 1 |')).toThrow(LessonParseError);
    expect(() => parseLesson('# x\n:::nope\n:::')).toThrow(LessonParseError);
  });
  it('tokenizes fractions and extras', () => {
    expect(inline('السدس 1/6 [+]').map((t) => t.t)).toEqual(['text', 'frac', 'text', 'extra']);
  });
});

describe('all lesson files', () => {
  for (const [n, src] of Object.entries(LESSON_SOURCES)) {
    it(`lesson ${n} parses and every masala solves`, () => {
      const l = parseLesson(src, `lesson ${n}`);
      expect(l.blocks.length).toBeGreaterThan(5);
      for (const b of l.blocks.flatMap((b) => (b.t === 'callout' ? b.blocks : [b])))
        if (b.t === 'masala') expect(() => solve(b.case, b.school, b.opts)).not.toThrow();
    });
  }
});
