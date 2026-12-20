// `npm run import` — runs under Vitest so the vendored modules' Vite features (import.meta.glob, ?raw) work.
import { runImport } from './index';

it('imports all subjects into content/', () => {
  const metas = runImport();
  console.table(metas.map((m) => ({ id: m.id, ...m.counts })));
  expect(metas).toHaveLength(13);
}, 60_000); // 13 subjects + essay checks
