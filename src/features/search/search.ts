import MiniSearch from 'minisearch';
import { SEARCH_OPTIONS, type SearchDoc } from '../../../tools/import/search';
import { SUBJECTS } from '../../data/content';
import { tokens } from '../../lib/arabic';

export interface Hit { subject: string; kind: SearchDoc['kind']; ref: string; lesson: number | null; sec: number; title: string; pre: string; score: number }
export interface Results { lessons: Hit[]; questions: Hit[]; cards: Hit[]; missing?: string[] }

const LIMITS = { L: 30, Q: 20, C: 20 };

/** `fetchJson(id)` returns the serialised index of a subject (fetch in the app, fs in tests). */
export function createEngine(fetchJson: (id: string) => Promise<string>) {
  const cache = new Map<string, Promise<MiniSearch<SearchDoc>>>();
  const load = (id: string) => {
    let p = cache.get(id);
    if (!p) {
      p = fetchJson(id).then((json) => MiniSearch.loadJSON<SearchDoc>(json, SEARCH_OPTIONS));
      p.catch(() => cache.delete(id));
      cache.set(id, p);
    }
    return p;
  };
  return {
    /** Starts loading all indexes (called when the search screen opens). */
    warm: () => Promise.allSettled(SUBJECTS.map((s) => load(s.id))),
    async search(query: string, subjects = SUBJECTS.map((s) => s.id)): Promise<Results> {
      const terms = tokens(query).filter((t) => t.length >= 2 || /\d/.test(t));
      const out: Results = { lessons: [], questions: [], cards: [] };
      if (!terms.length) return out;
      const q = terms.join(' ');
      const all: Hit[] = [];
      const settled = await Promise.allSettled(
        subjects.map(async (id) => {
          const ms = await load(id); // a subject whose index cannot load (offline, not cached) is skipped
          // q is already tokenized: split only, so words are not processed twice
          for (const r of ms.search(q, { tokenize: (x: string) => x.split(' '), combineWith: 'AND', prefix: (t) => t.length >= 3, fuzzy: (t) => (t.length >= 6 ? 0.15 : 0), boost: { title: 2 } })) {
            all.push({ subject: id, kind: r.kind, ref: r.ref, lesson: r.lesson, sec: r.sec, title: r.title, pre: r.pre, score: r.score });
          }
        }),
      );
      const missing = subjects.filter((_, k) => settled[k]!.status === 'rejected');
      if (missing.length) out.missing = missing;
      all.sort((a, b) => b.score - a.score);
      for (const h of all) {
        const list = h.kind === 'L' ? out.lessons : h.kind === 'Q' ? out.questions : out.cards;
        if (list.length < LIMITS[h.kind]) list.push(h);
      }
      return out;
    },
  };
}

const urls = import.meta.glob('../../../content/*/search.json', { query: '?url', import: 'default' }) as Record<string, () => Promise<string>>;
/** URL of a subject's built search index (also used by the offline download). */
export const searchIndexUrl = (id: string) => urls[`../../../content/${id}/search.json`]!();
export const engine = createEngine(async (id) => {
  const url = await searchIndexUrl(id);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`search index ${id}: ${res.status}`);
  return res.text();
});
