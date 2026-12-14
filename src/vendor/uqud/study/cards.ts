// Builds study cards from the lesson markup and the essay questions of the bank — no hand-written duplicates.
import { parseLesson, type Block, type Lesson } from '../content/parse';
import { LESSON_SOURCES } from '../content/lessons';
import { BANK } from '../content/bank';

export type CardKind = 'table' | 'remember' | 'trap' | 'important' | 'example' | 'essay';

export interface StudyCard {
  id: string;
  lesson: number;
  kind: CardKind;
  section: string;
  /** Same table → same group (used for quiz distractors). */
  group?: string;
  front: string;
  back: string;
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

export const strip = (s: string) => s.replace(/\*\*/g, '').replace(/\s*\[\+\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
const SKIP_HEAD = new Set(['#', 'الترتيب', 'الخطوة']);
const badKey = (s: string) => !s || /^[\d.]+$/.test(s) || s.length < 2 || s === '—';

const blockText = (bs: Block[]): string =>
  bs.map((b) => (b.t === 'p' ? b.text : b.t === 'ul' ? b.items.map((i) => `• ${i}`).join('\n') : b.t === 'table' ? b.rows.map((r) => r.join(' — ')).join('\n') : '')).filter(Boolean).join('\n');

export function cardsForLesson(n: number, lesson: Lesson): StudyCard[] {
  const out: StudyCard[] = [];
  let section = lesson.title;
  let sub = '';
  const visit = (blocks: Block[]) => {
    for (const b of blocks) {
      if (b.t === 'h2') { section = b.text; sub = ''; }
      if (b.t === 'h3') sub = b.text;
      if (b.t === 'table') {
        if (b.head.length < 2 || SKIP_HEAD.has(strip(b.head[0]!))) continue;
        const ctx = strip(sub || section);
        const group = hashId(n, 'g', section, sub, b.head.join('|'));
        for (const r of b.rows) {
          const key = strip(r[0]!);
          if (badKey(key) || r.slice(1).every((c) => /^\*\*.*\*\*$/.test(c) || !c)) continue;
          for (let j = 1; j < b.head.length; j++) {
            const q = strip(b.head[j]!);
            const a = strip(r[j] ?? '');
            if (!a || a === '—') continue;
            const generic = q === 'الحكم' || /^\d+$/.test(q);
            const front = generic ? `${ctx}: ${key}؟` : `${ctx} — ${key} — ${q}؟`;
            out.push({ id: hashId(n, 't', section, key, q), lesson: n, kind: 'table', section, group: `${group}|${q}`, front, back: a });
          }
        }
      }
      if (b.t === 'callout') {
        const text = strip(blockText(b.blocks));
        if (text) {
          const where = strip(sub || section);
          if (b.kind === 'remember') out.push({ id: hashId(n, 'r', text), lesson: n, kind: 'remember', section, front: `للحفظ (${where}): ما العبارة المختصرة؟`, back: text });
          if (b.kind === 'trap') out.push({ id: hashId(n, 'x', text), lesson: n, kind: 'trap', section, front: `فخ امتحاني في «${where}»: ما الذي يجب الانتباه إليه؟`, back: text });
          if (b.kind === 'example') {
            // «situation ← ruling» pieces, several per box separated by «·»
            for (const piece of text.split(/\s+·\s+|\n/)) {
              const k = piece.indexOf('←');
              if (k < 15) continue;
              const situation = piece.slice(0, k).trim(), ruling = piece.slice(k + 1).trim();
              if (ruling.length < 3) continue;
              out.push({ id: hashId(n, 'm', situation), lesson: n, kind: 'example', section, front: `${situation} — ما الحكم؟`, back: ruling.replace(/\s*←\s*/g, ' ← ') });
            }
          }
          if (b.kind === 'important') out.push({ id: hashId(n, 'i', text), lesson: n, kind: 'important', section, front: `قاعدة مهمة في «${where}»: ما هي؟`, back: text });
        }
        visit(b.blocks);
      }
    }
  };
  visit(lesson.blocks);
  const seen = new Set<string>();
  return out.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
}

let cache: StudyCard[] | undefined;
export function allCards(): StudyCard[] {
  if (!cache) {
    const fromLessons = Object.entries(LESSON_SOURCES)
      .sort(([a], [b]) => Number(a) - Number(b))
      .flatMap(([n, src]) => cardsForLesson(Number(n), parseLesson(src, `lesson ${n}`)));
    const essays: StudyCard[] = BANK.filter((q) => q.type === 'why').map((q) => ({
      id: `e${q.id}`, lesson: q.lesson, kind: 'essay', section: 'سؤال «لماذا»', front: q.prompt, back: q.explain,
    }));
    cache = [...fromLessons, ...essays];
  }
  return cache;
}
