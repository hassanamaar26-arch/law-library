import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { printCss } from '../print/printDoc';

// Brackets in RTL text came out reversed («)405(») when they fell back to a serif/Naskh system font
// on Android. Arabic letters come from Amiri; everything else must fall back to sans fonts.
const bad = /naskh|times|(^|,)\s*serif\s*(;|$|,)/i;

it('screen: Amiri is limited to Arabic letters, so it never draws brackets', () => {
  const css = readFileSync(join(__dirname, 'app.css'), 'utf8');
  expect(css).not.toMatch(/@import '@fontsource\/amiri/);
  const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]!).filter((f) => f.includes("'Amiri'"));
  expect(faces).toHaveLength(2);
  for (const f of faces) {
    expect(f).toMatch(/unicode-range: U\+0600-06FF/);
    expect(f).not.toMatch(/U\+0000|U\+0028/);
  }
});

it('screen: the reading font falls back to sans fonts, never to a serif/Naskh system font', () => {
  const css = readFileSync(join(__dirname, 'app.css'), 'utf8');
  const stack = /--font-serif:\s*([^;]+);/.exec(css)![1]!;
  expect(stack.startsWith("'Amiri'")).toBe(true);
  expect(stack).not.toMatch(bad);
});

it('print: same rule for the printed document and its page numbers', () => {
  const css = printCss({ amiri400: 'data:x' });
  for (const m of css.matchAll(/font(?:-family)?:\s*([^;]+);/g)) expect(m[1]!, m[1]).not.toMatch(bad);
  expect(css).toMatch(/unicode-range: U\+0600-06FF/);
});
