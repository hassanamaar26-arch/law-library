import { bookHtml, pageHtml } from './book';

describe('print book', () => {
  it('numbers pages across all parts and keeps each part’s header and title', () => {
    const html = bookHtml([
      { subject: 'قانون الإثبات', credit: 'إعداد: محمد الزمو', title: 'نص الدروس 1–3', pages: ['<p>أ</p>', '<p>ب</p>'] },
      { subject: 'المرافعات', credit: 'إعداد: محمد الزمو', title: 'الأسئلة مع الأجوبة', pages: ['<p>ج</p>'] },
    ]);
    expect(html.match(/class="pg d-normal"/g)).toHaveLength(3);
    expect(html).toContain('صفحة 1 من 3');
    expect(html).toContain('صفحة 3 من 3');
    expect(html.indexOf('قانون الإثبات')).toBeLessThan(html.indexOf('المرافعات'));
    expect(html).toContain('@page { size: A4; margin: 0; }');
    expect(html).not.toContain('@bottom-center'); // the page numbers are ours, not the browser's
  });

  it('escapes header text but keeps the page body markup', () => {
    const p = pageHtml({ subject: '<b>x</b>', credit: 'c', title: 't', number: '1' }, '<p>نص</p>');
    expect(p).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(p).toContain('<div class="pg-body pl-doc d-normal"><p>نص</p></div>');
  });

  it('refuses an empty print', () => {
    expect(() => bookHtml([{ subject: 's', credit: 'c', title: 't', pages: [] }])).toThrow();
  });

  it('carries each part’s print size onto its pages', () => {
    const html = bookHtml([
      { subject: 'a', credit: 'c', title: 't', pages: ['<p>1</p>'], density: 'dense' },
      { subject: 'b', credit: 'c', title: 't', pages: ['<p>2</p>'] },
    ]);
    expect(html).toContain('class="pg d-dense"');
    expect(html).toContain('class="pg-body pl-doc d-dense"');
    expect(html).toContain('class="pg d-normal"');
    expect(html).toContain('.pl-doc.d-dense { font-size: 9.5pt');
  });
});
