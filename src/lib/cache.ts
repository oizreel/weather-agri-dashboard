/** מטמון ב-localStorage. אם הרשת נכשלת מוחזר עותק ישן ומסומן stale. */
export interface Cached<T> { data: T; at: number; stale: boolean; error?: string }

const read = <T>(key: string): { data: T; at: number } | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};

const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<Cached<T>> {
  const k = 'wx:' + key;
  const hit = read<T>(k);
  if (hit && Date.now() - hit.at < ttlMs) return { ...hit, stale: false };
  try {
    let p = inflight.get(k) as Promise<T> | undefined;
    if (!p) { p = load().finally(() => inflight.delete(k)); inflight.set(k, p); }
    const data = await p;
    const at = Date.now();
    try { localStorage.setItem(k, JSON.stringify({ data, at })); } catch { /* אחסון מלא */ }
    return { data, at, stale: false };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (hit) return { ...hit, stale: true, error };
    throw new Error(error);
  }
}

export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.reason ?? body?.error ?? `שגיאה ${res.status}`);
  return body as T;
}
