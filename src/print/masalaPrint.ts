// Static (printable) version of the mawarith «مسألة» figures.
import { solve } from '../vendor/mawarith/engine/solve';
import type { Case, School } from '../vendor/mawarith/engine/heirs';
import type { IraqiOptions } from '../vendor/mawarith/engine/iraqi';
import { aslSentence, heirName, stageSihaam } from '../features/reader/Masala';
import { splitLessonHtml } from '../features/reader/reader';

const SCHOOL_AR: Record<School, string> = { sunni: 'الفقه السني', jafari: 'الفقه الجعفري', iraqi: 'القانون العراقي' };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function masalaPrintHtml(html: string): string {
  return splitLessonHtml(html)
    .map((seg) => {
      if (seg.kind === 'html') return seg.html;
      const d = seg.data;
      try {
        const s = solve(d.case as Case, d.school, d.opts as IraqiOptions | undefined);
        const rows = s.heirs
          .filter((h) => h.count > 0)
          .map((h) => {
            const out = h.status === 'blocked' || h.status === 'excluded';
            const share = out ? (h.status === 'blocked' ? 'محجوب' : 'لا يرث') : h.fard ? `${h.fard.n}/${h.fard.d}${h.status === 'fard+asaba' ? ' + الباقي' : ''}` : 'الباقي';
            const v = stageSihaam(s, h, 'final');
            return `<tr><td>${esc(heirName(h))}</td><td>${share}</td><td>${out ? '—' : String(v ?? '')}</td></tr>`;
          })
          .join('');
        return `<figure class="masala-print"><figcaption>مسألة: ${esc(seg.title)} (${SCHOOL_AR[d.school]})</figcaption><table><thead><tr><th>الوارث</th><th>النصيب</th><th>الأسهم</th></tr></thead><tbody>${rows}</tbody></table><p>${aslSentence(s, 'final')}</p></figure>`;
      } catch {
        return `<p>مسألة: ${esc(seg.title)}</p>`;
      }
    })
    .join('');
}
