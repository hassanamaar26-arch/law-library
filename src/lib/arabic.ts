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

/** Light stemming: drop «ال» and its attached prepositions when enough of the word is left. */
export function stem(w: string): string {
  for (const p of PREFIXES) if (w.startsWith(p) && w.length - p.length >= 2) return w.slice(p.length);
  return w;
}

export function tokens(s: string): string[] {
  return normalize(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(stem);
}
