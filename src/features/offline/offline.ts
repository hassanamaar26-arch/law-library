// «نزّل المادة للعمل بلا إنترنت»: puts a subject's pictures and search index into the same caches the
// service worker reads (CacheFirst «images» and «search»), so they work offline before being viewed.
// Lesson text, questions and cards are already precached with the app.
import { Capacitor } from '@capacitor/core';
import { loadExtras, loadLessons } from '../../data/content';
import { searchIndexUrl } from '../search/search';

/** Local picture paths in a subject's lessons and extras: <img src> in HTML, or plain «img/…» fields. */
export function imagePaths(values: unknown[]): string[] {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === 'string') {
      if (/^img\/[^\s"<>]+\.(webp|png|jpe?g|svg)$/i.test(v)) out.add(v);
      for (const m of v.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) if (!/^(data:|https?:)/.test(m[1]!)) out.add(m[1]!);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  values.forEach(walk);
  return [...out];
}

/** The APK ships every file inside it, and a browser without caches cannot store anything. */
export const offlineNeeded = () => !Capacitor.isNativePlatform() && typeof caches !== 'undefined' && 'serviceWorker' in navigator;

async function subjectUrls(id: string) {
  const [lessons, extras] = await Promise.all([loadLessons(id), loadExtras(id).catch(() => null)]);
  const imgs = imagePaths([lessons.map((l) => l.html), extras]).map((p) => new URL(p, document.baseURI).href);
  return { images: imgs, search: [new URL(await searchIndexUrl(id), document.baseURI).href] };
}

async function missing(cacheName: string, urls: string[]) {
  const c = await caches.open(cacheName);
  const out: string[] = [];
  for (const u of urls) if (!(await c.match(u))) out.push(u);
  return out;
}

export async function offlineStatus(id: string): Promise<{ total: number; missing: number }> {
  const u = await subjectUrls(id);
  const m = (await missing('images', u.images)).length + (await missing('search', u.search)).length;
  return { total: u.images.length + u.search.length, missing: m };
}

/** Downloads what is missing; a failed file is skipped and reported, the rest are kept. */
export async function downloadSubject(id: string, onProgress?: (done: number, total: number) => void): Promise<{ failed: number }> {
  const u = await subjectUrls(id);
  const jobs = [...(await missing('images', u.images)).map((x) => ['images', x] as const), ...(await missing('search', u.search)).map((x) => ['search', x] as const)];
  let done = 0;
  let failed = 0;
  onProgress?.(0, jobs.length);
  for (const [cache, url] of jobs) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      await (await caches.open(cache)).put(url, res);
    } catch {
      failed++;
    }
    onProgress?.(++done, jobs.length);
  }
  return { failed };
}
