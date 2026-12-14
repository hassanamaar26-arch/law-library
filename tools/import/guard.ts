// Lesson and extras HTML is shown with innerHTML, so the importer refuses anything that could run code.
const DANGER = [
  /<\s*(script|iframe|object|embed|form|base|meta|link|svg)\b/i,
  /\son[a-z]+\s*=/i, // onclick=, onerror=, …
  /(href|src|action|xlink:href)\s*=\s*["']?\s*(javascript|vbscript|data:text\/html)/i,
  /style\s*=\s*["'][^"']*(expression\s*\(|url\s*\(\s*["']?\s*javascript)/i,
];

/** Throws with the place and the matched text if a string looks like it can run code. */
export function assertSafeHtml(where: string, html: string): void {
  for (const re of DANGER) {
    const m = re.exec(html);
    if (m) throw new Error(`unsafe markup in ${where}: «${html.slice(Math.max(0, m.index - 30), m.index + 60)}»`);
  }
}

/** Walks any JSON value and checks every string in it. */
export function assertSafeDeep(where: string, v: unknown): void {
  if (typeof v === 'string') assertSafeHtml(where, v);
  else if (Array.isArray(v)) v.forEach((x, i) => assertSafeDeep(`${where}[${i}]`, x));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) assertSafeDeep(`${where}.${k}`, x);
}
