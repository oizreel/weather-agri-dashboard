import { useCallback, useEffect, useState } from 'react';
import { cached, type Cached } from './cache';

export interface Loaded<T> { data?: T; at?: number; stale?: boolean; error?: string; loading: boolean; reload: () => void }

/** טוען דרך המטמון ומרענן אוטומטית. key = null משבית. */
export function useData<T>(key: string | null, ttlMs: number, load: () => Promise<T>): Loaded<T> {
  const [state, set] = useState<{ key: string | null; res?: Cached<T>; error?: string; loading: boolean }>({ key, loading: !!key });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const run = () => {
      if (document.hidden) return;
      cached(key, ttlMs, load).then(
        (res) => alive && set({ key, res, error: res.error, loading: false }),
        (e: Error) => alive && set({ key, error: e.message, loading: false }),
      );
    };
    set((s) => (s.key === key ? s : { key, loading: true }));
    run();
    const id = setInterval(run, Math.min(ttlMs + 1000, 3600_000));
    document.addEventListener('visibilitychange', run);
    return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', run); };
    // load נגזר מ-key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ttlMs, tick]);
  const reload = useCallback(() => { if (key) localStorage.removeItem('wx:' + key); setTick((t) => t + 1); }, [key]);
  const current = state.key === key ? state : { loading: !!key, res: undefined, error: undefined };
  return { data: current.res?.data, at: current.res?.at, stale: current.res?.stale, error: current.error, loading: current.loading, reload };
}

export function useStored<T>(key: string, initial: T) {
  const [v, set] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* מצב פרטי */ } }, [key, v]);
  return [v, set] as const;
}

export function useMedia(query: string) {
  const [match, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query), on = () => set(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}
