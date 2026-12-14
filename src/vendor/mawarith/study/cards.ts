// Builds study cards and quiz questions from the lesson markup — no hand-written duplicates of the booklet.
import { parseLesson, type Block, type Lesson } from '../content/parse';
import { LESSON_SOURCES } from '../content/lessons';
import type { Case, School } from '../engine/heirs';
import type { IraqiOptions } from '../engine/iraqi';

export type CardKind = 'table' | 'remember' | 'trap' | 'why' | 'masala';

export interface StudyCard {
  id: string;
  lesson: number;
  kind: CardKind;
  section: string;
  /** Same table → same group (used for quiz distractors). */
  group?: string;
  front: string;
  back: string;
  masala?: { school: School; case: Case; opts?: IraqiOptions; estate?: number; title: string };
}

/** FNV-1a, 32-bit → stable ids that survive re-ordering of the lesson file. */
export function hashId(...parts: (string | number)[]): string {
  let h = 0x811c9dc5;
  for (const ch of parts.join('␟')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

const strip = (s: string) => s.replace(/\*\*/g, '').replace(/\s*\[\+\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
const SKIP_HEAD = new Set(['القاسم', '#', 'الترتيب', 'الخطوة', 'الحالة']);
const badKey = (s: string) => !s || /^[\d.]+$/.test(s) || s.length < 2 || s === '—';

const blockText = (bs: Block[]): string =>
  bs.map((b) => (b.t === 'p' ? b.text : b.t === 'ul' ? b.items.map((i) => `• ${i}`).join('\n') : b.t === 'table' ? b.rows.map((r) => r.join(' — ')).join('\n') : '')).filter(Boolean).join('\n');

export function cardsForLesson(n: number, lesson: Lesson): StudyCard[] {
  const out: StudyCard[] = [];
  let section = lesson.title;
  const visit = (blocks: Block[]) => {
    for (const b of blocks) {
      if (b.t === 'h2') section = b.text;
      if (b.t === 'table') {
        if (b.head.length < 2 || SKIP_HEAD.has(strip(b.head[0]!))) continue;
        const group = hashId(n, 'g', section, b.head.join('|'));
        for (const r of b.rows) {
          const key = strip(r[0]!);
          if (badKey(key)) continue;
          for (let j = 1; j < b.head.length; j++) {
            const q = strip(b.head[j]!);
            const a = strip(r[j] ?? '');
            if (!a || a === '—' || !q) continue;
            out.push({ id: hashId(n, 't', key, q), lesson: n, kind: 'table', section, group, front: `${key} — ${q}؟`, back: a });
          }
        }
      }
      if (b.t === 'callout') {
        const text = strip(blockText(b.blocks));
        if (!text) continue;
        if (b.kind === 'remember') out.push({ id: hashId(n, 'r', text), lesson: n, kind: 'remember', section, front: `للحفظ: ما العبارة المختصرة في «${section}»؟`, back: text });
        if (b.kind === 'trap') out.push({ id: hashId(n, 'x', text), lesson: n, kind: 'trap', section, front: `فخ امتحاني في «${section}»: ما الذي يجب الانتباه إليه؟`, back: text });
        if (b.kind === 'why') out.push({ id: hashId(n, 'w', b.title, text), lesson: n, kind: 'why', section, front: b.title === 'لماذا؟' ? `لماذا؟ (${section})` : b.title, back: text });
        visit(b.blocks);
      }
      if (b.t === 'masala') {
        const s = { sunni: 'الفقه السني', jafari: 'الفقه الجعفري', iraqi: 'القانون العراقي' }[b.school];
        out.push({
          id: hashId(n, 'm', b.school, JSON.stringify(b.case), JSON.stringify(b.opts ?? {}), b.estate ?? 0),
          lesson: n, kind: 'masala', section,
          front: `${strip(b.title)}\nحلّها في ${s}: أصل المسألة وسهام كل وارث${b.estate ? ' ومبلغه' : ''}.`,
          back: '', masala: { school: b.school, case: b.case, opts: b.opts, estate: b.estate, title: b.title },
        });
      }
    }
  };
  visit(lesson.blocks);
  // de-duplicate (same masala or row can appear twice)
  const seen = new Set<string>();
  return out.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
}

let cache: StudyCard[] | undefined;
export function allCards(): StudyCard[] {
  if (!cache) {
    cache = Object.entries(LESSON_SOURCES)
      .sort(([a], [b]) => Number(a) - Number(b))
      .flatMap(([n, src]) => cardsForLesson(Number(n), parseLesson(src, `lesson ${n}`)));
  }
  return cache;
}
