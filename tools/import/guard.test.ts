import { assertSafeDeep, assertSafeHtml } from './guard';

describe('importer refuses markup that can run code', () => {
  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<p ONCLICK="x()">a</p>',
    '<a href="javascript:alert(1)">a</a>',
    '<a href=" javascript:x">a</a>',
    '<iframe src="https://e.x"></iframe>',
    '<svg><circle onload="x"/></svg>',
    '<object data="x"></object>',
  ])('rejects %s', (h) => expect(() => assertSafeHtml('t', h)).toThrow(/unsafe/));

  it('accepts the markup the lessons really use', () => {
    expect(() => assertSafeHtml('t', '<div class="box trap"><b>فخ</b> المادة (405) <img class="sum" src="img/qada/sum/01.webp" alt="x" loading="lazy" width="1400"> <figure class="masala" data-masala="{&quot;a&quot;:1}"></figure> <table><tr><td>أ</td></tr></table>')).not.toThrow();
  });
  it('checks nested extras', () => {
    expect(() => assertSafeDeep('extras', { stories: [{ text: 'ok' }, { text: '<script>' }] })).toThrow(/extras\.stories\[1\]\.text/);
  });
});
