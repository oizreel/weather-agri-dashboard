export interface Sample { t: number; mm: number }
export interface RainSystem { start: number; end: number; mm: number; peak: number }

export const WET = 0.1;

/** סכום בחלון (from, to]. כל דגימה מייצגת את השעה שמסתיימת ב-t. */
export const sumBetween = (s: Sample[], from: number, to: number) =>
  Math.round(s.reduce((a, x) => (x.t > from && x.t <= to ? a + x.mm : a), 0) * 10) / 10;

/** מערכות גשם: מופרדות כאשר עוברות לפחות dryGapHours שעות ללא משקעים. */
export function rainSystems(s: Sample[], dryGapHours: number): RainSystem[] {
  const out: RainSystem[] = [];
  let cur: RainSystem | null = null;
  for (const x of s) {
    if (x.mm < WET) continue;
    const start = x.t - 3600;
    if (cur && start - cur.end < dryGapHours * 3600) {
      cur.end = x.t; cur.mm += x.mm; cur.peak = Math.max(cur.peak, x.mm);
    } else {
      cur = { start, end: x.t, mm: x.mm, peak: x.mm };
      out.push(cur);
    }
  }
  return out.map((c) => ({ ...c, mm: Math.round(c.mm * 10) / 10 }));
}

/** יבש: לא ירד גשם ב-24 השעות האחרונות ולא צפוי ב-24 הקרובות. בלי תחזית לא קובעים. */
export function isDry(past: Sample[], forecast: Sample[], now: number): boolean {
  if (!forecast.some((x) => x.t > now)) return false;
  const wet = (s: Sample[], from: number, to: number) => s.some((x) => x.t > from && x.t <= to && x.mm >= WET);
  return !wet(past, now - 86400, now) && !wet(forecast, now, now + 86400);
}

export const intensity = (mm: number) => (mm < WET ? 'ללא גשם' : mm < 2.5 ? 'קל' : mm < 7.6 ? 'בינוני' : 'חזק');

/** שנת גשם: מתחילה ב-1 בספטמבר. */
export const seasonStartYear = (date: string) => {
  const [y, m] = date.split('-').map(Number);
  return m >= 9 ? y : y - 1;
};

export interface Daily { date: string; mm: number | null }

/** האם יש ערך לכל יום בטווח (כולל הקצוות). סכום חלקי לא מוצג כסכום מלא. */
export function covers(daily: Daily[], from: string, to: string): boolean {
  const have = new Set(daily.filter((d) => d.mm != null).map((d) => d.date));
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400_000) if (!have.has(new Date(t).toISOString().slice(0, 10))) return false;
  return true;
}
export interface Climate {
  seasons: number;
  /** ממוצע לכל חודש קלנדרי (1–12) */
  monthAvg: Record<number, number>;
  /** ממוצע מתחילת החודש/העונה ועד אותו תאריך */
  monthToDateAvg: number; seasonToDateAvg: number;
  /** אותו חודש, עד אותו יום, בכל שנה */
  sameMonth: { year: number; mm: number }[];
}

export function climate(history: Daily[], today: string): Climate {
  const current = seasonStartYear(today);
  const month = Number(today.slice(5, 7));
  const md = today.slice(5);
  const key = (d: string) => `${seasonStartYear(d + '')}`;
  const order = (mmdd: string) => (mmdd >= '09-01' ? '0' : '1') + mmdd;
  const seasons = new Map<string, { months: Record<number, number>; gaps: Record<number, number>; toDate: number; monthToDate: number; monthToDateGaps: number; missing: number }>();
  for (const d of history) {
    if (seasonStartYear(d.date) >= current) continue;
    const s = seasons.get(key(d.date)) ?? { months: {}, gaps: {}, toDate: 0, monthToDate: 0, monthToDateGaps: 0, missing: 0 };
    seasons.set(key(d.date), s);
    const m = Number(d.date.slice(5, 7));
    if (d.mm == null) {
      s.missing++;
      s.gaps[m] = (s.gaps[m] ?? 0) + 1;
      if (m === month && d.date.slice(5) <= md) s.monthToDateGaps++;
      continue;
    }
    s.months[m] = (s.months[m] ?? 0) + d.mm;
    if (order(d.date.slice(5)) <= order(md)) s.toDate += d.mm;
    if (m === month && d.date.slice(5) <= md) s.monthToDate += d.mm;
  }
  const full = [...seasons.entries()].filter(([, s]) => s.missing < 10);
  const mean = (f: (s: (typeof full)[number][1]) => number, rows = full) => (rows.length ? Math.round((rows.reduce((a, [, s]) => a + f(s), 0) / rows.length) * 10) / 10 : 0);
  // חודש שחסרים בו יותר מיומיים היה נראה יבש מדי, ולכן לא נספר
  const monthFull = full.filter(([, s]) => s.monthToDateGaps <= 2);
  return {
    seasons: full.length,
    monthAvg: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, mean((s) => s.months[i + 1] ?? 0, full.filter(([, s]) => (s.gaps[i + 1] ?? 0) <= 2))])),
    monthToDateAvg: mean((s) => s.monthToDate, monthFull), seasonToDateAvg: mean((s) => s.toDate),
    sameMonth: monthFull.map(([y, s]) => ({ year: Number(y) + (month >= 9 ? 0 : 1), mm: Math.round(s.monthToDate) })),
  };
}

/** סכום לתקופה (YYYY-MM) מתוך רשומות יומיות או שעתיות; null כשאין אף מדידה, כדי לא להציג אפס. */
export function periodTotal(rows: { date: string; mm: number | null }[], prefix: string): number | null {
  const hit = rows.filter((r) => r.date.startsWith(prefix) && r.mm != null);
  return hit.length ? Math.round(hit.reduce((a, r) => a + r.mm!, 0) * 10) / 10 : null;
}

/** היסטוריית תחנה → רשומות יומיות לעונות (ספטמבר–מאי); יום בלי מדידה הוא null. */
export function stationDays(months: Record<string, Record<string, number>>): Daily[] {
  return Object.entries(months).sort(([a], [b]) => a.localeCompare(b)).flatMap(([month, days]) => {
    const [y, m] = month.split('-').map(Number);
    return Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => {
      const d = String(i + 1).padStart(2, '0');
      return { date: `${month}-${d}`, mm: days[d] ?? null };
    });
  });
}
