import 'fake-indexeddb/auto';
import { LawDB } from '../../data/db';
import { clearBasket, loadBasket, moveItem, removeItem, saveItem, totalPages } from './basket';
import type { PrintItem } from './content';

const it_ = (key: string, pageFrom = 1, pageTo = 10): PrintItem => ({ key, subject: 'ithbat', kind: 'text', from: 1, to: 3, pageFrom, pageTo, pages: 23 });
const fresh = async () => { const d = new LawDB(`pb-${Math.random()}`); await d.open(); return d; };

describe('print list', () => {
  it('adds, edits, reorders, removes and survives reopening', async () => {
    const d = await fresh();
    await saveItem(d, it_('a'));
    await saveItem(d, it_('b', 3, 12));
    await saveItem(d, { ...it_('a'), pageTo: 5 }); // edit keeps its place
    expect((await loadBasket(d)).map((x) => [x.key, x.pageTo])).toEqual([['a', 5], ['b', 12]]);
    await moveItem(d, 'b', -1);
    await moveItem(d, 'b', -1); // already first: no change
    expect((await loadBasket(d)).map((x) => x.key)).toEqual(['b', 'a']);
    expect(totalPages(await loadBasket(d))).toBe(10 + 5);
    const again = new LawDB(d.name);
    expect((await loadBasket(again)).map((x) => x.key)).toEqual(['b', 'a']);
    await removeItem(d, 'b');
    expect((await loadBasket(d)).map((x) => x.key)).toEqual(['a']);
    await clearBasket(d);
    expect(await loadBasket(d)).toEqual([]);
  });

  it('parallel adds keep every entry', async () => {
    const d = await fresh();
    await Promise.all(['a', 'b', 'c', 'd'].map((k) => saveItem(d, it_(k))));
    expect((await loadBasket(d)).map((x) => x.key).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('ignores broken entries (e.g. from an edited backup)', async () => {
    const d = await fresh();
    await d.settings.put({ key: 'printBasket', value: { items: [it_('ok'), { key: 'bad', kind: 'video' }, null] } });
    expect((await loadBasket(d)).map((x) => x.key)).toEqual(['ok']);
  });
});
