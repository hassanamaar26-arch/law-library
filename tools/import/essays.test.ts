import type { Lesson } from './schema';
import { checkEssays } from './essays';

const lesson: Lesson = { id: 's:1', n: 1, num: 'الدرس 1', title: 'ت', meta: '', bab: 'ب', fasl: '', pages: null, minutes: 2, sections: [], html: '<p>الإثبات القضائي هو <b>إقامة الدليل</b> أمام القضاء بالطرق التي حدّدها القانون على وجود واقعة قانونية.</p><p>وطرق الإثبات هي: الكتابة، والشهادة، والإقرار، واليمين.</p><p>الأجهزة: مجلس الأمن، ومحكمة العدل الدولية.</p>' };
const ok = { key: 'e1', type: 'def' as const, prompt: 'عرّف الإثبات القضائي.', answer: 'إقامة الدليل أمام القضاء بالطرق التي حددها القانون على وجود واقعة قانونية.', quotes: ['الإثبات القضائي هو إقامة الدليل أمام القضاء بالطرق التي حدّدها القانون على وجود واقعة قانونية'] };
const run = (items: unknown[]) => checkEssays({ subject: 's', lessons: { 1: items as never } }, [lesson], 's');

describe('essay source check', () => {
  it('accepts grounded questions of every type and builds stable ids', () => {
    const r = run([
      ok,
      { key: 'e2', type: 'enum', prompt: 'عدّد طرق الإثبات.', points: ['الكتابة', 'الشهادة', 'الإقرار', 'اليمين'], quotes: ['وطرق الإثبات هي: الكتابة، والشهادة، والإقرار، واليمين'] },
      { key: 'e3', type: 'blank', prompt: 'املأ الفراغ:', text: 'الإثبات القضائي هو ____ الدليل أمام القضاء', blanks: ['إقامة'], quotes: ['الإثبات القضائي هو إقامة الدليل أمام القضاء'] },
    ]);
    expect(r.map((e) => e.id)).toEqual(['s:1:e1', 's:1:e2', 's:1:e3']);
    expect(r[1]!.answer).toBe('1. الكتابة\n2. الشهادة\n3. الإقرار\n4. اليمين');
    expect(r[2]!.answer).toBe('الإثبات القضائي هو إقامة الدليل أمام القضاء');
  });

  it('ignores diacritics, hamza forms and punctuation when matching quotes', () => {
    expect(() => run([{ ...ok, answer: 'إقامةُ الدليلِ أمامَ القضاء', quotes: ['الاثبات القضائى هو: اقامة الدليل امام القضاء'] }])).not.toThrow();
  });

  it.each([
    [{ ...ok, quotes: ['الإثبات هو إقامة البرهان أمام المحكمة الدولية'] }, /quote not found/],
    [{ ...ok, answer: 'إقامة الدليل أمام القضاء وفق اتفاقية جنيف الرابعة لحماية المدنيين' }, /answer has words that are not in its quotes/],
    [{ ...ok, key: 'x1' }, /key must be/],
    [{ ...ok, type: 'essay' }, /unknown type/],
    [{ ...ok, quotes: [] }, /no quotes/],
    [{ key: 'e1', type: 'enum', prompt: 'عدّد', points: ['الكتابة', 'التحكيم الدولي'], quotes: ['وطرق الإثبات هي: الكتابة، والشهادة، والإقرار، واليمين'] }, /point not supported/],
    [{ key: 'e1', type: 'blank', prompt: 'املأ', text: 'الإثبات القضائي هو ____ الدليل', blanks: ['تقديم'], quotes: ['الإثبات القضائي هو إقامة الدليل أمام القضاء'] }, /filled sentence is not in the lesson/],
    [{ key: 'e1', type: 'blank', prompt: 'املأ', text: 'الإثبات القضائي هو إقامة الدليل', blanks: ['إقامة'], quotes: ['الإثبات القضائي هو إقامة الدليل أمام القضاء'] }, /one ____ per word/],
  ])('rejects %#', (item, msg) => expect(() => run([item])).toThrow(msg));

  it('accepts a comparison (قارن بين) grounded like the others', () => {
    const r = run([{ key: 'e1', type: 'compare', prompt: 'قارن بين الإثبات القضائي وطرق الإثبات.', answer: 'الإثبات القضائي: إقامة الدليل أمام القضاء.\nطرق الإثبات: الكتابة، والشهادة، والإقرار، واليمين.', quotes: ['الإثبات القضائي هو إقامة الدليل أمام القضاء', 'وطرق الإثبات هي: الكتابة، والشهادة، والإقرار، واليمين'] }]);
    expect(r[0]!.type).toBe('compare');
  });

  it('counts a word joined to «و» in the quote as the word itself', () => {
    const r = run([{ key: 'e1', type: 'enum', prompt: 'عدّد.', points: ['محكمة العدل الدولية', 'مجلس الأمن'], quotes: ['الأجهزة: مجلس الأمن، ومحكمة العدل الدولية'] }]);
    expect(r[0]!.points).toHaveLength(2);
  });

  it('rejects duplicate keys and unknown lessons', () => {
    expect(() => run([ok, ok])).toThrow(/unique/);
    expect(() => checkEssays({ subject: 's', lessons: { 9: [ok] } }, [lesson], 's')).toThrow(/does not exist/);
  });
});
