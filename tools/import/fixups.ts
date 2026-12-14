// Layout fixes for source HTML. They never change wording.

/** penal-special: a table written right after a line (no blank line) stayed raw «| a | b |» text inside a <p>. */
export function pipeTablesInParagraphs(html: string): string {
  return html.replace(/<p>([^]*?)<\/p>/g, (whole, inner: string) => {
    const lines = inner.split('\n');
    const sep = lines.findIndex((l) => /^\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(l.trim()));
    if (sep < 1 || !lines[sep - 1]!.trim().startsWith('|')) return whole;
    const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const head = cells(lines[sep - 1]!);
    const rows = lines.slice(sep + 1).filter((l) => l.trim().startsWith('|')).map(cells);
    const before = lines.slice(0, sep - 1).join('\n').trim();
    const table = `<div class="tw"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return (before ? `<p>${before}</p>\n` : '') + table;
  });
}
