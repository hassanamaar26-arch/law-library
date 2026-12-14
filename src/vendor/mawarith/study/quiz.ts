// Lesson check: multiple-choice questions built from the lesson's tables and solved masala.
import { solve } from '../engine/solve';
import { RESULT_LABEL_AR } from '../engine/heirs';
import type { StudyCard } from './cards';

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
  explain: string;
  lesson: number;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const KIND_AR = { adila: 'عادلة', awl: 'عائلة (عول)', radd: 'ردّية' } as const;

export function questionPool(lesson: number, cards: StudyCard[]): Question[] {
  const mine = cards.filter((c) => c.lesson === lesson);
  const out: Question[] = [];
  // table questions: distractors from the same column (same question text after the key)
  const tables = mine.filter((c) => c.kind === 'table');
  for (const c of tables) {
    const col = c.front.split(' — ').at(-1);
    const others = [...new Set(tables.filter((o) => o.id !== c.id && o.group === c.group && o.front.split(' — ').at(-1) === col && o.back !== c.back && o.back.length < 140).map((o) => o.back))];
    if (others.length < 2 || c.back.length >= 140) continue;
    const r = rng(parseInt(c.id, 36));
    const opts = shuffle([c.back, ...shuffle(others, r).slice(0, 3)], r);
    out.push({ id: `q${c.id}`, lesson, prompt: c.front, options: opts, correct: opts.indexOf(c.back), explain: c.back });
  }
  // masala questions: final أصل and type of the problem
  for (const c of mine.filter((m) => m.kind === 'masala')) {
    const m = c.masala!;
    let s;
    try { s = solve(m.case, m.school, m.opts); } catch { continue; }
    const r = rng(parseInt(c.id, 36));
    const right = s.finalAsl.toString();
    const cands = [s.baseAsl, s.aslAfter, s.finalAsl * 2n, s.finalAsl + 1n, s.finalAsl > 2n ? s.finalAsl - 1n : 12n, 24n, 6n, 12n].map(String);
    const wrong = [...new Set(cands.filter((x) => x !== right))];
    const opts = shuffle([right, ...shuffle(wrong, r).slice(0, 3)], r);
    out.push({ id: `a${c.id}`, lesson, prompt: `${m.title}: ما أصل المسألة بعد التصحيح؟`, options: opts, correct: opts.indexOf(right), explain: `أصل ${s.baseAsl}${s.kind !== 'adila' ? ` ثم ${s.aslAfter}` : ''}${s.finalAsl !== s.aslAfter ? ` ثم يُصحّح إلى ${s.finalAsl}` : ''}.` });
    if (m.school !== 'jafari' && !m.opts?.wajiba) {
      const k = KIND_AR[s.kind];
      const kopts = shuffle(Object.values(KIND_AR), r);
      out.push({ id: `k${c.id}`, lesson, prompt: `${m.title}: ما نوع المسألة؟`, options: kopts, correct: kopts.indexOf(k), explain: `المسألة ${k}.` });
    }
    const blocked = s.heirs.filter((h) => h.status === 'blocked');
    if (blocked.length) {
      const b = blocked[0]!;
      const heirsIn = s.heirs.filter((h) => h.count > 0).map((h) => RESULT_LABEL_AR[h.key]);
      if (heirsIn.length >= 3) {
        const right2 = RESULT_LABEL_AR[b.key];
        const o = shuffle([right2, ...shuffle(heirsIn.filter((x) => x !== right2), r).slice(0, 3)], r);
        out.push({ id: `b${c.id}`, lesson, prompt: `${m.title}: مَن المحجوب في هذه المسألة؟`, options: o, correct: o.indexOf(right2), explain: `${right2}: ${b.basis}` });
      }
    }
  }
  return out.filter((q) => q.correct >= 0 && new Set(q.options).size === q.options.length && q.options.length >= 3);
}

/** A 5-question check, mixing table and masala questions. */
export function lessonQuiz(lesson: number, cards: StudyCard[], seed: number, size = 5): Question[] {
  const pool = questionPool(lesson, cards);
  const r = rng(seed);
  const masala = shuffle(pool.filter((q) => !q.id.startsWith('q')), r);
  const tables = shuffle(pool.filter((q) => q.id.startsWith('q')), r);
  const pick = [...masala.slice(0, 2), ...tables.slice(0, size)].slice(0, size);
  while (pick.length < size && masala.length > pick.length) pick.push(masala[pick.length]!);
  return shuffle(pick, r);
}

export const PASS = 0.8;
