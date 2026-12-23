import { readFileSync, readdirSync } from 'node:fs';
import type { Lesson } from './schema';
import { summarize } from './summary';

const L = (html: string): Lesson => ({ id: 's:1', n: 1, num: 'الدرس 1', title: 'ت', meta: '', bab: '', fasl: '', pages: null, minutes: 1, sections: [], html });

describe('exam-night summary', () => {
  it('takes definitions, numbers, comparison tables and traps — nothing else', () => {
    const s = summarize(L('<h2>الصورة الكبيرة</h2><h3>تعريف الاستئناف</h3><blockquote><p><strong>طريق طعن عادي</strong> يعرض الدعوى</p></blockquote>'
      + '<h3>أهميته</h3><ul><li>تطبيق مبدأ التقاضي على درجتين</li></ul>'
      + '<h3>المدة</h3><p>خمسة عشر يوماً من اليوم التالي لصدور الحكم</p>'
      + '<h3>خريطة الدرس</h3><div class="tw"><table><thead><tr><th>وجه المقارنة</th></tr></thead></table></div>'
      + '<h3>مقارنة بين الطريقين</h3><div class="tw"><table><thead><tr><th>الاستئناف</th><th>التمييز</th></tr></thead></table></div>'
      + '<div class="box trap"><p><strong>فخ امتحاني</strong>: الحكم البدائي بدرجة أخيرة لا يُستأنف</p></div>'
      + '<div class="box ex"><p>مثال: مدة سبعة أيام في قصة</p></div>'));
    expect(s.defs).toEqual([{ term: 'تعريف الاستئناف', html: '<p><strong>طريق طعن عادي</strong> يعرض الدعوى</p>' }]); // «أهميته» is a list, not a sentence
    expect(s.nums).toEqual(['خمسة عشر يوماً من اليوم التالي لصدور الحكم']);
    expect(s.tables.map((t) => t.title)).toEqual(['مقارنة بين الطريقين']);
    expect(s.traps).toEqual(['<p><strong>فخ امتحاني</strong>: الحكم البدائي بدرجة أخيرة لا يُستأنف</p>']);
  });

  it('every item of every real lesson is the lesson’s own text, and most lessons get a summary', () => {
    const words = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    let empty = 0;
    let total = 0;
    for (const id of readdirSync('content', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
      for (const l of JSON.parse(readFileSync(`content/${id}/lessons.json`, 'utf8')) as Lesson[]) {
        const s = summarize(l);
        const all = words(l.html);
        for (const x of [...s.defs.map((d) => d.html), ...s.nums, ...s.traps, ...s.tables.map((t) => t.html)]) expect(all).toContain(words(x));
        total++;
        if (s.defs.length + s.nums.length + s.tables.length + s.traps.length === 0) empty++;
      }
    }
    expect(empty / total).toBeLessThan(0.1);
  });
});
