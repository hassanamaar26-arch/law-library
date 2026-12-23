import type { Card, Lesson, Question } from '../../data/content';
import { clampPages, flowHtml, itemChunks, itemTitle, stripBoxes, subjectPictures, type SubjectData } from './content';

const L = (n: number, html: string): Lesson => ({ id: `s:${n}`, n, num: `الدرس ${n}`, title: `عنوان ${n}`, meta: n === 1 ? 'ص 2–3' : '', bab: 'ب', fasl: '', pages: null, minutes: 3, sections: [], html });
const Q = (n: number | null, i: number): Question => ({ id: `s:${n}-${i}`, lesson: n, prompt: `سؤال ${n}-${i}`, options: ['صح', 'خطأ'], answer: 0, explain: 'لأن' });
const C = (n: number, i: number): Card => ({ id: `s:c${n}-${i}`, lesson: n, kind: 'trap', front: `فخ ${n}-${i}`, back: 'الجواب' });
const E = (lesson: number, key: string, type: 'def' | 'enum' | 'blank', extra = {}) => ({ id: `s:${lesson}:${key}`, lesson, type, prompt: `سؤال ${lesson}${key}`, answer: `جواب ${lesson}${key}`, quotes: ['x'], ...extra });
const d: SubjectData = {
  essays: [E(1, 'e1', 'def'), E(1, 'e2', 'enum', { points: ['أولى', 'ثانية'] }), E(3, 'e1', 'blank', { text: 'الإثبات هو ____ الدليل', blanks: ['إقامة'], answer: 'الإثبات هو إقامة الدليل' }), E(2, 'e1', 'def')],
  lessons: [L(1, '<p>نص 1</p>'), L(2, '<p>نص 2</p><p><img class="sum" src="img/s/sum/01.webp"></p>'), L(3, '<p>نص 3</p>')],
  questions: [Q(1, 0), Q(1, 1), Q(3, 0), Q(null, 9)],
  cards: [C(2, 0), C(3, 0)],
  extras: { pages: [{ img: 'img/s/sum/02.webp' }] },
};

