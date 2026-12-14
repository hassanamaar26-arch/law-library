// Real A4 layout inside the app: a hidden shadow root with the same CSS and fonts as the printed file
// measures each page, so the page preview and the paper match.
import { NUMBER_PLACEHOLDER, PAGE_CSS, pageHtml } from './book';
import { paginate } from './paginate';
import { printCss } from './printDoc';

let fontsReady: Promise<unknown> | null = null;
const loadFonts = () =>
  (fontsReady ??= Promise.all([document.fonts.load("400 12pt 'Amiri'", 'بـ'), document.fonts.load("700 12pt 'Amiri'", 'بـ'), document.fonts.ready]).catch(() => undefined));

async function imagesReady(root: ParentNode) {
  await Promise.all([...root.querySelectorAll('img')].map((im) => (im.complete && im.naturalWidth ? Promise.resolve() : im.decode().catch(() => undefined))));
}

export interface LayoutFrame { subject: string; credit: string; title: string }

/**
 * Splits a flow of HTML into A4 pages and returns each page's body HTML.
 * `onProgress` gets (pages so far); the work yields to the UI between chunks.
 */
export async function layoutPages(flow: string, frame: LayoutFrame, onProgress?: (pages: number) => void): Promise<string[]> {
  await loadFonts();
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;top:0;left:-4000px;width:220mm;visibility:hidden;pointer-events:none;contain:layout style';
  document.body.appendChild(host);
  try {
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = printCss({}, false) + PAGE_CSS;
    root.appendChild(style);
    const out: string[] = [];
    // each forced break starts an independent chunk: lay them out one by one so the UI stays responsive
    const chunks = flow.split('<div class="pg-break"></div>').filter((c) => c.trim());
    for (const chunk of chunks) {
      const src = document.createElement('div');
      src.innerHTML = chunk;
      await imagesReady(src);
      const shell = document.createElement('div');
      root.appendChild(shell);
      const pages = paginate(src, {
        newPage: () => {
          shell.insertAdjacentHTML('beforeend', pageHtml({ ...frame, number: NUMBER_PLACEHOLDER }, ''));
          return shell.lastElementChild!.querySelector('.pg-body') as HTMLElement;
        },
        overflows: (body) => body.scrollHeight > body.clientHeight + 1,
      });
      out.push(...pages.map((p) => p.innerHTML));
      shell.remove();
      onProgress?.(out.length);
      await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  } finally {
    host.remove();
  }
}
