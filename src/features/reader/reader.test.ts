import 'fake-indexeddb/auto';
import { splitLessonHtml, readPercent, resumeTarget, COMPLETE_AT } from './reader';
import { LawDB, recordReading } from '../../data/db';

describe('splitLessonHtml', () => {
  it('keeps plain lessons as one html segment', () => {
    expect(splitLessonHtml('<p>a</p>')).toEqual([{ kind: 'html', html: '<p>a</p>' }]);
  });
  it('turns masala figures into data segments, in order', () => {
    const data = { school: 'sunni', case: { wife: 1, son: 1 } };
    const fig = `<figure class="masala" data-masala="${JSON.stringify(data).replace(/"/g, '&quot;')}"><figcaption>مسألة: زوجة وابن</figcaption></figure>`;
    const parts = splitLessonHtml(`<p>قبل</p>${fig}<p>بعد</p>`);
    expect(parts.map((p) => p.kind)).toEqual(['html', 'masala', 'html']);
    expect(parts[1]).toEqual({ kind: 'masala', title: 'زوجة وابن', data });
  });
});

describe('reading position', () => {
  it('is 0 at the top, 100 at the bottom, clamped', () => {
    expect(readPercent(0, 3000, 800)).toBe(0);
    expect(readPercent(2200, 3000, 800)).toBe(100);
    expect(readPercent(1100, 3000, 800)).toBe(50);
    expect(readPercent(5000, 3000, 800)).toBe(100);
    expect(readPercent(0, 500, 800)).toBe(100); // short lesson fits the screen
  });
  it('resumes only in the middle of a lesson', () => {
    expect(resumeTarget(0)).toBeNull();
    expect(resumeTarget(2)).toBeNull();
    expect(resumeTarget(40)).toBe(40);
    expect(resumeTarget(COMPLETE_AT)).toBeNull();
  });
});

describe('recordReading', () => {
  const db = new LawDB('reader-test');
  it('completes a lesson once read to the end, and never un-completes it', async () => {
    await recordReading(db, 'ithbat:3', 50);
    expect((await db.progress.get('ithbat:3'))?.completedAt).toBeUndefined();
    await recordReading(db, 'ithbat:3', COMPLETE_AT);
    const done = (await db.progress.get('ithbat:3'))?.completedAt;
    expect(done).toBeTypeOf('number');
    await recordReading(db, 'ithbat:3', 10);
    const p = await db.progress.get('ithbat:3');
    expect(p?.completedAt).toBe(done);
    expect(p?.readPct).toBe(COMPLETE_AT);
  });
});
