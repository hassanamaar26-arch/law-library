import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { jpegPdf, jpegSize, toBase64 } from './pdf';

const j1 = new Uint8Array(readFileSync('src/print/fixtures/page1.jpg'));
const j2 = new Uint8Array(readFileSync('src/print/fixtures/page2.jpg'));
const latin = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('jpeg → pdf', () => {
  it('reads JPEG sizes', () => {
    expect(jpegSize(j1)).toEqual({ width: 120, height: 170 });
    expect(jpegSize(j2)).toEqual({ width: 60, height: 85 });
    expect(() => jpegSize(new Uint8Array([1, 2, 3]))).toThrow();
  });

  it('writes one A4 page per image with a correct cross-reference table', () => {
    const pdf = jpegPdf([j1, j2, j1], 'طباعة');
    const s = latin(pdf);
    expect(s.startsWith('%PDF-1.4')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(s.match(/\/Type \/Page /g)).toHaveLength(3);
    expect(s).toContain('/MediaBox [0 0 595.28 841.89]');
    // every xref offset points at its "n 0 obj"
    const start = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(start, start + 4)).toBe('xref');
    const rows = s.slice(start).split('\n').slice(3).filter((l) => / n $/.test(l));
    rows.forEach((r, k) => expect(s.slice(Number(r.slice(0, 10)), Number(r.slice(0, 10)) + 10)).toMatch(new RegExp(`^${k + 1} 0 obj`)));
    // images embedded byte for byte
    expect(s).toContain(latin(j2));
  });

  it('renders with a real PDF reader when one is installed (poppler)', () => {
    const tool = ['/usr/bin/pdfinfo'].find(existsSync);
    if (!tool) return;
    const dir = mkdtempSync(join(tmpdir(), 'pdf-'));
    writeFileSync(join(dir, 'a.pdf'), jpegPdf([j1, j2]));
    const info = execFileSync(tool, [join(dir, 'a.pdf')]).toString();
    expect(info).toMatch(/Pages:\s+2/);
    expect(info).toMatch(/Page size:\s+595.28 x 841.89 pts \(A4\)/);
  });

  it('base64 of large arrays', () => {
    const big = new Uint8Array(200_000).map((_, i) => i % 251);
    expect(Buffer.from(toBase64(big), 'base64').equals(Buffer.from(big))).toBe(true);
  });
});
