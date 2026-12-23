// One lesson's exam-night summary as HTML (screen and paper). Every item is the lesson's own HTML,
// picked by tools/import/summary.ts; only the section titles below are added here.
import type { LessonSummary } from '../../../tools/import/summary';

export type { LessonSummary };
export const SUMMARY_PARTS = [['defs', 'التعاريف والمفاهيم'], ['nums', 'المدد والأرقام'], ['tables', 'جداول المقارنة'], ['traps', 'الفخاخ الامتحانية']] as const;
export type SummaryPart = (typeof SUMMARY_PARTS)[number][0];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const para = (h: string) => (/^\s*<(p|ul|ol|div|table)\b/.test(h) ? h : `<p>${h}</p>`);

export const summaryCount = (s: LessonSummary) => s.defs.length + s.nums.length + s.tables.length + s.traps.length;

export function summaryHtml(s: LessonSummary, parts: readonly SummaryPart[] = SUMMARY_PARTS.map((p) => p[0])): string {
  const out: string[] = [];
  for (const [k, title] of SUMMARY_PARTS) {
    if (!parts.includes(k)) continue;
    let body = '';
    if (k === 'defs' && s.defs.length) body = s.defs.map((d) => `<div class="sm-def">${d.term ? `<div class="sm-term">${esc(d.term)}</div>` : ''}${para(d.html)}</div>`).join('');
    if (k === 'nums' && s.nums.length) body = `<ul class="sm-nums">${s.nums.map((n) => `<li>${n.replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>`;
    if (k === 'tables' && s.tables.length) body = s.tables.map((t) => `<div class="sm-tab">${t.title ? `<h4>${esc(t.title)}</h4>` : ''}${t.html}</div>`).join('');
    if (k === 'traps' && s.traps.length) body = s.traps.map((t) => `<div class="sm-trap">${para(t)}</div>`).join('');
    if (body) out.push(`<div class="sm-sec s-${k}"><h3 class="sm-part">${title}</h3>${body}</div>`);
  }
  return out.join('');
}
