// Tiny parser for the lesson markup (no dependency). Format:
//   # عنوان الدرس          > وصف قصير
//   ## عنوان قسم           ### عنوان فرعي
//   فقرة عادية              - نقطة
//   | جدول | ... |  (first row = header)
//   :::kind [عنوان]  ...  :::      kind ∈ CALLOUT_KINDS
//   :::masala sunni {"wife":1,"mother":1} | عنوان     (one line, rendered by the engine)
//   inline: **غامق**  [+] = إضافة

import type { Case, School } from '../engine/heirs';
import type { IraqiOptions } from '../engine/iraqi';

export const CALLOUT_KINDS = {
  think: 'فكّر فيها هكذا',
  trap: 'فخ امتحاني',
  important: 'مهم',
  remember: 'للحفظ',
  example: 'مثال تطبيقي',
  review: 'ملاحظة للمراجعة',
  link: 'ربط',
  why: 'لماذا؟',
  full: 'مثال متكامل',
  map: 'خريطة ذاكرة الدرس',
  note: 'ملاحظة',
} as const;
export type CalloutKind = keyof typeof CALLOUT_KINDS;

export type Block =
  | { t: 'h2'; text: string; id: string }
  | { t: 'h3'; text: string }
  | { t: 'p'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'callout'; kind: CalloutKind; title: string; blocks: Block[] }
  | { t: 'masala'; school: School; case: Case; opts?: IraqiOptions; estate?: number; stage?: Stage; title: string };

/** base = قبل العول/الرد/التصحيح، pre = بعد العول/الرد وقبل التصحيح، final (default). */
export type Stage = 'base' | 'pre' | 'final';

export interface Lesson {
  title: string;
  subtitle: string;
  blocks: Block[];
}

export class LessonParseError extends Error {}

export function parseLesson(src: string, name = 'lesson'): Lesson {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  let title = '';
  let subtitle = '';
  let i = 0;
  const fail = (msg: string): never => { throw new LessonParseError(`${name}:${i + 1}: ${msg}`); };

  function parseBlocks(stopAtFence: boolean): Block[] {
    const out: Block[] = [];
    let h2n = 0;
    while (i < lines.length) {
      const raw = lines[i]!;
      const line = raw.trim();
      if (!line) { i++; continue; }
      if (line === ':::') {
        if (!stopAtFence) fail('unexpected closing :::');
        i++;
        return out;
      }
      if (line.startsWith(':::masala')) {
        const m = /^:::masala\s+(sunni|jafari|iraqi)\s+(\{.*\})\s*\|\s*(.+)$/.exec(line);
        if (!m) fail('bad :::masala line');
        let obj: Record<string, unknown> = {};
        try { obj = JSON.parse(m![2]!); } catch { fail('bad JSON in :::masala'); }
        const { _estate, _opts, _stage, ...c } = obj as { _estate?: number; _opts?: IraqiOptions; _stage?: Stage } & Case;
        if (_stage && !['base', 'pre', 'final'].includes(_stage)) fail('bad _stage');
        out.push({ t: 'masala', school: m![1] as School, case: c as Case, opts: _opts, estate: _estate, stage: _stage, title: m![3]!.trim() });
        i++;
        continue;
      }
      if (line.startsWith(':::')) {
        const m = /^:::(\w+)\s*(.*)$/.exec(line)!;
        const kind = m[1] as CalloutKind;
        if (!(kind in CALLOUT_KINDS)) fail(`unknown callout ${kind}`);
        i++;
        const blocks = parseBlocks(true);
        out.push({ t: 'callout', kind, title: m[2]!.trim() || CALLOUT_KINDS[kind], blocks });
        continue;
      }
      if (line.startsWith('# ') && !stopAtFence) { title = line.slice(2).trim(); i++; continue; }
      if (line.startsWith('> ') && !stopAtFence) { subtitle = line.slice(2).trim(); i++; continue; }
      if (line.startsWith('## ')) { out.push({ t: 'h2', text: line.slice(3).trim(), id: `s${++h2n}` }); i++; continue; }
      if (line.startsWith('### ')) { out.push({ t: 'h3', text: line.slice(4).trim() }); i++; continue; }
      if (line.startsWith('- ')) {
        const items: string[] = [];
        while (i < lines.length && lines[i]!.trim().startsWith('- ')) { items.push(lines[i]!.trim().slice(2).trim()); i++; }
        out.push({ t: 'ul', items });
        continue;
      }
      if (line.startsWith('|')) {
        const rows: string[][] = [];
        while (i < lines.length && lines[i]!.trim().startsWith('|')) {
          rows.push(lines[i]!.trim().replace(/^\||\|$/g, '').split('|').map((s) => s.trim()));
          i++;
        }
        const [head, ...body] = rows;
        if (body.some((r) => r.length !== head!.length)) fail('table row has a different column count');
        out.push({ t: 'table', head: head!, rows: body });
        continue;
      }
      // paragraph: consecutive plain lines
      const para: string[] = [];
      while (i < lines.length) {
        const l = lines[i]!.trim();
        if (!l || /^(#|>|-\s|\||:::)/.test(l)) break;
        para.push(l);
        i++;
      }
      out.push({ t: 'p', text: para.join(' ') });
    }
    if (stopAtFence) fail('callout not closed with :::');
    return out;
  }

  const blocks = parseBlocks(false);
  if (!title) throw new LessonParseError(`${name}: missing # title`);
  return { title, subtitle, blocks };
}

export type Inline = { t: 'text'; s: string } | { t: 'bold'; s: string } | { t: 'frac'; n: string; d: string } | { t: 'extra' };

/** Splits inline text into tokens; fractions like 1/6 become isolated tokens so RTL never reorders them. */
export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\[\+\]|(\d+)\/(\d+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: 'text', s: s.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'bold', s: m[1] });
    else if (m[0] === '[+]') out.push({ t: 'extra' });
    else out.push({ t: 'frac', n: m[2]!, d: m[3]! });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ t: 'text', s: s.slice(last) });
  return out;
}
