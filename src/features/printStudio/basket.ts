// The print list («قائمة الطباعة») lives in the settings table, so it survives closing the app
// and travels with the backup. Every change is one write.
import type { LawDB } from '../../data/db';
import type { PrintItem } from './content';

const KEY = 'printBasket';

const valid = (x: unknown): x is PrintItem => {
  const i = x as PrintItem;
  return !!i && typeof i.key === 'string' && typeof i.subject === 'string' && ['text', 'summary', 'questions', 'answers', 'cards', 'pictures', 'essays', 'essays-answers', 'wizari', 'wizari-answers'].includes(i.kind)
    && (i.omit === undefined || (Array.isArray(i.omit) && i.omit.every((k) => ['ex', 'anal', 'link', 'mnem', 'trap', 'note', 'big'].includes(k))))
    && (i.density === undefined || ['normal', 'compact', 'dense'].includes(i.density))
    && [i.from, i.to, i.pageFrom, i.pageTo, i.pages].every((n) => Number.isInteger(n) && n >= 0 && n < 100_000);
};

export async function loadBasket(d: LawDB): Promise<PrintItem[]> {
  const v = (await d.settings.get(KEY))?.value as { items?: unknown[] } | undefined;
  return (v?.items ?? []).filter(valid);
}

async function update(d: LawDB, f: (items: PrintItem[]) => PrintItem[]): Promise<PrintItem[]> {
  return d.transaction('rw', d.settings, async () => {
    const next = f(await loadBasket(d));
    await d.settings.put({ key: KEY, value: { items: next } });
    return next;
  });
}

export const newKey = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Adds an entry, or replaces the one with the same key (editing). */
export const saveItem = (d: LawDB, it: PrintItem) => update(d, (xs) => (xs.some((x) => x.key === it.key) ? xs.map((x) => (x.key === it.key ? it : x)) : [...xs, it]));
export const removeItem = (d: LawDB, key: string) => update(d, (xs) => xs.filter((x) => x.key !== key));
export const clearBasket = (d: LawDB) => update(d, () => []);
/** Moves an entry one place up (-1) or down (+1). */
export const moveItem = (d: LawDB, key: string, by: -1 | 1) =>
  update(d, (xs) => {
    const i = xs.findIndex((x) => x.key === key);
    const j = i + by;
    if (i < 0 || j < 0 || j >= xs.length) return xs;
    const out = [...xs];
    [out[i], out[j]] = [out[j]!, out[i]!];
    return out;
  });
export const totalPages = (xs: PrintItem[]) => xs.reduce((n, x) => n + (x.pageTo - x.pageFrom + 1), 0);
