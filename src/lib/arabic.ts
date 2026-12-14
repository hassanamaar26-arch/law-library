// Arabic text normalisation shared by the search index (build time) and the search box (run time).
const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
const DIGITS: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

export function normalize(s: string): string {
  return s
    .replace(TASHKEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => DIGITS[d]!)
    .toLowerCase();
}

const PREFIXES = ['وبال', 'فبال', 'وال', 'فال', 'بال', 'كال', 'لل', 'ال'];

/**
 * Light stemming: drop «ال» and its attached prepositions while enough of the word is left.
 * Repeats until nothing changes, so «الالتزام» and «التزام» reach the same stem and stem(stem(w)) = stem(w).
 */
export function stem(w: string): string {
  for (;;) {
    const p = PREFIXES.find((x) => w.startsWith(x) && w.length - x.length >= 2);
    if (!p) return w;
    w = w.slice(p.length);
  }
}

export function tokens(s: string): string[] {
  return normalize(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(stem);
}
