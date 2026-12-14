import { buildPrintDocument, questionsHtml, cardsHtml, inlineImages } from './printDoc';
import { masalaPrintHtml } from './masalaPrint';

const q = (i: number) => ({ id: `ithbat:${i}`, lesson: 1, prompt: `سؤال ${i} <b>`, options: ['أ', 'ب', 'ج'], answer: 1, explain: 'لأن' });

describe('printing questions and cards', () => {
  it('questions without answers hide the answer key', () => {
    const html = questionsHtml([q(1), q(2)], false);
    expect(html.match(/class="pq"/g)).toHaveLength(2);
    expect(html).toContain('سؤال 1 &lt;b&gt;'); // content escaped
    expect(html).not.toContain('الجواب');
  });
  it('questions with answers mark the right option and add the explanation', () => {
    const html = questionsHtml([q(1)], true);
    expect(html).toContain('class="ok"');
    expect(html).toContain('الجواب: ب');
    expect(html).toContain('لأن');
  });
  it('cards print front and back, escaped', () => {
    const html = cardsHtml([{ id: 'c', lesson: 1, kind: 'trap', front: 'وجه <i>', back: 'ظهر\nسطر' }]);
    expect(html).toContain('وجه &lt;i&gt;');
    expect(html).toContain('ظهر<br>سطر');
  });
  it('a document can be built from extra HTML (questions) instead of lessons', () => {
    const d = buildPrintDocument({ subject: 'س', lessons: [], extra: { title: 'أسئلة الدرس 1', html: questionsHtml([q(1)], false) } });
    expect(d.body).toContain('أسئلة الدرس 1');
  });
});

describe('printing mawarith problems', () => {
  it('replaces the masala figure with a solved table', () => {
    const data = { school: 'sunni', case: { wife: 1, son: 1 } };
    const fig = `<figure class="masala" data-masala="${JSON.stringify(data).replace(/"/g, '&quot;')}"><figcaption>مسألة: زوجة وابن</figcaption></figure>`;
    const out = masalaPrintHtml(`<p>قبل</p>${fig}`);
    expect(out).not.toContain('data-masala');
    expect(out).toContain('زوجة وابن');
    expect(out).toContain('<table');
    expect(out).toMatch(/أصل المسألة: 8/);
  });
});

describe('images in a standalone print document', () => {
  it('replaces each image src with a data URL, once per file', async () => {
    let calls = 0;
    const html = '<img src="img/qada/sum/01.webp" alt="أ"><p>x</p><img class="sum" src="img/qada/sum/01.webp">';
    const out = await inlineImages(html, async () => (calls++, 'data:image/webp;base64,AAA'));
    expect(out).toBe('<img src="data:image/webp;base64,AAA" alt="أ"><p>x</p><img class="sum" src="data:image/webp;base64,AAA">');
    expect(calls).toBe(1);
  });
});
