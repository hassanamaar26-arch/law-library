import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

/** Re-renders when the Dexie query result changes. `undefined` while loading. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[]): T | undefined {
  const [v, setV] = useState<T>();
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setV, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return v;
}

/** Resolves a promise into state. Data from earlier deps is never returned (no stale render on a route change). */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data?: T; error?: unknown } {
  const key = JSON.stringify(deps);
  const [s, set] = useState<{ key: string; data?: T; error?: unknown }>({ key: '' });
  useEffect(() => {
    let alive = true;
    fn().then((data) => alive && set({ key, data }), (error) => alive && set({ key, error }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return s.key === key ? { data: s.data, error: s.error } : {};
}
