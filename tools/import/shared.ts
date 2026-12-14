// The 9 subjects built by the shared build_data.py (window.LESSONS / CARDS / QUIZ / STORIES).
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Card, CardKind, Lesson, Question } from './schema';
import { hashId, loadGlobals, stripTags, uniqueIds } from './util';

/** A table as text: one line per row, cells joined by « — ». */
export const tableText = (inner: string) =>
  [...inner.matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
    .map((r) => [...r[1]!.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => stripTags(c[1]!)).filter(Boolean).join(' — '))
    .filter(Boolean)
    .join('\n');

/** Empty, or only a label ending with a colon («فخ امتحاني (…):»). */
export const isLabelOnly = (s: string) => !s.trim() || /^[^:\n]{0,50}:\s*$/.test(s.trim());

export interface Imported {
  lessons: Lesson[];
  questions: Question[];
  cards: Card[];
  extras: Record<string, unknown>;
  images: { from: string; to: string }[];
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

export function importShared(id: string, dir: string): Imported {
  const g = loadGlobals(...readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'sum-titles.js').map((f) => join(dir, f)));
  const imgDir = join(dir, 'img');
  const rewrite = (html: string) => html.replace(/(src=")img\//g, `$1img/${id}/`);

  const lessons: Lesson[] = (g.LESSONS as any[]).map((l) => ({
    id: `${id}:${l.n}`,
    n: l.n,
    num: String(l.num).trim(),
    title: String(l.name).trim(),
    meta: l.meta ?? '',
    bab: l.bab ?? '',
    fasl: l.fasl ?? '',
    pages: l.pages ?? null,
    minutes: l.mins,
    sections: l.secs ?? [],
    html: rewrite(l.html),
  }));

  const questions: Question[] = (g.QUIZ as any[]).map((q) => ({
    id: `${id}:${q.id}`,
    lesson: q.l,
    prompt: q.q,
    options: q.o,
    answer: 0, // the shared format stores the right option first
    explain: q.e ?? '',
  }));

  // The source builder emptied a few cards (qada: 12) whose box text starts with a quote.
  // Their text is still in the lesson: the n-th trap/mnem card of a lesson is its n-th trap/mnem box.
  const boxesOf = new Map<number, { own: string; next: string }[]>();
  for (const l of g.LESSONS as any[]) {
    const html = String(l.html);
    boxesOf.set(l.n, [...html.matchAll(/<div class="box (?:trap|mnem)">([\s\S]*?)<\/div>/g)].map((m) => {
      // what follows the box up to the next heading or box (paragraphs and/or a table)
      const after = html.slice(m.index! + m[0].length);
      const end = after.search(/<h[23][\s>]|<div class="box /);
      const chunk = end < 0 ? after : after.slice(0, end);
      const next = chunk
        .split(/(<div class="tw"><table>[\s\S]*?<\/table><\/div>)/)
        .map((part) => (part.startsWith('<div class="tw">') ? tableText(part) : stripTags(part)))
        .filter(Boolean)
        .join('\n');
      return { own: stripTags(m[1]!), next };
    }));
  }
  const seenInLesson = new Map<number, number>();
  const cards: Card[] = uniqueIds(
    (g.CARDS as any[]).map((c) => {
      let back = String(c.t);
      if (c.k === 'trap' || c.k === 'mnem') {
        const i = seenInLesson.get(c.l) ?? 0;
        seenInLesson.set(c.l, i + 1);
        // a box that holds only its label («فخ امتحاني (…):») introduces the content after it
        if (isLabelOnly(back)) {
          const box = boxesOf.get(c.l)?.[i];
          if (box) back = [box.own, box.next].filter(Boolean).join('\n');
        }
      }
      return { id: `${id}:c${hashId(c.l, c.k, c.h, c.t)}`, lesson: c.l, kind: c.k as CardKind, front: c.h, back };
    }),
  );

  const extras: Record<string, unknown> = {};
  if (Array.isArray(g.STORIES) && g.STORIES.length) {
    extras.stories = g.STORIES.map((s: any) => ({ lesson: s.l, title: s.t, text: s.x }));
  }
  const titlesFile = join(dir, 'sum-titles.js');
  if (existsSync(titlesFile)) {
    const t = loadGlobals(titlesFile).SUM_TITLES as string[];
    extras.summaryPages = t.map((title, i) => {
      const nn = String(i + 1).padStart(2, '0');
      return { n: i + 1, title, img: `img/${id}/sum/${nn}.webp`, thumb: `img/${id}/sum/${nn}t.webp` };
    });
  }
  const images = existsSync(imgDir)
    ? listFiles(imgDir).map((from) => ({ from, to: `img/${id}/${from.slice(imgDir.length + 1)}` }))
    : [];
  return { lessons, questions, cards, extras, images };
}
