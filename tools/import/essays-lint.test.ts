// Lists every problem in sources/essays/<id>.json at once (the import stops at the first).
// Run: LINT=ithbat npx vitest run tools/import/essays-lint.test.ts
import { readFileSync } from 'node:fs';
import { checkEssays } from './essays';

const id = process.env.LINT;
it.skipIf(!id)('essay source lint', () => {
  const src = JSON.parse(readFileSync(`sources/essays/${id}.json`, 'utf8'));
  const lessons = JSON.parse(readFileSync(`content/${id}/lessons.json`, 'utf8'));
  const problems: string[] = [];
  for (const [n, items] of Object.entries(src.lessons) as [string, unknown[]][])
    for (const it of items) {
      try {
        checkEssays({ subject: id!, lessons: { [n]: [it as never] } }, lessons, id!);
      } catch (e) {
        problems.push((e as Error).message);
      }
    }
  console.log(problems.length ? problems.join('\n') : 'all good');
  expect(problems).toEqual([]);
});
