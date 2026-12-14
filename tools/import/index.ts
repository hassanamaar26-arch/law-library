import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SUBJECTS } from './subjects';
import type { SubjectMeta } from './schema';
import { importShared, type Imported } from './shared';
import { importPenal } from './penal';
import { importMawarith, importUqud } from './vendored';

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
  for (const def of SUBJECTS) {
    const r = importSubject(def.id);
    const dir = join(out, def.id);
    mkdirSync(dir, { recursive: true });
    const write = (f: string, v: unknown) => writeFileSync(join(dir, f), JSON.stringify(v, null, 1) + '\n');
    write('lessons.json', r.lessons);
    // light index for the subject page (no lesson text)
    const cardsPer = new Map<number, number>();
    for (const c of r.cards) cardsPer.set(c.lesson, (cardsPer.get(c.lesson) ?? 0) + 1);
    write('index.json', r.lessons.map(({ html: _html, ...rest }) => ({ ...rest, cards: cardsPer.get(rest.n) ?? 0 })));
    write('questions.json', r.questions);
    write('cards.json', r.cards);
    write('extras.json', r.extras);
    for (const img of r.images) {
      const to = join(ROOT, 'public', img.to);
      mkdirSync(dirname(to), { recursive: true });
      cpSync(img.from, to);
    }
    metas.push({ ...def, credit: 'إعداد: محمد الزمو', source: source(def.id), counts: { lessons: r.lessons.length, questions: r.questions.length, cards: r.cards.length } });
  }
  writeFileSync(join(out, 'subjects.json'), JSON.stringify(metas, null, 1) + '\n');
  return metas;
}
