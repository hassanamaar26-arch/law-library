// Pure helpers of the lesson reader (tested).
export const COMPLETE_AT = 95;

export type Segment = { kind: 'html'; html: string } | { kind: 'masala'; title: string; data: MasalaData };
export interface MasalaData { school: 'sunni' | 'jafari' | 'iraqi'; case: Record<string, number>; opts?: unknown; estate?: number; stage?: 'base' | 'pre' | 'final' }

const unescapeAttr = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Splits lesson HTML around mawarith «مسألة» figures, which are drawn by the engine. */
export function splitLessonHtml(html: string): Segment[] {
  const out: Segment[] = [];
  const re = /<figure class="masala" data-masala="([^"]*)"><figcaption>مسألة: ([\s\S]*?)<\/figcaption><\/figure>/g;
  let last = 0;
  for (const m of html.matchAll(re)) {
    if (m.index! > last) out.push({ kind: 'html', html: html.slice(last, m.index) });
    out.push({ kind: 'masala', title: unescapeAttr(m[2]!), data: JSON.parse(unescapeAttr(m[1]!)) as MasalaData });
    last = m.index! + m[0].length;
  }
  if (last < html.length) out.push({ kind: 'html', html: html.slice(last) });
  return out;
}

/** Percent of the lesson scrolled past (0–100). */
export function readPercent(scrollY: number, docHeight: number, viewHeight: number): number {
  const max = docHeight - viewHeight;
  if (max <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((100 * scrollY) / max)));
}

/** Where to bring the reader back to, if anywhere. */
export const resumeTarget = (readPct: number): number | null => (readPct > 3 && readPct < COMPLETE_AT ? readPct : null);
