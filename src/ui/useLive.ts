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

/** Resolves a promise into state. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data?: T; error?: unknown } {
  const [s, set] = useState<{ data?: T; error?: unknown }>({});
  useEffect(() => {
    let alive = true;
    set({});
    fn().then((data) => alive && set({ data }), (error) => alive && set({ error }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}
