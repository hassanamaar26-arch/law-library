import { loadEssays } from './essays';
import { loadWizari } from './wizari';
import { summarize } from './summary';
import { assertSafeDeep } from './guard';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SUBJECTS } from './subjects';
import type { SubjectMeta } from './schema';
import { importShared, type Imported } from './shared';
import { importPenal } from './penal';
import { importMawarith, importUqud } from './vendored';
import { buildIndex, searchDocs } from './search';
import { linkCandidates } from './links';

export const ROOT = join(dirname(new URL(import.meta.url).pathname), '..', '..');

function source(id: string): string {
  if (id === 'uqud') return 'uqud-study @ a8cf617';
  if (id === 'mawarith') return 'mawarith-study @ 33fb220';
  return readFileSync(join(ROOT, 'sources', id, 'SOURCE'), 'utf8').trim().replace(' ', ' @ ');
}

export function importSubject(id: string): Imported {
  if (id === 'uqubat') return importPenal(id, join(ROOT, 'sources', id));
  if (id === 'uqud') return importUqud(id);
  if (id === 'mawarith') return importMawarith(id);
  return importShared(id, join(ROOT, 'sources', id));
}

export function runImport(): SubjectMeta[] {
  const out = join(ROOT, 'content');
  rmSync(out, { recursive: true, force: true });
  rmSync(join(ROOT, 'public', 'img'), { recursive: true, force: true });
  const metas: SubjectMeta[] = [];
  const allLessons: Record<string, import('./schema').Lesson[]> = {};
  for (const def of SUBJECTS) {
    const r = importSubject(def.id);
    const wizari = loadWizari(ROOT, def.id, r.lessons);
    r.questions = [...r.questions, ...wizari];
    allLessons[def.id] = r.lessons;
    const dir = join(out, def.id);
    mkdirSync(dir, { recursive: true });
    const write = (f: string, v: unknown) => writeFileSync(join(dir, f), JSON.stringify(v, null, 1) + '\n');
    assertSafeDeep(`${def.id}/lessons`, r.lessons);
    assertSafeDeep(`${def.id}/questions`, r.questions);
    assertSafeDeep(`${def.id}/cards`, r.cards);
    assertSafeDeep(`${def.id}/extras`, r.extras);
    const essays = loadEssays(ROOT, def.id, r.lessons);
    write('lessons.json', r.lessons);
    // light index for the subject page (no lesson text)
    const cardsPer = new Map<number, number>();
    for (const c of r.cards) cardsPer.set(c.lesson, (cardsPer.get(c.lesson) ?? 0) + 1);
    const qsPer = new Map<number, number>();
    for (const q of r.questions) if (q.lesson !== null) qsPer.set(q.lesson, (qsPer.get(q.lesson) ?? 0) + 1);
    const esPer = new Map<number, number>();
    for (const e of essays) esPer.set(e.lesson, (esPer.get(e.lesson) ?? 0) + 1);
    write('index.json', r.lessons.map(({ html: _html, ...rest }) => ({ ...rest, cards: cardsPer.get(rest.n) ?? 0, questions: qsPer.get(rest.n) ?? 0, essays: esPer.get(rest.n) ?? 0, ...(wizari.length ? { wizari: wizari.filter((q) => q.lesson === rest.n).length } : {}) })));
    write('essays.json', essays);
    const summary = r.lessons.map(summarize);
    assertSafeDeep(`${def.id}/summary`, summary);
    write('summary.json', summary);
    write('questions.json', r.questions);
    write('cards.json', r.cards);
    write('extras.json', r.extras);
    writeFileSync(join(dir, 'search.json'), buildIndex(searchDocs(def.id, r.lessons, r.questions, r.cards)));
    for (const img of r.images) {
      const to = join(ROOT, 'public', img.to);
      mkdirSync(dirname(to), { recursive: true });
      cpSync(img.from, to);
    }
    metas.push({ ...def, credit: 'إعداد: محمد الزمو', source: source(def.id), counts: { lessons: r.lessons.length, questions: r.questions.length, cards: r.cards.length, essays: essays.length, ...(wizari.length ? { wizari: wizari.length } : {}) } });
  }
  writeFileSync(join(out, 'subjects.json'), JSON.stringify(metas, null, 1) + '\n');
  // cross-subject links: candidates for review, and the reviewed ones that ship
  writeFileSync(join(out, 'links.candidates.json'), JSON.stringify(linkCandidates(allLessons), null, 1) + '\n');
  const title = (id: string) => {
    const [s, n] = id.split(':');
    const l = allLessons[s!]?.find((x) => x.n === Number(n));
    if (!l) throw new Error(`link to a missing lesson ${id}`);
    return `${l.num}: ${l.title}`;
  };
  const reviewed = JSON.parse(readFileSync(join(ROOT, 'tools/import/links.reviewed.json'), 'utf8')) as { from: string; to: string; why: string }[];
  writeFileSync(join(out, 'links.json'), JSON.stringify(reviewed.map((l) => ({ ...l, fromTitle: title(l.from), toTitle: title(l.to) })), null, 1) + '\n');
  return metas;
}
