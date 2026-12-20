// Draws finished pages into images, then a PDF — used on the phone, where the print add-on would
// otherwise re-lay the HTML out with its own fonts, paper and margins. The drawing happens in the
// app's own view (where the preview is right), via SVG <foreignObject> → canvas.
import { PAGE_CSS, pageHtml, type BookPart } from './book';
import { jpegPdf } from './pdf';
import { printCss } from './printDoc';

const PAGE_PX = { w: 794, h: 1123 }; // A4 at 96 dpi (210 × 297 mm)

/** One page as XHTML (SVG needs well-formed markup; the page HTML may have <br>, <img> …). */
function xhtml(html: string): string {
  const box = document.createElement('div');
  box.innerHTML = html;
  return new XMLSerializer().serializeToString(box.firstElementChild!);
}

async function draw(svg: string, scale: number): Promise<Uint8Array> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = Math.round(PAGE_PX.w * scale);
  c.height = Math.round(PAGE_PX.h * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('تعذّر رسم الصفحة'))), 'image/jpeg', 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * The whole print as a PDF: every page drawn at `scale` × 96 dpi (2 ≈ 190 dpi), numbered across all
 * parts. `fonts` and pictures must already be data URLs (no outside loads inside an SVG image).
 */
export async function bookPdf(parts: BookPart[], fonts: { amiri400: string; amiri700: string }, onProgress?: (done: number, total: number) => void, scale = 2): Promise<Uint8Array> {
  const total = parts.reduce((n, p) => n + p.pages.length, 0);
  if (!total) throw new Error('لا توجد صفحات للطباعة');
  const css = `${printCss(fonts, false)}${PAGE_CSS()}.root{width:${PAGE_PX.w}px;height:${PAGE_PX.h}px;background:#fff}`;
  const jpgs: Uint8Array[] = [];
  let k = 0;
  for (const p of parts) {
    for (const body of p.pages) {
      k++;
      const page = xhtml(pageHtml({ subject: p.subject, credit: p.credit, title: p.title, density: p.density, number: `صفحة ${k} من ${total}` }, body));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_PX.w}" height="${PAGE_PX.h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="root" dir="rtl" lang="ar"><style>${css.replace(/&/g, '\\26 ').replace(/</g, '\\3c ')}</style>${page}</div></foreignObject></svg>`;
      jpgs.push(await draw(svg, scale));
      onProgress?.(k, total);
    }
  }
  return jpegPdf(jpgs, 'المكتبة القانونية');
}
