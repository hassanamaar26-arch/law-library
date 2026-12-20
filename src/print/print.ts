import { Capacitor } from '@capacitor/core';
import { Printer } from '@capgo/capacitor-printer';
import amiri400 from '@fontsource/amiri/files/amiri-arabic-400-normal.woff2?url';
import amiri700 from '@fontsource/amiri/files/amiri-arabic-700-normal.woff2?url';
import { buildPrintDocument, inlineImages, printChunks, type PrintOptions } from './printDoc';
import { masalaPrintHtml } from './masalaPrint';
import { bookHtml, type BookPart } from './book';
import { toBase64 } from './pdf';

export const isNative = () => Capacitor.isNativePlatform();

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Mode A: print the page as it is (the print route shows only the document). */
export async function printCurrentPage(name: string): Promise<void> {
  if (isNative()) await Printer.printWebView({ name });
  else window.print();
}

/** Mode B: print a standalone HTML document with embedded fonts. */
export async function printStandalone(opts: Omit<PrintOptions, 'fonts'>, name: string): Promise<void> {
  if (isNative()) {
    // phone: split into A4 pages here and print a ready PDF (the add-on would re-lay the HTML out
    // with its own fonts, paper and margins — the bug Hasan saw)
    const [{ layoutPages }, { flowHtml }] = await Promise.all([import('./layout'), import('../features/printStudio/content')]);
    const chunks = printChunks({ ...opts, lessons: opts.lessons.map((l) => ({ ...l, html: masalaPrintHtml(l.html) })) });
    const frame = { subject: opts.subject, credit: opts.credit ?? 'إعداد: محمد الزمو', title: name, density: opts.density ?? 'normal' };
    const pages = await layoutPages(flowHtml(chunks, frame.density), frame);
    await printBook([{ ...frame, pages }], name);
    return;
  }
  const fonts = { amiri400: await toDataUrl(amiri400), amiri700: await toDataUrl(amiri700) };
  // mawarith problems become solved tables; images are embedded so the print view can show them
  const lessons = await Promise.all(opts.lessons.map(async (l) => ({ ...l, html: await inlineImages(masalaPrintHtml(l.html), (src) => toDataUrl(new URL(src, document.baseURI).href)) })));
  const doc = buildPrintDocument({ ...opts, lessons, fonts });
  await printHtmlDocument(doc.html, name);
}

/** The finished pages as a PDF (each page drawn as an image, so it prints exactly as previewed). */
async function makePdf(parts: BookPart[], onProgress?: (done: number, total: number) => void): Promise<Uint8Array> {
  const [{ bookPdf }, fonts] = await Promise.all([import('./raster'), Promise.all([toDataUrl(amiri400), toDataUrl(amiri700)])]);
  const inl = (h: string) => inlineImages(h, (src) => toDataUrl(new URL(src, document.baseURI).href));
  const ready = await Promise.all(parts.map(async (p) => ({ ...p, pages: await Promise.all(p.pages.map(inl)) })));
  return bookPdf(ready, { amiri400: fonts[0], amiri700: fonts[1] }, onProgress);
}

const pdfName = (name: string) => `${name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'طباعة'}.pdf`;

async function writeCachePdf(pdf: Uint8Array, name: string): Promise<string> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { uri } = await Filesystem.writeFile({ path: pdfName(name), data: toBase64(pdf), directory: Directory.Cache });
  return uri;
}

/**
 * Prints pages that were split in advance (the print screen): one file, numbered across all parts.
 * Phone: a ready PDF is printed, because the add-on would otherwise lay the HTML out again with
 * its own fonts, paper and margins. Browser: the HTML pages print exactly (checked in e2e).
 */
export async function printBook(parts: BookPart[], name: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  if (isNative()) {
    const pdf = await makePdf(parts, onProgress);
    await Printer.printFile({ path: await writeCachePdf(pdf, name), mimeType: 'application/pdf', name });
    return;
  }
  const fonts = { amiri400: await toDataUrl(amiri400), amiri700: await toDataUrl(amiri700) };
  const html = await inlineImages(bookHtml(parts, fonts, name), (src) => toDataUrl(new URL(src, document.baseURI).href));
  // test seam: e2e/print-studio.mjs captures the file instead of opening the print dialog
  const sink = (window as unknown as { __printSink?: (html: string) => void }).__printSink;
  if (sink) return sink(html);
  await printHtmlDocument(html, name);
}

/** «احفظ PDF»: phone → share sheet (save to files, WhatsApp…); browser → download. */
export async function saveBookPdf(parts: BookPart[], name: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const pdf = await makePdf(parts, onProgress);
  const sink = (window as unknown as { __pdfSink?: (b: Uint8Array) => void }).__pdfSink; // e2e seam
  if (sink) return sink(pdf);
  if (isNative()) {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title: name, files: [await writeCachePdf(pdf, name)] });
    return;
  }
  const url = URL.createObjectURL(new Blob([pdf as BlobPart], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = pdfName(name);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function printHtmlDocument(html: string, name: string): Promise<void> {
  if (isNative()) {
    await Printer.printHtml({ html, name });
    return;
  }
  document.querySelectorAll('iframe[data-print-frame]').forEach((f) => f.remove()); // a frame left from an earlier print
  const frame = document.createElement('iframe');
  frame.dataset.printFrame = '';
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;left:0;bottom:0';
  document.body.appendChild(frame);
  const w = frame.contentWindow;
  if (!w) throw new Error('print frame unavailable');
  w.document.open();
  w.document.write(html);
  w.document.close();
  await w.document.fonts.ready;
  // Some browsers return from print() before the dialog closes: remove the frame only after printing
  // (afterprint), with a long fallback, or the page could print blank.
  const done = () => frame.remove();
  w.addEventListener('afterprint', done, { once: true });
  setTimeout(done, 120_000);
  w.focus();
  w.print();
}
