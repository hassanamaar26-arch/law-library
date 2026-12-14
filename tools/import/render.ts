// Renders the uqud/mawarith lesson blocks to the same HTML the other subjects use.
import { esc } from './util';

type Inline = string;
export interface RBlock {
  t: string;
  text?: string;
  items?: string[];
  head?: string[];
  rows?: string[][];
  kind?: string;
  title?: string;
  blocks?: RBlock[];
  [k: string]: unknown;
}

const BOX: Record<string, string> = {
  story: 'story', think: 'anal', trap: 'trap', important: 'note', remember: 'mnem', example: 'ex',
  review: 'note', link: 'link', why: 'why', full: 'ex', map: 'map', note: 'note',
};

export function inlineHtml(s: Inline): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\+\]/g, '<span class="extra">إضافة</span>');
}

export function renderBlocks(blocks: RBlock[], masala?: (b: RBlock) => string): string {
  return blocks
    .map((b) => {
      switch (b.t) {
        case 'h2': return `<h2>${inlineHtml(b.text ?? '')}</h2>`;
        case 'h3': return `<h3>${inlineHtml(b.text ?? '')}</h3>`;
        case 'p': return `<p>${inlineHtml(b.text ?? '')}</p>`;
        case 'ul': return `<ul>${(b.items ?? []).map((i) => `<li>${inlineHtml(i)}</li>`).join('')}</ul>`;
        case 'table':
          return `<div class="tw"><table><thead><tr>${(b.head ?? []).map((h) => `<th>${inlineHtml(h)}</th>`).join('')}</tr></thead><tbody>${(b.rows ?? [])
            .map((r) => `<tr>${r.map((c) => `<td>${inlineHtml(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`;
        case 'callout': {
          const cls = BOX[b.kind ?? 'note'] ?? 'note';
          return `<div class="box ${cls}"><p class="box-t"><strong>${inlineHtml(b.title ?? '')}</strong></p>${renderBlocks(b.blocks ?? [], masala)}</div>`;
        }
        case 'masala':
          if (!masala) throw new Error('masala block without renderer');
          return masala(b);
        default:
          throw new Error(`unknown block ${b.t}`);
      }
    })
    .join('\n');
}
