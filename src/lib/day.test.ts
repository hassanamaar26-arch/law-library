import { baghdadDayKey, dayIndex } from './day';

describe('Baghdad day', () => {
  it('uses Asia/Baghdad (UTC+3), not UTC', () => {
    expect(baghdadDayKey(new Date('2026-12-13T21:30:00Z'))).toBe('2026-12-14'); // 00:30 in Baghdad
    expect(baghdadDayKey(new Date('2026-12-13T20:59:00Z'))).toBe('2026-12-13');
  });
  it('dayIndex grows by one per Baghdad day', () => {
    const a = dayIndex(new Date('2026-12-13T21:00:00Z'));
    expect(dayIndex(new Date('2026-12-14T20:59:00Z'))).toBe(a);
    expect(dayIndex(new Date('2026-12-14T21:00:00Z'))).toBe(a + 1);
  });
});
