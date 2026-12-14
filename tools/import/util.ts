import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** Runs a built `window.X = …` data file and returns the globals it set. */
export function loadGlobals(...files: string[]): Record<string, any> {
  const window: Record<string, any> = {};
  const ctx = vm.createContext({ window });
  for (const f of files) vm.runInContext(readFileSync(f, 'utf8'), ctx, { filename: f });
  return window;
}

/** FNV-1a 32-bit → short stable id. */
export function hashId(...parts: (string | number)[]): string {
  let h = 0x811c9dc5;
  for (const ch of parts.join('␟')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** Gives every id a suffix if it repeats, so ids stay unique and stable. */
export function uniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Map<string, number>();
  return items.map((it) => {
    const n = seen.get(it.id) ?? 0;
    seen.set(it.id, n + 1);
    return n === 0 ? it : { ...it, id: `${it.id}-${n}` };
  });
}

export const stripTags = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export const words = (html: string) => stripTags(html).split(' ').filter(Boolean).length;
export const minutesFor = (html: string) => Math.max(3, Math.round(words(html) / 170));
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Adds ids to h2s (s0, s1, …) and returns their text. */
export function indexSections(html: string): { html: string; sections: string[] } {
  const sections: string[] = [];
  const out = html.replace(/<h2(?:\s[^>]*)?>([\s\S]*?)<\/h2>/g, (_m, inner: string) => {
    const i = sections.length;
    sections.push(stripTags(inner));
    return `<h2 id="s${i}">${inner}</h2>`;
  });
  return { html: out, sections };
}
