// Content access. subjects.json is tiny and bundled; everything else is a lazy chunk per subject.
import subjectsJson from '../../content/subjects.json';
import type { Lesson, Question, Card, SubjectMeta, Essay, EssayType } from '../../tools/import/schema';

export type { Lesson, Question, Card, SubjectMeta, Essay, EssayType };
export type LessonInfo = Omit<Lesson, 'html'> & { cards: number; questions: number; essays: number; wizari?: number };

export const SUBJECTS = subjectsJson as SubjectMeta[];
const byId = new Map(SUBJECTS.map((s) => [s.id, s]));
export const subjectById = (id: string) => byId.get(id);
export const branchOf = (id: string) => byId.get(id)?.branch;

type Loader = () => Promise<unknown>;
const glob = {
  index: import.meta.glob('../../content/*/index.json', { import: 'default' }) as Record<string, Loader>,
  lessons: import.meta.glob('../../content/*/lessons.json', { import: 'default' }) as Record<string, Loader>,
  questions: import.meta.glob('../../content/*/questions.json', { import: 'default' }) as Record<string, Loader>,
  cards: import.meta.glob('../../content/*/cards.json', { import: 'default' }) as Record<string, Loader>,
  extras: import.meta.glob('../../content/*/extras.json', { import: 'default' }) as Record<string, Loader>,
  essays: import.meta.glob('../../content/*/essays.json', { import: 'default' }) as Record<string, Loader>,
  summary: import.meta.glob('../../content/*/summary.json', { import: 'default' }) as Record<string, Loader>,
};
const cache = new Map<string, Promise<unknown>>();

function load<T>(kind: keyof typeof glob, id: string): Promise<T> {
  const key = `${kind}:${id}`;
  let p = cache.get(key);
  if (!p) {
    const loader = glob[kind][`../../content/${id}/${kind}.json`];
    p = loader ? loader() : Promise.reject(new Error(`unknown subject ${id}`));
    p.catch(() => cache.delete(key)); // allow a retry after a failed (offline) load
    cache.set(key, p);
  }
  return p as Promise<T>;
}

export const loadIndex = (id: string) => load<LessonInfo[]>('index', id);
export const loadLessons = (id: string) => load<Lesson[]>('lessons', id);
export const loadQuestions = (id: string) => load<Question[]>('questions', id);
export const loadCards = (id: string) => load<Card[]>('cards', id);
export const loadEssays = (id: string) => load<Essay[]>('essays', id);
export const loadSummary = (id: string) => load<import('../../tools/import/summary').LessonSummary[]>('summary', id);
export const loadExtras = (id: string) => load<Record<string, unknown>>('extras', id);

export interface FaslGroup { fasl: string; lessons: LessonInfo[] }
export interface BabGroup { bab: string; fasls: FaslGroup[] }

/** Consecutive lessons with the same باب (and inside it the same فصل) form one group. */
export function groupLessons(lessons: LessonInfo[]): BabGroup[] {
  const out: BabGroup[] = [];
  for (const l of lessons) {
    let b = out.at(-1);
    if (!b || b.bab !== l.bab) out.push((b = { bab: l.bab, fasls: [] }));
    let f = b.fasls.at(-1);
    if (!f || f.fasl !== l.fasl) b.fasls.push((f = { fasl: l.fasl, lessons: [] }));
    f.lessons.push(l);
  }
  return out;
}
