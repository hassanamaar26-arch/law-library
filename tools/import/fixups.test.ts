import { pipeTablesInParagraphs } from './fixups';

describe('pipeTablesInParagraphs', () => {
  it('turns a markdown table stuck inside a paragraph into a real table, keeping the text before it', () => {
    const html = '<p>حضر (س).\n| الحالة | الوصف |\n|---|---|\n| <strong>وقّع</strong> | تزوير مادي |\n| لم يوقّع | تزوير معنوي |</p>';
    const out = pipeTablesInParagraphs(html);
    expect(out).toBe('<p>حضر (س).</p>\n<div class="tw"><table><thead><tr><th>الحالة</th><th>الوصف</th></tr></thead><tbody><tr><td><strong>وقّع</strong></td><td>تزوير مادي</td></tr><tr><td>لم يوقّع</td><td>تزوير معنوي</td></tr></tbody></table></div>');
  });
  it('leaves ordinary paragraphs and real tables alone', () => {
    const html = '<p>أ | ب</p><div class="tw"><table><tr><td>x</td></tr></table></div>';
    expect(pipeTablesInParagraphs(html)).toBe(html);
  });
});
