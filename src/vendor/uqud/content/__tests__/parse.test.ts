import { parseLesson, inline, LessonParseError } from '../parse';
import { CHAPTERS, LESSON_COUNT, LESSON_SOURCES } from '../lessons';
import { BANK } from '../bank';
import { DRILL } from '../drill';
import compareSrc from '../compare.md?raw';

describe('lesson parser', () => {
  it('parses headings, tables and callouts', () => {
    const l = parseLesson(`# الدرس
> وصف
## أولاً
نص **مهم** [+]
| أ | ب |
| 1 | 2 |
:::trap
لا تخلط
:::
:::story
قصة
:::
`);
    expect(l.title).toBe('الدرس');
    expect(l.blocks.map((b) => b.t)).toEqual(['h2', 'p', 'table', 'callout', 'callout']);
  });
  it('rejects broken markup', () => {
    expect(() => parseLesson('# x\n:::trap\nopen')).toThrow(LessonParseError);
    expect(() => parseLesson('# x\n| a | b |\n| 1 |')).toThrow(LessonParseError);
    expect(() => parseLesson('# x\n:::nope\n:::')).toThrow(LessonParseError);
  });
  it('article numbers and dates are plain text, not fractions', () => {
    expect(inline('م547/1 و1/1/1998 [+]').map((t) => t.t)).toEqual(['text', 'extra']);
  });
});

describe('content', () => {
  it('49 lessons in 3 chapters, numbered 1..49 with a file each', () => {
    const ns = CHAPTERS.flatMap((c) => c.lessons.map((l) => l.n));
    expect(ns).toEqual(Array.from({ length: LESSON_COUNT }, (_, i) => i + 1));
    expect(Object.keys(LESSON_SOURCES).map(Number).sort((a, b) => a - b)).toEqual(ns);
  });
  for (const [n, src] of Object.entries(LESSON_SOURCES)) {
    it(`lesson ${n} parses and opens with a story`, () => {
      const l = parseLesson(src, `lesson ${n}`);
      expect(l.blocks.length).toBeGreaterThan(5);
      expect(l.blocks.find((b) => b.t === 'callout')?.t === 'callout' && (l.blocks.find((b) => b.t === 'callout') as { kind: string }).kind).toBe('story');
    });
  }
  it('comparison page parses', () => {
    expect(parseLesson(compareSrc, 'compare').blocks.filter((b) => b.t === 'table').length).toBeGreaterThan(5);
  });
  it('bank: every lesson has questions; every MCQ has one valid answer', () => {
    for (let n = 1; n <= LESSON_COUNT; n++) expect(BANK.filter((q) => q.lesson === n).length, `lesson ${n}`).toBeGreaterThanOrEqual(4);
    expect(BANK.length).toBeGreaterThan(500);
    expect(new Set(BANK.map((q) => q.id)).size).toBe(BANK.length);
    for (const q of BANK) {
      expect(q.prompt.length).toBeGreaterThan(8);
      expect(q.explain.length).toBeGreaterThan(5);
      if (q.type === 'mcq') {
        expect(q.options!.length).toBeGreaterThanOrEqual(3);
        expect(q.options![q.correct!]).toBeDefined();
        expect(new Set(q.options).size).toBe(q.options!.length);
      }
    }
  });
  it('drill answers are among their options', () => {
    for (const d of DRILL) expect(d.options).toContain(d.answer);
  });
});
