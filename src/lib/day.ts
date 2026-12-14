// Day boundaries follow Asia/Baghdad (UTC+3, no daylight saving).
const OFFSET_MS = 3 * 60 * 60 * 1000;

export const baghdadDayKey = (d = new Date()): string => new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
export const dayIndex = (d = new Date()): number => Math.floor((d.getTime() + OFFSET_MS) / 86_400_000);
