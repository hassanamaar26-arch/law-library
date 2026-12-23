// Print sizes, shared by the page frame (book.ts) and the browser-paginated print (printDoc.ts).

/** How tightly a print is set. «normal» is the original look; the others fit far more on a page. */
export type Density = 'normal' | 'compact' | 'dense';
export const DENSITIES: Density[] = ['normal', 'compact', 'dense'];
export const DENSITY_LABEL: Record<Density, string> = { normal: 'عادي', compact: 'مضغوط', dense: 'مضغوط جداً' };

/** Overrides on top of printCss (the class sits on .pl-doc, and on .pg for the page margins). */
export const DENSITY_CSS = `
.pg.d-compact { padding: 10mm 11mm 8mm; }
.pg.d-dense { padding: 7mm 8mm 6mm; }
.pg.d-compact .pg-head, .pg.d-compact .pg-foot { font-size: 8.5pt; }
.pg.d-dense .pg-head, .pg.d-dense .pg-foot { font-size: 7.5pt; }
.pg.d-compact .pg-head, .pg.d-dense .pg-head { padding-bottom: 2pt; margin-bottom: 5pt; }
.pg.d-compact .pg-foot, .pg.d-dense .pg-foot { padding-top: 2pt; margin-top: 3pt; }
.pl-doc.d-compact { font-size: 10.5pt; line-height: 1.55; }
.pl-doc.d-dense { font-size: 9.5pt; line-height: 1.4; }
.pl-doc.d-compact p, .pl-doc.d-compact ul, .pl-doc.d-compact ol, .pl-doc.d-compact blockquote { margin: 0 0 4pt; }
.pl-doc.d-dense p, .pl-doc.d-dense ul, .pl-doc.d-dense ol, .pl-doc.d-dense blockquote { margin: 0 0 2pt; }
.pl-doc.d-compact ul, .pl-doc.d-compact ol { padding-inline-start: 16pt; }
.pl-doc.d-dense ul, .pl-doc.d-dense ol { padding-inline-start: 13pt; }
.pl-doc.d-compact .pl-title { font-size: 14pt; line-height: 1.35; margin-top: 6pt; }
.pl-doc.d-dense .pl-title { font-size: 12pt; line-height: 1.3; margin-top: 4pt; }
.pl-doc.d-compact .pl-meta { font-size: 8.5pt; margin-bottom: 4pt; }
.pl-doc.d-dense .pl-meta { font-size: 7.5pt; margin-bottom: 2pt; }
.pl-doc.d-compact h2 { font-size: 12pt; margin: 7pt 0 3pt; }
.pl-doc.d-dense h2 { font-size: 10.5pt; margin: 5pt 0 2pt; }
.pl-doc.d-compact h3, .pl-doc.d-compact h4 { font-size: 11pt; margin: 5pt 0 2pt; }
.pl-doc.d-dense h3, .pl-doc.d-dense h4 { font-size: 10pt; margin: 4pt 0 1pt; }
.pl-doc.d-compact table { font-size: 9.5pt; margin: 4pt 0; }
.pl-doc.d-dense table { font-size: 8.5pt; margin: 3pt 0; }
.pl-doc.d-compact th, .pl-doc.d-compact td { padding: 2pt 4pt; }
.pl-doc.d-dense th, .pl-doc.d-dense td { padding: 1pt 3pt; }
.pl-doc.d-compact .box, .pl-doc.d-compact .pc { padding: 3pt 6pt; margin: 4pt 0; }
.pl-doc.d-dense .box, .pl-doc.d-dense .pc { padding: 2pt 5pt; margin: 3pt 0; border-right-width: 2pt; }
.pl-doc.d-compact .pq { margin-bottom: 5pt; padding: 3pt 7pt; }
.pl-doc.d-dense .pq { margin-bottom: 3pt; padding: 2pt 6pt; border-right-width: 2pt; }
.pl-doc.d-compact .pq .ans, .pl-doc.d-dense .pq .ans { font-size: 0.9em; }
`;
