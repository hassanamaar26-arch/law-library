// Finds lessons that mention another subject's law and proposes a link to the best-matching lesson there.
// Output is a *candidate* list; only reviewed links (content/links.json) ship.
import MiniSearch from 'minisearch';
import type { Lesson } from './schema';
import { SEARCH_OPTIONS, searchDocs, type SearchDoc } from './search';
import { stripTags } from './util';

export interface LinkCandidate { from: string; to: string; label: string; context: string; article: string | null; articleInTarget: boolean; score: number }

export const LAW_PATTERNS: Record<string, RegExp> = {
  ithbat: /قانون الإثبات|م\s?(\d+)\s?إثبات/g,
  murafaat: /قانون المرافعات(?: المدنية)?|م\s?(\d+)\s?مرافعات/g,
  usul: /قانون أصول المحاكمات الجزائية|أصول المحاكمات(?: الجزائية)?|م\s?(\d+)\s?أصول/g,
  uqubat: /قانون العقوبات|م\s?(\d+)\s?عقوبات/g,
  sharikat: /قانون الشركات/g,
  muhamat: /قانون المحاماة/g,
  qada: /القضاء الإداري|مجلس الدولة/g,
};

const STOP = new Set(['في', 'من', 'على', 'الى', 'إلى', 'عن', 'او', 'أو', 'ان', 'أن', 'ما', 'لا', 'هذا', 'هذه', 'التي', 'الذي', 'قانون', 'القانون', 'م', 'مادة']);

export function linkCandidates(all: Record<string, Lesson[]>): LinkCandidate[] {
  const indexes = new Map<string, MiniSearch<SearchDoc>>();
  const indexOf = (s: string) => {
    if (!indexes.has(s)) {
      const ms = new MiniSearch<SearchDoc>(SEARCH_OPTIONS);
      ms.addAll(searchDocs(s, all[s]!, [], []));
      indexes.set(s, ms);
    }
    return indexes.get(s)!;
  };
  const best = new Map<string, LinkCandidate>(); // one per (from lesson, target subject)
  for (const [from, lessons] of Object.entries(all)) {
    for (const l of lessons) {
      const text = stripTags(l.html);
      for (const [to, re] of Object.entries(LAW_PATTERNS)) {
        if (to === from || !all[to]) continue;
        for (const m of text.matchAll(re)) {
          const article = m[1] ?? null;
          const context = text.slice(Math.max(0, m.index! - 90), m.index! + m[0].length + 90);
          const words = context.replace(m[0], ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).join(' ');
          let hits = indexOf(to).search(words, { combineWith: 'OR', boost: { title: 2 } });
          let articleInTarget = false;
          if (article) {
            // the article is cited in these lessons of the other subject
            const withArticle = all[to]!.filter((t) => new RegExp(`(?:^|[\\s(])(?:م|المادة|مادة)\\s?\\(?${article}\\)?(?![\\d/])`).test(stripTags(t.html))).map((t) => t.id);
            if (withArticle.length) {
              articleInTarget = true;
              const ranked = hits.filter((h) => withArticle.includes(h.ref));
              hits = ranked.length ? ranked : withArticle.map((ref) => ({ ref, score: 1 }) as never);
            }
          }
          const top = hits[0];
          if (!top) continue;
          const target = all[to]!.find((t) => t.id === top.ref)!;
          const key = `${l.id}>${to}`;
          const cand: LinkCandidate = { from: l.id, to: target.id, label: `${target.num}: ${target.title}`, context: context.trim(), article, articleInTarget, score: Math.round(top.score * 10) / 10 + (articleInTarget ? 10000 : 0) };
          if (!best.has(key) || best.get(key)!.score < cand.score) best.set(key, cand);
        }
      }
    }
  }
  return [...best.values()].sort((a, b) => a.from.localeCompare(b.from));
}
