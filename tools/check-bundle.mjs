// Fails if the entry bundle (what the first screen needs) grows past the budget.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const dir = process.argv[2] ?? 'dist';
const html = readFileSync(`${dir}/index.html`, 'utf8');
const entry = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
let total = 0;
for (const f of entry) total += gzipSync(readFileSync(`${dir}/${f}`)).length;
const kb = Math.round(total / 1024);
const BUDGET = 250;
console.log(`entry bundle (gzip): ${kb} KB of ${BUDGET} KB — ${entry.join(', ')}`);
if (kb > BUDGET) process.exit(1);
