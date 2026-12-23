// Normalized content schema shared by the importer and the app.
export type Branch = 'الإجراءات' | 'القانون العام' | 'القانون الخاص' | 'المهنة';

export interface SubjectMeta {
  id: string;
  name: string;
  short: string;
  branch: Branch;
  law?: string;
  accent: string; // colour on the dark UI
  icon: string; // key of the icon set
  credit: string;
  source: string; // repo @ commit
  counts: { lessons: number; questions: number; cards: number; essays: number; wizari?: number };
}

export interface Lesson {
  id: string; // `${subject}:${n}`
  n: number;
  num: string; // «الدرس 5»
  title: string;
  meta: string;
  bab: string;
  fasl: string;
  pages: [number, number] | null;
  minutes: number;
  sections: string[];
  html: string;
}

export interface Question {
  id: string; // unique across the app
  lesson: number | null; // null = exam pool only
  chapter?: string;
  prompt: string;
  options: string[];
  answer: number; // index into options (app shuffles)
  explain: string;
  wizari?: true; // ministerial-style MCQ (sources/wizari), five options, catch-alls last
}

/** Essay-style question types of the written exam (Dec 2026): تعريف، تعداد، توضيح، تكلّم، ملء فراغ. */
export type EssayType = 'def' | 'enum' | 'explain' | 'compare' | 'discuss' | 'blank';
export interface Essay {
  id: string; // subject:lesson:key — key is fixed in the source, never reused
  lesson: number;
  type: EssayType;
  prompt: string;
  /** Model answer (plain text, lines separated by \n). */
  answer: string;
  /** enum: the items to list. */
  points?: string[];
  /** blank: the sentence with ____ for each gap, and the words that fill them, in order. */
  text?: string;
  blanks?: string[];
  /** Verbatim passages of the lesson the answer comes from (checked by the importer). */
  quotes: string[];
}

export type CardKind = 'trap' | 'mnem' | 'why' | 'table' | 'remember' | 'important' | 'example' | 'essay' | 'masala' | 'note';

export interface Card {
  id: string;
  lesson: number;
  kind: CardKind;
  front: string;
  back: string;
  /** mawarith: the problem is solved by the engine when shown (back is empty). */
  masala?: { school: string; case: Record<string, number>; opts?: unknown; title: string };
}

export interface SubjectContent {
  meta: SubjectMeta;
  lessons: Lesson[];
  questions: Question[];
  cards: Card[];
  extras: Record<string, unknown>;
  images: { from: string; to: string }[]; // absolute source path → path under public/
}
