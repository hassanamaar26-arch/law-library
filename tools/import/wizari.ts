// Ministerial-style MCQs (الأسئلة الوزارية التقويمية, Dec 2026) for the ministry-assessed subjects
// (uqud, uqubat). Authored in sources/wizari/<subject>.json; like the essays, every right answer must
// come from a verbatim passage of its lesson. Format of the ministry's model papers: a short stem
// ending with «:», five options أ–هـ, catch-alls («جميع ما ذكر» / «غير ما تم ذكره») last.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flat, grounded, words } from './essays';
import type { Lesson, Question } from './schema';
import { isCatchAll } from '../../src/lib/catchAll';

interface SourceItem { key: string; prompt: string; options: string[]; answer: number; quote: string; explain?: string }
interface SourceFile { subject: string; lessons: Record<string, SourceItem[]> }

export { isCatchAll };
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function checkWizari(src: SourceFile, lessons: Lesson[], subject: string): Question[] {
  if (src.subject !== subject) throw new Error(`wizari/${subject}.json: subject is «${src.subject}»`);
  const out: Question[] = [];
  for (const [n, items] of Object.entries(src.lessons)) {
    const lesson = lessons.find((l) => l.n === Number(n));
    if (!lesson) throw new Error(`${subject}: wizari for lesson ${n}, which does not exist`);
    const flatText = flat(plain(lesson.html));
    const keys = new Set<string>();
    for (const it of items) {
      const where = `${subject}:${n}:${it.key}`;
      if (!/^w\d+$/.test(it.key) || keys.has(it.key)) throw new Error(`${where}: key must be w<number> and unique in the lesson`);
      keys.add(it.key);
      if (!it.prompt?.trim()) throw new Error(`${where}: empty prompt`);
      if (!Array.isArray(it.options) || it.options.length !== 5) throw new Error(`${where}: needs exactly 5 options`);
      if (it.options.some((o) => !o.trim())) throw new Error(`${where}: empty option`);
      if (new Set(it.options.map(flat)).size !== 5) throw new Error(`${where}: repeated option`);
      if (!Number.isInteger(it.answer) || it.answer < 0 || it.answer > 4) throw new Error(`${where}: answer must be 0–4`);
      const firstCatch = it.options.findIndex(isCatchAll);
      if (firstCatch >= 0 && it.options.slice(firstCatch).some((o) => !isCatchAll(o))) throw new Error(`${where}: catch-all options must come last`);
      if (flat(it.quote ?? '').length < 12 || !flatText.includes(flat(it.quote))) throw new Error(`${where}: quote not found in the lesson text: «${(it.quote ?? '').slice(0, 80)}»`);
      const quoted = new Set(words(it.quote));
      const right = it.options[it.answer]!;
      const support = isCatchAll(right) ? it.options.filter((o) => !isCatchAll(o)) : [right];
      for (const o of support) if (grounded(o, quoted) < 0.75) throw new Error(`${where}: right option not supported by the quote: «${o}»`);
      out.push({ id: where, lesson: lesson.n, prompt: it.prompt.trim(), options: it.options.map((o) => o.trim()), answer: it.answer, explain: it.explain?.trim() || `من نص الدرس: «${it.quote.trim()}»`, wizari: true });
    }
  }
  return out;
}

export function loadWizari(root: string, subject: string, lessons: Lesson[]): Question[] {
  const f = join(root, 'sources', 'wizari', `${subject}.json`);
  if (!existsSync(f)) return [];
  return checkWizari(JSON.parse(readFileSync(f, 'utf8')) as SourceFile, lessons, subject);
}
