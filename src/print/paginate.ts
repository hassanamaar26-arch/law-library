// Splits printable HTML into fixed A4 pages *before* printing, so the student can see the pages,
// pick «من صفحة … إلى صفحة …» and get exactly those pages on paper.
// Works on real DOM nodes: `overflows(body)` is the only measurement (real layout in the app,
// a character count in tests). Elements are moved onto the page one by one; one that does not fit
// is split — lists by item, tables by row (head repeated), boxes/sections by child, text by word.

export interface PaginateOptions {
  /** A new, empty page body (already attached to the measuring document). */
  newPage: () => HTMLElement;
  /** True if the body's content is taller than the page. */
  overflows: (body: HTMLElement) => boolean;
}

/** Containers that may continue on the next page (their children are split between pages). */
const SPLIT_BY_CHILD = new Set(['DIV', 'SECTION', 'ARTICLE', 'UL', 'OL', 'BLOCKQUOTE', 'TBODY', 'FIGURE', 'DL']);
/** Elements whose text may be split between words. */
const SPLIT_TEXT = new Set(['P', 'LI', 'DD', 'DT', 'BLOCKQUOTE', 'DIV']);
const HEADING = /^H[1-4]$/;
/** Kept on one page when possible (a question with its options, a card); split only if bigger than a page. */
const KEEP = ['pq', 'pc', 'keep'];

const isEl = (n: Node): n is HTMLElement => n.nodeType === 1;
const blank = (n: Node) => n.nodeType === 3 && !n.textContent?.trim();
const isBreak = (n: Node) => isEl(n) && n.classList.contains('pg-break');
/** Real content (text or a picture) — an empty wrapper just opened on the page does not count. */
const hasContent = (el: HTMLElement) => !!el.textContent?.trim() || !!el.querySelector('img');

