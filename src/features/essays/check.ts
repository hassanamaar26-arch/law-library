// Automatic checks for the essay types that can be checked: ملء الفراغ (exact word) and التعداد
// (which listed points the student wrote). Everything else is self-assessed.
import { stem, normalize, tokens } from '../../lib/arabic';
import type { Essay, EssayType } from '../../data/content';

export const TYPE_LABEL: Record<EssayType, string> = { def: 'عرّف', enum: 'عدّد', explain: 'وضّح', compare: 'قارن بين', discuss: 'تكلّم عن', blank: 'املأ الفراغ' };
export const TYPE_NAME: Record<EssayType, string> = { def: 'التعاريف', enum: 'التعدادات', explain: 'التوضيح', compare: 'المقارنات', discuss: 'التكلّم', blank: 'ملء الفراغات' };

/** Words too common to tell two points apart. */
const COMMON = new Set(tokens('ان أن لا ما من في على الى إلى عن او أو مع هو هي كل بعض غير التي الذي يكون تكون كان'));
const keyWords = (s: string) => [...new Set(tokens(s).filter((w) => w.length >= 2 && !COMMON.has(w)))];
const word = (s: string) => stem(normalize(s).replace(/[^\p{L}\p{N}]+/gu, ''));

/** A filled blank is right when it is the same word, ignoring diacritics, hamza forms and «ال». */
export function checkBlank(typed: string, expected: string): boolean {
  const t = word(typed.trim());
  return t.length > 0 && t === word(expected);
}

/**
 * Which enumeration points the student covered. A point counts when one written line contains at
 * least half of the point's key words (and at least one). Each line covers one point at most.
 */
export function checkEnum(written: string, points: string[]): boolean[] {
  const lines = written.split(/\n|،|;|؛|-/).map((l) => new Set(keyWords(l))).filter((l) => l.size);
  const used = new Set<number>();
  return points.map((p) => {
    const k = keyWords(p);
    if (!k.length) return false;
    let best = -1;
    let bestScore = 0;
    lines.forEach((l, i) => {
      if (used.has(i)) return;
      const score = k.filter((w) => l.has(w)).length / k.length;
      if (score > bestScore) [best, bestScore] = [i, score];
    });
    if (best >= 0 && bestScore >= 0.5) {
      used.add(best);
      return true;
    }
    return false;
  });
}

export type Rating = 'knew' | 'partial' | 'no';
/** Suggested self-rating from an automatic check (the student may still change it). */
export const suggest = (hits: boolean[]): Rating => {
  const n = hits.filter(Boolean).length;
  return n === hits.length ? 'knew' : n * 2 >= hits.length ? 'partial' : 'no';
};
/** How a rating is stored as an attempt: «عرفته» is right; «نصّه» and «ما عرفته» go to the mistakes bank. */
export const ratingToAttempt = (r: Rating) => ({ chosen: r === 'knew' ? 0 : r === 'partial' ? 1 : 2, correct: r === 'knew' });

export const isEssayId = (id: string) => /^[a-z-]+:\d+:e\d+$/.test(id);
export type { Essay };