describe('print list content', () => {
  it('text: one chunk per lesson in the range, with its title and meta', () => {
    const c = itemChunks('text', d, 3, 1); // a reversed range is fine
    expect(c).toHaveLength(3);
    expect(c[0]).toContain('الدرس 1: عنوان 1');
    expect(c[0]).toContain('ص 2–3');
    expect(c[2]).toContain('نص 3');
    expect(itemChunks('text', d, 2, 2)).toHaveLength(1);
  });

  it('questions: lessons with questions only, exam-pool questions left out; answers marked only when asked', () => {
    const [q] = itemChunks('questions', d, 1, 3);
    expect(q).toContain('<h1 class="qx-cover"><span class="k">أسئلة الاختيارات</span><span class="t">الدرس 1 – الدرس 3</span><span class="m">3 سؤالاً</span>');
    expect(q).toContain('<span class="k">الدرس 1</span>');
    expect(q).toContain('<span class="k">الدرس 3</span>');
    expect(q).not.toContain('<span class="k">الدرس 2</span>');
    expect(q).not.toContain('سؤال null');
    expect(q).not.toContain('class="ok"');
    expect(itemChunks('answers', d, 1, 1)[0]).toContain('class="ok"');
    expect(itemChunks('questions', d, 2, 2)).toEqual([]);
  });

  it('cards and pictures', () => {
    expect(itemChunks('cards', d, 1, 3)[0]).toMatch(/بطاقات الدرس 2[\s\S]*بطاقات الدرس 3/);
    expect(subjectPictures(d)).toEqual(['img/s/sum/01.webp', 'img/s/sum/02.webp']);
    const p = itemChunks('pictures', d, 2, 2);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('img/s/sum/02.webp');
  });

  it('every chunk starts a new page; titles and page ranges', () => {
    expect(flowHtml(['<p>a</p>', '<p>b</p>']).match(/pg-break/g)).toHaveLength(2);
    expect(itemTitle({ kind: 'text', from: 5, to: 1 })).toBe('نص الدروس — الدروس 1–5');
    expect(itemTitle({ kind: 'answers', from: 2, to: 2 })).toBe('الأسئلة مع الأجوبة — الدرس 2');
    expect(itemTitle({ kind: 'pictures', from: 1, to: 24 })).toBe('ملخصات الصور 1–24');
    expect(clampPages(0, 99, 12)).toEqual([1, 12]);
    expect(clampPages(9, 3, 12)).toEqual([3, 9]);
    expect(clampPages(NaN, 2, 0)).toEqual([1, 1]);
  });

  it('normal size starts each lesson on a new page; compact sizes run lessons on; pictures always a page each', () => {
    const ch = ['<p>a</p>', '<p>b</p>', '<p>c</p>'];
    const breaks = (h: string) => (h.match(/pg-break/g) ?? []).length;
    expect(breaks(flowHtml(ch))).toBe(3);
    expect(breaks(flowHtml(ch, 'compact', 'text'))).toBe(1);
    expect(breaks(flowHtml(ch, 'dense', 'answers'))).toBe(1);
    expect(breaks(flowHtml(ch, 'dense', 'pictures'))).toBe(3);
  });

  it('leaves out only the chosen boxes, whole, nested content included', () => {
    const h = '<p>أ</p><div class="box ex"><b>مثال</b><div class="tw"><table><tr><td>x</td></tr></table></div></div><p>ب</p><div class="box trap"><b>فخ</b><p>ت</p></div><div class="box ex wide"><p>مثال2</p></div><p>ج</p>';
    expect(stripBoxes(h, [])).toBe(h);
    const r = stripBoxes(h, ['ex']);
    expect(r).toBe('<p>أ</p><p>ب</p><div class="box trap"><b>فخ</b><p>ت</p></div><p>ج</p>');
    expect(stripBoxes(h, ['ex', 'trap'])).toBe('<p>أ</p><p>ب</p><p>ج</p>');
    expect(itemChunks('text', { ...d, lessons: [L(1, h)] }, 1, 1, ['trap'])[0]).not.toContain('فخ');
  });

  it('removing boxes from every real lesson keeps every other word (all subjects)', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const words = (x: string) => x.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean);
    for (const id of readdirSync('content', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
      for (const l of JSON.parse(readFileSync(`content/${id}/lessons.json`, 'utf8')) as { html: string }[]) {
        const all = stripBoxes(l.html, ['ex', 'anal', 'link', 'mnem', 'trap', 'note', 'big']);
        expect(all).not.toMatch(/class="box (ex|anal|link|mnem|trap|note|big)\b/);
        expect((all.match(/<div\b/g) ?? []).length).toBe((all.match(/<\/div>/g) ?? []).length); // still balanced
        expect(words(all).length).toBeLessThanOrEqual(words(l.html).length);
      }
    }
  });

  it('every chip really removes its kind, whatever the subject writes it as (Hasan, Dec 2026)', () => {
    const h = '<h2 id="s0">الصورة الكبيرة</h2><p>ملخص</p><h3>فرع</h3><p>تابع</p><h2 id="s1">أولاً</h2><p>متن</p>'
      + '<blockquote class="idea"><p>💡 فكّر فيها هكذا: تشبيه</p></blockquote><blockquote class="mem"><p>🧠 احفظ</p></blockquote>'
      + '<blockquote class="warn"><p>⚠️ فخ</p></blockquote><blockquote class="star"><p>⭐ مهم</p></blockquote>'
      + '<p>فكر فيها هكذا: الحاكم مثل لاعب</p><p>نص أخير</p>';
    const big = stripBoxes(h, ['big']);
    expect(big).not.toContain('ملخص');
    expect(big).not.toContain('تابع');
    expect(big).toContain('<h2 id="s1">أولاً</h2><p>متن</p>');
    const r = stripBoxes(h, ['anal', 'mnem', 'trap']);
    expect(r).not.toMatch(/تشبيه|احفظ|فخ|الحاكم/);
    expect(r).toContain('⭐ مهم');
    expect(r).toContain('نص أخير');
  });

  it('with every chip off, no labelled box of any subject is left on paper (all subjects)', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const left: string[] = [];
    for (const id of readdirSync('content', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
      for (const l of JSON.parse(readFileSync(`content/${id}/lessons.json`, 'utf8')) as { id: string; html: string }[]) {
        const all = stripBoxes(l.html, ['ex', 'anal', 'link', 'mnem', 'trap', 'note', 'big']);
        if (/<h2[^>]*>[^<]*الصورة الكبيرة/.test(all)) left.push(`${l.id} big`);
        if (/<blockquote class="(idea|mem|warn|link|note)"/.test(all)) left.push(`${l.id} blockquote`);
        if (/<p>[^<]*فك(ّ)?ر فيها/.test(all)) left.push(`${l.id} anal`);
      }
    }
    expect(left).toEqual([]);
  });

  it('summary: one section per lesson that has something, in the lesson range', () => {
    const sm = (lesson: number) => ({ lesson, defs: [{ term: 'تعريف', html: '<p>الإثبات هو إقامة الدليل</p>' }], nums: ['خلال سبعة أيام'], tables: [], traps: ['<p>فخ امتحاني: لا</p>'] });
    const [c] = itemChunks('summary', { ...d, summary: [sm(1), { lesson: 2, defs: [], nums: [], tables: [], traps: [] }, sm(3)] }, 1, 2);
    expect(c).toContain('ملخص الدرس 1');
    expect(c).not.toContain('الدرس 2');
    expect(c).toContain('<div class="sm-term">تعريف</div>');
    expect(c).toContain('smx-cover');
    expect(c).toContain('المدد والأرقام');
    expect(c).not.toContain('جداول المقارنة');
    expect(itemChunks('summary', { ...d, summary: [] }, 1, 3)).toEqual([]);
  });

  it('essays: a sheet grouped by lesson (in order), types inside each lesson, answers only when asked', () => {
    const [q] = itemChunks('essays', d, 1, 3);
    const at = (t: string) => q!.indexOf(t);
    const band = (n: number) => `<span class="k">الدرس ${n}</span>`;
    expect(q).toContain('qx-cover');
    expect(at(band(1))).toBeGreaterThan(-1);
    expect(at(band(1))).toBeLessThan(at(band(2)));
    expect(at(band(2))).toBeLessThan(at(band(3)));
    expect(q).toMatch(/الدرس 1[\s\S]*التعاريف[\s\S]*<b class="n">1<\/b> سؤال 1e1[\s\S]*التعدادات[\s\S]*<b class="n">2<\/b> سؤال 1e2[\s\S]*الدرس 2[\s\S]*<b class="n">1<\/b> سؤال 2e1/);
    expect(q).toContain('الإثبات هو ........ الدليل');
    expect(q).not.toContain('جواب');
    const [a] = itemChunks('essays-answers', d, 1, 1);
    expect(a).toContain('جواب 1e1');
    expect(a).toContain('<li>أولى</li>');
    expect(a).not.toContain('سؤال 2e1');
    expect(itemTitle({ kind: 'essays-answers', from: 1, to: 3 })).toBe('الأسئلة المقالية مع الأجوبة — الدروس 1–3');
  });
  it('wizari: a ministerial paper per lesson, options أ–هـ in order, key only with answers; not mixed into «الأسئلة»', () => {
    const W = (lesson: number, k: number, answer: number): Question => ({ id: `s:${lesson}:w${k}`, lesson, prompt: `سؤال وزاري ${lesson}w${k} :`, options: ['ألف', 'باء', 'جيم', 'جميع ما ذكر', 'غير ما تم ذكره'], answer, explain: '', wizari: true });
    const dw = { ...d, questions: [...d.questions, W(2, 1, 3), W(1, 1, 0), W(1, 2, 4)] };
    const [p] = itemChunks('wizari', dw, 1, 3);
    expect(p).toContain('class="qx t-w"');
    expect(p!.indexOf('<span class="k">الدرس 1</span>')).toBeGreaterThan(-1);
    expect(p!.indexOf('<span class="k">الدرس 1</span>')).toBeLessThan(p!.indexOf('<span class="k">الدرس 2</span>'));
    expect(p).toMatch(/<b>أ-<\/b> ألف[\s\S]*<b>هـ-<\/b> غير ما تم ذكره/);
    expect(p).not.toContain('مفتاح الأجوبة');
    const [a] = itemChunks('wizari-answers', dw, 1, 1);
    expect(a).toContain('مفتاح الأجوبة:</b> 1-أ  ·  2-هـ');
    expect(a).not.toContain('2w1');
    expect(itemChunks('questions', dw, 1, 3)[0]).not.toContain('سؤال وزاري');
    expect(itemChunks('wizari', d, 1, 3)).toEqual([]);
  });
});