export function paginate(source: HTMLElement, opts: PaginateOptions): HTMLElement[] {
  const pages: HTMLElement[] = [];
  let body: HTMLElement | null = null;
  const open = () => {
    body = opts.newPage();
    pages.push(body);
    return body;
  };
  const fits = () => !opts.overflows(body!);

  /**
   * Appends `node` into `target` (inside the current page). Returns null when it fully fits,
   * otherwise what is left to place on the next page (the node itself if nothing of it fits).
   */
  function place(node: Node, target: HTMLElement): Node | null {
    target.appendChild(node);
    if (fits()) return null;
    target.removeChild(node);
    if (!isEl(node)) return splitText(node, target);
    if (node.tagName === 'TABLE') return splitTable(node as HTMLTableElement, target);
    if (node.classList.contains('unsplittable') || node.tagName === 'IMG') return node;
    if (KEEP.some((c) => node.classList.contains(c)) && hasContent(body!)) return node; // try it whole on the next page
    const kids = [...node.childNodes].filter((k) => !blank(k));
    if (SPLIT_BY_CHILD.has(node.tagName) && kids.some(isEl)) return splitChildren(node, kids, target);
    if (SPLIT_TEXT.has(node.tagName)) return splitWords(node, target);
    return node;
  }

  /** Puts as many children as fit into a shallow copy of `el`; the rest go into another copy. */
  function splitChildren(el: HTMLElement, kids: Node[], target: HTMLElement): Node | null {
    const shell = el.cloneNode(false) as HTMLElement;
    target.appendChild(shell);
    for (let i = 0; i < kids.length; i++) {
      const rest = place(kids[i]!, shell);
      if (rest === null) continue;
      const remaining = [rest, ...kids.slice(i + 1)];
      if (!hasContent(shell)) {
        target.removeChild(shell);
        el.replaceChildren(...remaining);
        return el;
      }
      const cont = el.cloneNode(false) as HTMLElement;
      cont.removeAttribute('id');
      if (el.tagName === 'OL') {
        // a split item continues with the same (hidden) number, so the next item keeps counting right
        const placed = shell.querySelectorAll(':scope > li').length;
        const splitItem = isEl(rest) && rest.tagName === 'LI' && rest.classList.contains('pg-cont');
        cont.setAttribute('start', String(Number(el.getAttribute('start') ?? 1) + placed - (splitItem ? 1 : 0)));
      }
      cont.classList.add('pg-cont');
      cont.append(...remaining);
      return cont;
    }
    return null;
  }

  /** Splits a table by rows, repeating its head on the next page. */
  function splitTable(t: HTMLTableElement, target: HTMLElement): Node | null {
    const head = t.tHead;
    const rows = [...t.querySelectorAll(':scope > tbody > tr, :scope > tr')];
    if (rows.length < 2) return t;
    const shell = t.cloneNode(false) as HTMLTableElement;
    if (head) shell.appendChild(head.cloneNode(true));
    const tb = document.createElement('tbody');
    shell.appendChild(tb);
    target.appendChild(shell);
    const firstHome = { parent: rows[0]!.parentNode!, next: rows[0]!.nextSibling };
    for (let i = 0; i < rows.length; i++) {
      tb.appendChild(rows[i]!);
      if (fits()) continue;
      tb.removeChild(rows[i]!);
      if (i === 0) {
        // not even one row fits here: put the row back where it was and move the whole table on
        firstHome.parent.insertBefore(rows[0]!, firstHome.next);
        target.removeChild(shell);
        return t;
      }
      const cont = t.cloneNode(false) as HTMLTableElement;
      if (head) cont.appendChild(head.cloneNode(true));
      const tb2 = document.createElement('tbody');
      tb2.append(...rows.slice(i));
      cont.appendChild(tb2);
      return cont;
    }
    return null;
  }

  /** Splits an element's text between words, keeping inline markup (bold, stars…). */
  function splitWords(el: HTMLElement, target: HTMLElement): Node | null {
    const cuts = wordCuts(el);
    if (cuts.length < 2) return el;
    const head = (k: number) => {
      const r = document.createRange();
      r.setStart(el, 0);
      r.setEnd(cuts[k]!.node, cuts[k]!.offset);
      const c = el.cloneNode(false) as HTMLElement;
      c.appendChild(r.cloneContents());
      return c;
    };
    let lo = 0;
    let hi = cuts.length - 1;
    let best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const c = head(mid);
      target.appendChild(c);
      const ok = fits();
      target.removeChild(c);
      if (ok) {
        best = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (best < 0) return el;
    target.appendChild(head(best));
    const r = document.createRange();
    r.setStart(cuts[best]!.node, cuts[best]!.offset);
    r.setEnd(el, el.childNodes.length);
    const rest = el.cloneNode(false) as HTMLElement;
    rest.removeAttribute('id');
    rest.classList.add('pg-cont');
    rest.appendChild(r.cloneContents());
    trimStart(rest);
    if (rest.tagName === 'LI') rest.style.listStyle = 'none'; // the item number stays on the first part
    return rest;
  }

  /** A bare text node directly in the flow: wrap it so it can be split like a paragraph. */
  function splitText(n: Node, target: HTMLElement): Node | null {
    const p = document.createElement('div');
    p.appendChild(n);
    return splitWords(p, target);
  }

  const queue = [...source.childNodes].filter((n) => !blank(n));
  for (let node of queue as Node[]) {
    if (isBreak(node)) {
      if (body && hasContent(body)) body = null; // the next element starts a new page
      continue;
    }
    if (!body) open();
    let rest = place(node, body!);
    let guard = 0;
    while (rest !== null && guard++ < 10_000) {
      const prev: HTMLElement = body!;
      if (!hasContent(prev)) {
        // too big even for an empty page: place it anyway (it is clipped/scaled by CSS) and move on
        prev.appendChild(rest);
        rest = null;
        break;
      }
      // keep a heading with what follows it
      const carry: Node[] = [];
      while (prev.lastElementChild && HEADING.test(prev.lastElementChild.tagName) && prev.children.length > 1) carry.unshift(prev.removeChild(prev.lastElementChild));
      open().append(...carry);
      node = rest;
      rest = place(node, body!);
    }
  }
  return pages.filter(hasContent);
}

/** Positions after each word (space boundaries) in an element's text, in document order. */
function wordCuts(el: HTMLElement): { node: Text; offset: number }[] {
  const out: { node: Text; offset: number }[] = [];
  const walker = el.ownerDocument.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
  for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
    const s = t.data;
    for (let i = 1; i < s.length; i++) if (/\s/.test(s[i]!) && !/\s/.test(s[i - 1]!)) out.push({ node: t, offset: i });
  }
  return out;
}

function trimStart(el: HTMLElement) {
  const walker = el.ownerDocument.createTreeWalker(el, 4);
  const t = walker.nextNode() as Text | null;
  if (t) t.data = t.data.replace(/^\s+/, '');
}
