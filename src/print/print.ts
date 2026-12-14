import { Capacitor } from '@capacitor/core';
import { Printer } from '@capgo/capacitor-printer';
import amiri400 from '@fontsource/amiri/files/amiri-arabic-400-normal.woff2?url';
import amiri700 from '@fontsource/amiri/files/amiri-arabic-700-normal.woff2?url';
import { buildPrintDocument, inlineImages, type PrintOptions } from './printDoc';
import { masalaPrintHtml } from './masalaPrint';
import { bookHtml, type BookPart } from './book';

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
  const fonts = { amiri400: await toDataUrl(amiri400), amiri700: await toDataUrl(amiri700) };
  // mawarith problems become solved tables; images are embedded so the print view can show them
  const lessons = await Promise.all(opts.lessons.map(async (l) => ({ ...l, html: await inlineImages(masalaPrintHtml(l.html), (src) => toDataUrl(new URL(src, document.baseURI).href)) })));
  const doc = buildPrintDocument({ ...opts, lessons, fonts });
  await printHtmlDocument(doc.html, name);
}

/** Prints pages that were split in advance (the print screen): one file, numbered across all parts. */
export async function printBook(parts: BookPart[], name: string): Promise<void> {
  const fonts = { amiri400: await toDataUrl(amiri400), amiri700: await toDataUrl(amiri700) };
  const html = await inlineImages(bookHtml(parts, fonts, name), (src) => toDataUrl(new URL(src, document.baseURI).href));
  // test seam: e2e/print-studio.mjs captures the file instead of opening the print dialog
  const sink = (window as unknown as { __printSink?: (html: string) => void }).__printSink;
  if (sink) return sink(html);
  await printHtmlDocument(html, name);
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
