import { loadEssays } from './essays';
import { loadWizari } from './wizari';
// Verifies content/ against the original sources, counted independently of the importer.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import type { Card, Lesson, Question, SubjectMeta } from './schema';

const ROOT = join(__dirname, '..', '..');
const read = <T,>(p: string): T => JSON.parse(readFileSync(join(ROOT, p), 'utf8')) as T;
const subjects = read<SubjectMeta[]>('content/subjects.json');
const data = Object.fromEntries(
  subjects.map((s) => [s.id, {
    lessons: read<Lesson[]>(`content/${s.id}/lessons.json`),
    questions: read<Question[]>(`content/${s.id}/questions.json`),
    cards: read<Card[]>(`content/${s.id}/cards.json`),
    extras: read<Record<string, any>>(`content/${s.id}/extras.json`),
  }]),
);
const globalsOf = (dir: string) => {
  const window: Record<string, any> = {};
  const ctx = vm.createContext({ window });
  for (const f of readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.js') && f !== 'sum-titles.js')) {
    vm.runInContext(readFileSync(join(ROOT, dir, f), 'utf8'), ctx);
  }
  return window;
};
const SHARED = ['ithbat', 'murafaat', 'usul', 'qada', 'umada', 'sharikat', 'muhamat', 'dawli', 'mahkama', 'bahth'];

