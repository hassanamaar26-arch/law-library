import { describe, expect, it } from 'vitest';
import { checkWizari, isCatchAll } from './wizari';
import type { Lesson } from './schema';

const lesson = (n: number, html: string): Lesson => ({ id: `s:${n}`, n, num: `الدرس ${n}`, title: 't', meta: '', bab: '', fasl: '', pages: null, minutes: 1, sections: [], html });
const L = [lesson(1, '<p>البيع عقد ينقل ملكية شيء أو حق مالي آخر لقاء عوض. ومن خصائصه أنه عقد رضائي وملزم للجانبين ومن عقود المعاوضة.</p>')];
const q = (over: object = {}) => ({ key: 'w1', prompt: 'البيع عقد ينقل ملكية شيء لقاء :', options: ['عوض', 'تبرع', 'وصية', 'هبة', 'غير ما تم ذكره'], answer: 0, quote: 'البيع عقد ينقل ملكية شيء أو حق مالي آخر لقاء عوض', ...over });
const src = (items: object[]) => ({ subject: 's', lessons: { '1': items as never } });

describe('ministerial (وزاري) question check', () => {
  it('accepts a grounded 5-option question and builds a stable id', () => {
    const [x] = checkWizari(src([q()]), L, 's');
    expect(x).toMatchObject({ id: 's:1:w1', lesson: 1, wizari: true, answer: 0 });
    expect(x!.options).toHaveLength(5);
    expect(x!.explain).toContain('لقاء عوض');
  });
  it('rejects anything but five options, a bad answer index or repeated options', () => {
    expect(() => checkWizari(src([q({ options: ['عوض', 'تبرع', 'وصية', 'هبة'] })]), L, 's')).toThrow(/5 options/);
    expect(() => checkWizari(src([q({ answer: 5 })]), L, 's')).toThrow(/answer/);
    expect(() => checkWizari(src([q({ options: ['عوض', 'عوض', 'وصية', 'هبة', 'تبرع'] })]), L, 's')).toThrow(/repeated/);
  });
  it('rejects a quote that is not in the lesson, and a right option the quote does not support', () => {
    expect(() => checkWizari(src([q({ quote: 'البيع عقد شكلي لا ينعقد إلا بالتسجيل' })]), L, 's')).toThrow(/quote not found/);
    expect(() => checkWizari(src([q({ answer: 1 })]), L, 's')).toThrow(/not supported/);
  });
  it('keeps «جميع ما ذكر» / «غير ما تم ذكره» last, and a catch-all answer needs every other option in the quote', () => {
    expect(() => checkWizari(src([q({ options: ['غير ما تم ذكره', 'عوض', 'تبرع', 'وصية', 'هبة'], answer: 1 })]), L, 's')).toThrow(/last/);
    const all = q({ prompt: 'من خصائص عقد البيع أنه :', options: ['رضائي', 'ملزم للجانبين', 'من عقود المعاوضة', 'ينقل الملكية', 'جميع ما ذكر'], answer: 4, quote: 'ومن خصائصه أنه عقد رضائي وملزم للجانبين ومن عقود المعاوضة' });
    expect(() => checkWizari(src([all]), L, 's')).toThrow(/not supported/);
    expect(checkWizari(src([{ ...all, options: ['رضائي', 'ملزم للجانبين', 'من عقود المعاوضة', 'جميع ما ذكر', 'غير ما تم ذكره'], answer: 3 }]), L, 's')).toHaveLength(1);
  });
  it('rejects duplicate keys and lessons that do not exist', () => {
    expect(() => checkWizari(src([q(), q()]), L, 's')).toThrow(/unique/);
    expect(() => checkWizari({ subject: 's', lessons: { '9': [q()] as never } }, L, 's')).toThrow(/does not exist/);
  });
  it('knows the catch-all wordings', () => {
    for (const t of ['جميع ما ذكر', 'جميع ما تم ذكره', 'كل ما ذكر', 'غير ما تم ذكره', 'لا شيء مما ذكر']) expect(isCatchAll(t)).toBe(true);
    expect(isCatchAll('عوض')).toBe(false);
  });
});
