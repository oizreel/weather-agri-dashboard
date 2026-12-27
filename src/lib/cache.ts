/** מטמון ב-localStorage. אם הרשת נכשלת מוחזר עותק ישן ומסומן stale. */
export interface Cached<T> { data: T; at: number; stale: boolean; error?: string }

const read = <T>(key: string): { data: T; at: number } | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};

/** כשהאחסון מלא מפנים את הרשומות הישנות ביותר ומנסים שוב. */
export function store(key: string, value: string) {
  for (;;) {
    try { localStorage.setItem(key, value); return; } catch {
      const old = Object.keys(localStorage).filter((k) => k.startsWith('wx:') && k !== key)
        .map((k) => [k, read(k)?.at ?? 0] as const).sort((a, b) => a[1] - b[1])[0];
      if (!old) return;
      localStorage.removeItem(old[0]);
    }
  }
}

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
    store(k, JSON.stringify({ data, at }));
    return { data, at, stale: false };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (hit) return { ...hit, stale: true, error };
    throw new Error(error);
  }
}

export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url).catch(() => { throw new Error('אין חיבור למקור הנתונים'); });
  const body = await res.json().catch(() => null);
  if (res.status === 429) throw new Error('חריגה ממכסת הבקשות של מקור הנתונים. ננסה שוב מאוחר יותר');
  if (!res.ok || body == null) throw new Error(body?.error && typeof body.error === 'string' ? body.error : `שגיאה ${res.status} ממקור הנתונים`);
  return body as T;
}