describe('content import', () => {
  it('has the 13 subjects, in home-screen order', () => {
    expect(subjects.map((s) => s.id)).toEqual([...SHARED, 'uqubat', 'uqud', 'mawarith']);
    expect(subjects).toHaveLength(13);
  });

  it('umada (منهج لجنة العمداء, added Dec 2026): 26 lessons, 242 questions, 196 cards, 24 summary pictures', () => {
    const uc = subjects.find((s) => s.id === 'umada')!.counts;
    expect(uc).toMatchObject({ lessons: 26, cards: 196 });
    // 242 practice questions from the source app, plus the ministerial MCQs (M15).
    expect(uc.questions - (uc.wizari ?? 0)).toBe(242);
    const pics = data.umada!.lessons.flatMap((l) => [...l.html.matchAll(/src="(img\/umada\/[^"]+)"/g)].map((m) => m[1]));
    expect(new Set(pics).size).toBe(24);
  });

  it('subjects.json counts match the files', () => {
    for (const s of subjects) {
      const d = data[s.id]!;
      expect(s.counts, s.id).toEqual({ lessons: d.lessons.length, questions: d.questions.length, cards: d.cards.length, essays: read<unknown[]>(`content/${s.id}/essays.json`).length, ...(s.counts.wizari ? { wizari: d.questions.filter((q) => q.wizari).length } : {}) });
    }
  });

  it('ministerial (وزاري) MCQs equal a fresh check of sources/wizari (right answers grounded in lesson text, 5 options)', () => {
    for (const s of subjects) {
      const fromSource = loadWizari(ROOT, s.id, data[s.id]!.lessons);
      expect(data[s.id]!.questions.filter((q) => q.wizari), s.id).toEqual(fromSource);
      for (const q of fromSource) expect(q.id.startsWith(`${s.id}:${q.lesson}:w`) && q.options.length === 5).toBe(true);
    }
    const WIZARI: Record<string, number> = { uqud: 1291, uqubat: 788, ithbat: 710, murafaat: 1211, usul: 1109, qada: 978, umada: 567, sharikat: 541, muhamat: 614, dawli: 767, mahkama: 491, bahth: 488, mawarith: 467 };
    for (const [id, n] of Object.entries(WIZARI)) expect(data[id]!.questions.filter((q) => q.wizari), id).toHaveLength(n);
  });

  it('essay questions equal a fresh check of sources/essays against the lessons (answers grounded in lesson text)', () => {
    for (const s of subjects) {
      const fromSource = loadEssays(ROOT, s.id, data[s.id]!.lessons);
      expect(read(`content/${s.id}/essays.json`), s.id).toEqual(fromSource);
      for (const e of fromSource) expect(e.id.startsWith(`${s.id}:${e.lesson}:e`)).toBe(true);
    }
    const ESSAYS: Record<string, number> = { ithbat: 168, dawli: 236, bahth: 145, uqubat: 175, mawarith: 110, uqud: 231, muhamat: 167, sharikat: 183, mahkama: 168, usul: 373, umada: 224, qada: 374, murafaat: 409 };
    for (const [id, n] of Object.entries(ESSAYS)) expect(read<unknown[]>(`content/${id}/essays.json`), id).toHaveLength(n);
    // every compare question is phrased as one (the exam's «قارن بين»)
    for (const s of subjects) for (const e of read<{ type: string; prompt: string }[]>(`content/${s.id}/essays.json`)) if (e.type === 'compare') expect(e.prompt.startsWith('قارن بين'), e.prompt).toBe(true);
  });

  it.each(SHARED)('%s: counts and lesson text equal the source app', (id) => {
    const g = globalsOf(`sources/${id}`);
    const d = data[id]!;
    expect(d.lessons).toHaveLength(g.LESSONS.length);
    const quiz = d.questions.filter((q) => !q.wizari); // ministerial MCQs (M15) are checked separately
    expect(quiz).toHaveLength(g.QUIZ.length);
    expect(d.cards).toHaveLength(g.CARDS.length);
    g.LESSONS.forEach((src: any, i: number) => {
      expect(d.lessons[i]!.html).toBe(src.html.replace(/(src=")img\//g, `$1img/${id}/`));
    });
    // cards keep the source text; the few the source left empty are refilled from their own box
    g.CARDS.forEach((src: any, i: number) => {
      const c = d.cards[i]!;
      expect([c.lesson, c.kind, c.front]).toEqual([src.l, src.k, src.h]);
      if (!/^[^:\n]{0,50}:\s*$/.test(src.t.trim()) && src.t.trim()) expect(c.back).toBe(src.t);
      else expect(c.back.length, `${c.id} recovered`).toBeGreaterThan(src.t.trim().length);
    });
    g.QUIZ.forEach((src: any, i: number) => {
      const q = quiz[i]!;
      expect(q.prompt).toBe(src.q);
      expect(q.options[q.answer]).toBe(src.o[0]); // right answer stays right
    });
  });

  it('uqubat: lessons, questions (lesson + exam pool), cards and cases equal the source', () => {
    const D = globalsOf('sources/uqubat').APP_DATA;
    const ls = D.chapters.flatMap((c: any) => c.lessons);
    const d = data.uqubat!;
    expect(d.lessons).toHaveLength(ls.length);
    expect(d.questions.filter((q) => !q.wizari)).toHaveLength(ls.reduce((n: number, l: any) => n + l.quiz.length, 0) + D.exampool.length);
    expect(d.cards).toHaveLength(ls.reduce((n: number, l: any) => n + l.cards.length, 0));
    expect(d.extras.cases).toHaveLength(ls.reduce((n: number, l: any) => n + (l.cases?.length ?? 0), 0));
    const srcQ = ls.flatMap((l: any) => l.quiz);
    for (const s of srcQ) {
      const q = d.questions.find((x) => x.id === `uqubat:${s.id}`)!;
      expect(q.options[q.answer]).toBe(s.o[s.a]);
    }
  });

  it('uqud: 49 lessons, every booklet MCQ kept with its right answer, every essay question kept as a card', () => {
    const bank = read<any[]>('src/vendor/uqud/content/bank.json');
    const d = data.uqud!;
    expect(d.lessons.map((l) => l.n)).toEqual(Array.from({ length: 49 }, (_, i) => i + 1));
    for (const b of bank.filter((x) => x.type === 'mcq')) {
      const q = d.questions.find((x) => x.id === `uqud:b${b.id}`);
      expect(q, `bank ${b.id}`).toBeDefined();
      expect(q!.options[q!.answer]).toBe(b.options[b.correct]);
    }
    expect(d.cards.filter((c) => c.kind === 'essay').length).toBe(bank.filter((x) => x.type !== 'mcq').length);
    expect(d.extras.whichContract.length).toBeGreaterThan(0);
  });

  it('mawarith: 20 lessons and every :::masala block kept', () => {
    const dir = join(ROOT, 'src/vendor/mawarith/content/lessons');
    const srcMasala = readdirSync(dir).reduce((n, f) => n + (readFileSync(join(dir, f), 'utf8').match(/^:::masala/gm)?.length ?? 0), 0);
    const d = data.mawarith!;
    expect(d.lessons).toHaveLength(20);
    const outMasala = d.lessons.reduce((n, l) => n + (l.html.match(/class="masala"/g)?.length ?? 0), 0);
    expect(outMasala).toBe(srcMasala);
    expect(srcMasala).toBeGreaterThan(0);
  });

  it('index.json is lessons.json without the text, plus each lesson\'s card and question counts', () => {
    for (const s of subjects) {
      const idx = read<(Omit<Lesson, 'html'> & { cards: number; questions: number; essays: number; wizari?: number })[]>(`content/${s.id}/index.json`);
      const { cards, questions } = data[s.id]!;
      expect(idx).toEqual(data[s.id]!.lessons.map(({ html: _h, ...rest }) => ({ ...rest, cards: cards.filter((c) => c.lesson === rest.n).length, questions: questions.filter((q) => q.lesson === rest.n).length, essays: read<{ lesson: number }[]>(`content/${s.id}/essays.json`).filter((e) => e.lesson === rest.n).length, ...(s.counts.wizari ? { wizari: questions.filter((q) => q.wizari && q.lesson === rest.n).length } : {}) })));
      expect(idx.reduce((n, l) => n + l.cards, 0)).toBe(cards.length);
      expect(idx.reduce((n, l) => n + l.questions, 0)).toBe(questions.filter((q) => q.lesson !== null).length);
    }
  });

  it('lessons without questions are known (guided mode passes them by reading)', () => {
    const none = subjects.flatMap((s) => read<{ id: string; questions: number }[]>(`content/${s.id}/index.json`).filter((l) => !l.questions).map((l) => l.id));
    expect(none).toEqual(['qada:36', 'qada:37', 'qada:38', 'qada:39', 'qada:40', 'qada:41', 'umada:25', 'umada:26']);
  });

  it('ids are unique across the whole app', () => {
    for (const kind of ['lessons', 'questions', 'cards'] as const) {
      const ids = Object.values(data).flatMap((d) => d[kind].map((x) => x.id));
      expect(new Set(ids).size, kind).toBe(ids.length);
    }
  });

  it.each(subjects.map((s) => s.id))('%s: every lesson, question and card is valid', (id) => {
    const d = data[id]!;
    const ns = new Set(d.lessons.map((l) => l.n));
    d.lessons.forEach((l, i) => {
      expect(l.id).toBe(`${id}:${l.n}`);
      if (i > 0) expect(l.n).toBeGreaterThan(d.lessons[i - 1]!.n);
      expect(l.title.trim(), l.id).not.toBe('');
      const text = l.html.replace(/<[^>]+>/g, ' ').trim();
      if (!/class="sum"/.test(l.html)) expect(text.length, `${l.id} text`).toBeGreaterThan(200);
      expect(/\|\s*-{3}/.test(l.html), `${l.id} has a raw markdown table`).toBe(false);
      expect(l.sections.length, `${l.id} sections`).toBe(l.html.match(/<h2[\s>]/g)?.length ?? 0);
      for (const m of l.html.matchAll(/src="([^"]+)"/g)) expect(existsSync(join(ROOT, 'public', m[1]!)), m[1]).toBe(true);
    });
    for (const q of d.questions) {
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(3);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
      expect(q.options.every((o) => o.trim() !== ''), q.id).toBe(true);
      expect(q.answer >= 0 && q.answer < q.options.length, q.id).toBe(true);
      expect(q.prompt.trim(), q.id).not.toBe('');
      if (q.lesson === null) expect(id).toBe('uqubat');
      else expect(ns.has(q.lesson), q.id).toBe(true);
    }
    for (const c of d.cards) {
      expect(ns.has(c.lesson), c.id).toBe(true);
      expect(c.front.trim(), c.id).not.toBe('');
      if (c.kind === 'masala') expect(c.masala?.case, c.id).toBeDefined();
      else expect(/^[^:\n]{0,50}:\s*$/.test(c.back.trim()) || !c.back.trim(), `${c.id} has only a label`).toBe(false);
    }
  });

  it('every reviewed cross-subject link joins two existing lessons of different subjects, once', () => {
    const links = read<{ from: string; to: string; why: string }[]>('content/links.json');
    expect(links.length).toBeGreaterThan(0);
    const ids = new Set(Object.values(data).flatMap((d) => d.lessons.map((l) => l.id)));
    for (const l of links) {
      expect(ids.has(l.from), l.from).toBe(true);
      expect(ids.has(l.to), l.to).toBe(true);
      expect(l.from.split(':')[0]).not.toBe(l.to.split(':')[0]);
      expect(l.why.trim()).not.toBe('');
    }
    expect(new Set(links.map((l) => `${l.from}>${l.to}`)).size).toBe(links.length);
  });

  it('infographic pages exist on disk', () => {
    const pages = data.sharikat!.extras.summaryPages as { img: string; thumb: string }[];
    expect(pages).toHaveLength(15);
    for (const p of pages) {
      expect(existsSync(join(ROOT, 'public', p.img)), p.img).toBe(true);
      expect(existsSync(join(ROOT, 'public', p.thumb)), p.thumb).toBe(true);
    }
  });
});
