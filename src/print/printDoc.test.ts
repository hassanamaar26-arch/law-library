import { buildPrintDocument, type PrintLesson } from './printDoc';

const lesson = (n: number, html = '<p>نص</p>'): PrintLesson => ({
  id: `ithbat:${n}`,
  num: `الدرس ${n}`,
  name: `عنوان ${n}`,
  meta: 'ص 1–2',
  html,
});

describe('buildPrintDocument', () => {
  it('prints exactly the lessons given, in order, with subject and credit in the header', () => {
    const doc = buildPrintDocument({ subject: 'قانون الإثبات', lessons: [lesson(2), lesson(1)] });
    expect(doc.body.indexOf('عنوان 2')).toBeLessThan(doc.body.indexOf('عنوان 1'));
    expect(doc.body).toContain('قانون الإثبات');
    expect(doc.body).toContain('إعداد: محمد الزمو');
    expect(doc.body.match(/class="pl-lesson"/g)).toHaveLength(2);
  });

  it('is a complete RTL Arabic A4 document', () => {
    const doc = buildPrintDocument({ subject: 'س', lessons: [lesson(1)] });
    expect(doc.html.startsWith('<!doctype html>')).toBe(true);
    expect(doc.html).toContain('<html lang="ar" dir="rtl">');
    expect(doc.css).toContain('size: A4');
    expect(doc.css).toContain('counter(page)');
  });

  it('keeps table rows and boxes from being split across pages', () => {
    const doc = buildPrintDocument({ subject: 'س', lessons: [lesson(1)] });
    expect(doc.css).toMatch(/tr\s*\{[^}]*break-inside:\s*avoid/);
    expect(doc.css).toMatch(/\.box\s*\{[^}]*break-inside:\s*avoid/);
  });

  it('keeps only the chosen sections when sections are selected', () => {
    const html = '<h2 id="s0">أ</h2><p>واحد</p><h2 id="s1">ب</h2><p>اثنين</p><h2 id="s2">ج</h2><p>ثلاثة</p>';
    const doc = buildPrintDocument({ subject: 'س', lessons: [lesson(1, html)], sections: { 'ithbat:1': [0, 2] } });
    expect(doc.body).toContain('واحد');
    expect(doc.body).not.toContain('اثنين');
    expect(doc.body).toContain('ثلاثة');
  });

  it('escapes header text taken from content', () => {
    const doc = buildPrintDocument({ subject: '<script>x</script>', lessons: [lesson(1)] });
    expect(doc.body).not.toContain('<script>');
  });

  it('refuses an empty selection instead of printing a blank page', () => {
    expect(() => buildPrintDocument({ subject: 'س', lessons: [] })).toThrow();
  });

  it('embeds fonts when given, so a separate print WebView can shape Arabic', () => {
    const doc = buildPrintDocument({ subject: 'س', lessons: [lesson(1)], fonts: { amiri400: 'data:font/woff2;base64,AAA' } });
    expect(doc.css).toContain("src: url('data:font/woff2;base64,AAA')");
    // limited to Arabic letters so brackets mirror in RTL (they came out «)الدرس 27(» before)
    expect(doc.css).toMatch(/unicode-range: U\+0600-06FF/);
    expect(doc.css).not.toMatch(/unicode-range:[^;]*U\+0000/);
  });
});

describe('printChunks (phone path of the lesson print sheet)', () => {
  const L = (id: string, html: string) => ({ id, num: 'الدرس 1', name: 'العنوان', meta: 'ص 2', html });
  it('one chunk per lesson with title and meta, chosen sections only, then the extra part', async () => {
    const { printChunks } = await import('./printDoc');
    const html = '<p>مقدمة</p><h2>أول</h2><p>أ</p><h2>ثاني</h2><p>ب</p>';
    const c = printChunks({ subject: 's', lessons: [L('s:1', html), L('s:2', '<p>ج</p>')], sections: { 's:1': [1] }, extra: { title: 'أسئلة', html: '<div class="pq">س</div>' } });
    expect(c).toHaveLength(3);
    expect(c[0]).toContain('الدرس 1: العنوان');
    expect(c[0]).toContain('ثاني');
    expect(c[0]).not.toContain('>أول<');
    expect(c[2]).toContain('<h1 class="pl-title">أسئلة</h1>');
    expect(() => printChunks({ subject: 's', lessons: [] })).toThrow();
  });
});

describe('print size in the browser-paginated print (in-lesson sheet)', () => {
  const L = (id: string) => ({ id, num: 'الدرس', name: 'ع', meta: '', html: '<p>x</p>' });
  it('normal keeps a page per lesson; compact runs on with smaller margins', () => {
    const n = buildPrintDocument({ subject: 's', lessons: [L('s:1'), L('s:2')] });
    expect(n.html).toContain('class="pl-doc d-normal"');
    expect(n.html).not.toContain('break-before: auto');
    const c = buildPrintDocument({ subject: 's', lessons: [L('s:1'), L('s:2')], density: 'compact' });
    expect(c.html).toContain('class="pl-doc d-compact"');
    expect(c.html).toContain('.pl-doc.d-compact .pl-lesson + .pl-lesson { break-before: auto; }');
    expect(c.html).toContain('@page { margin: 10mm 11mm 12mm; }');
  });
});
