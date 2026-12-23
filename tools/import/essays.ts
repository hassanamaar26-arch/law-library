// Essay questions (written exam, Dec 2026) are authored in sources/essays/<subject>.json and checked
// here against the lesson text, so no model answer can say something the lesson does not.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalize, tokens } from '../../src/lib/arabic';
import type { Essay, EssayType, Lesson } from './schema';

export const ESSAY_TYPES: EssayType[] = ['def', 'enum', 'explain', 'compare', 'discuss', 'blank'];

interface SourceItem { key: string; type: EssayType; prompt: string; answer?: string; points?: string[]; text?: string; blanks?: string[]; quotes: string[] }
interface SourceFile { subject: string; lessons: Record<string, SourceItem[]> }

/** Letters and digits only, normalized (no diacritics, unified alef/ya/ta), for "is this passage in the lesson". */
export const flat = (s: string) => normalize(s).replace(/[^\p{L}\p{N}]+/gu, '');
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/**
 * Function words carry no legal content, and the lessons say many of them in Iraqi dialect while
 * exam answers are formal (اللي/الذي، ما/لا، يكدر/يستطيع، بيه/به). They are not counted.
 */
const FUNCTION_WORDS = new Set(
  tokens(
    'الذي التي الذين اللواتي اللي ان أن إن لا ليس ليست لم لن ما مو هو هي هم هذا هذه ذلك تلك هنا هناك كان كانت يكون تكون يكونان صار صارت يصير تصير ' +
      'جان جانت قد لقد فقط بس حين حينما عندما لما اذا إذا ثم او أو بل لكن لكنه بعد قبل عند عن على الى إلى في من مع كل بعض غير سوى أي ايضا أيضاً ' +
      'يستطيع تستطيع يكدر تكدر يلزم لازم يجب يمكن له لها لهم به بها بيه بيها فيه فيها منه منها عليه عليها اليه إليه إليها وهو وهي كما مثل نفس ذات ' +
      'وفق حسب لأن لان كي حتى بين يعني أي اي فلا ولا فما وما وإذا وإن فإن فإذا هذان هاتان التي',
  ),
);
/** Content words (stems of 3+ letters, function words left out) of a text. */
// The search stemmer keeps a joined «و» (ومحكمة ≠ محكمة); for this check «و» + word counts as the word.
export const words = (s: string) =>
  tokens(s)
    .map((w) => (w.startsWith('و') && w.length >= 4 ? w.slice(1) : w))
    .filter((w) => w.length >= 3 && !FUNCTION_WORDS.has(w));

/** Share of the content words of `text` that occur in the lesson (0–1). */
export function grounded(text: string, lessonWords: Set<string>): number {
  const ws = words(text);
  if (!ws.length) return 1;
  return ws.filter((w) => lessonWords.has(w)).length / ws.length;
}

/** Throws with a precise message for the first problem in an essay source; returns the essays. */
export function checkEssays(src: SourceFile, lessons: Lesson[], subject: string): Essay[] {
  if (src.subject !== subject) throw new Error(`essays/${subject}.json: subject is «${src.subject}»`);
  const out: Essay[] = [];
  for (const [n, items] of Object.entries(src.lessons)) {
    const lesson = lessons.find((l) => l.n === Number(n));
    if (!lesson) throw new Error(`${subject}: essays for lesson ${n}, which does not exist`);
    const text = plain(lesson.html);
    const flatText = flat(text);
    const lessonWords = new Set(words(text));
    const keys = new Set<string>();
    for (const it of items) {
      const where = `${subject}:${n}:${it.key}`;
      if (!/^e\d+$/.test(it.key) || keys.has(it.key)) throw new Error(`${where}: key must be e<number> and unique in the lesson`);
      keys.add(it.key);
      if (!ESSAY_TYPES.includes(it.type)) throw new Error(`${where}: unknown type ${it.type}`);
      if (!it.prompt?.trim()) throw new Error(`${where}: empty prompt`);
      if (!it.quotes?.length) throw new Error(`${where}: no quotes from the lesson`);
      for (const q of it.quotes) if (flat(q).length < 12 || !flatText.includes(flat(q))) throw new Error(`${where}: quote not found in the lesson text: «${q.slice(0, 80)}»`);
      const quoted = new Set(words(it.quotes.join(' ')));
      let answer = it.answer?.trim() ?? '';
      if (it.type === 'enum') {
        if (!it.points || it.points.length < 2) throw new Error(`${where}: an enumeration needs at least 2 points`);
        for (const p of it.points) if (grounded(p, quoted) < 0.75) throw new Error(`${where}: point not supported by its quotes: «${p}»`);
        if (!answer) answer = it.points.map((p, i) => `${i + 1}. ${p}`).join('\n');
      }
      if (it.type === 'blank') {
        const gaps = (it.text?.match(/_{3,}/g) ?? []).length;
        if (!it.text || !it.blanks?.length || gaps !== it.blanks.length) throw new Error(`${where}: blank text needs one ____ per word in blanks`);
        let filled = it.text;
        for (const b of it.blanks) filled = filled.replace(/_{3,}/, b);
        if (!flatText.includes(flat(filled))) throw new Error(`${where}: the filled sentence is not in the lesson: «${filled.slice(0, 90)}»`);
        if (!answer) answer = filled;
      }
      if (!answer) throw new Error(`${where}: empty answer`);
      if (grounded(answer, quoted) < 0.8) throw new Error(`${where}: answer has words that are not in its quotes (${Math.round(100 * grounded(answer, quoted))}%)`);
      out.push({
        id: where, lesson: lesson.n, type: it.type, prompt: it.prompt.trim(), answer, quotes: it.quotes,
        ...(it.points ? { points: it.points } : {}), ...(it.text ? { text: it.text, blanks: it.blanks } : {}),
      });
      if (lessonWords.size === 0) throw new Error(`${where}: lesson has no text`);
    }
  }
  return out;
}

export function loadEssays(root: string, subject: string, lessons: Lesson[]): Essay[] {
  const f = join(root, 'sources', 'essays', `${subject}.json`);
  if (!existsSync(f)) return [];
  return checkEssays(JSON.parse(readFileSync(f, 'utf8')) as SourceFile, lessons, subject);
}
