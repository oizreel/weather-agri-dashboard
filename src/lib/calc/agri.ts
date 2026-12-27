import type { Day, Hour, Thresholds } from '../types';
import { WET } from './rain';

/** שעה מתאימה לריסוס. מחזיר רשימת סיבות לפסילה; ריקה = מתאים; null = חסר מידע. */
export function sprayProblems(hours: Hour[], i: number, th: Thresholds): string[] | null {
  const h = hours[i];
  const next = hours.slice(i, i + th.sprayDryHours + 1);
  if (h.wind == null || h.gust == null || h.rh == null || h.temp == null || next.length <= th.sprayDryHours || next.some((x) => x.precip == null)) return null;
  const why: string[] = [];
  if (h.wind > th.sprayWind) why.push('רוח');
  if (h.gust > th.sprayGust) why.push('משבים');
  if (next.some((x) => x.precip! >= WET)) why.push('גשם');
  if (h.rh < th.sprayRhMin || h.rh > th.sprayRhMax) why.push('לחות');
  if (h.temp < th.sprayTempMin || h.temp > th.sprayTempMax) why.push('טמפרטורה');
  return why;
}

export interface Window { start: number; end: number }
/** רצפים של שעות אור מתאימות (לפחות שעתיים). */
export function sprayWindows(hours: Hour[], days: Day[], from: number, th: Thresholds): Window[] {
  const out: Window[] = [];
  let cur: Window | null = null;
  const light = (t: number) => days.some((d) => d.sunrise != null && d.sunset != null && t >= d.sunrise && t < d.sunset);
  hours.forEach((h, i) => {
    const ok = h.t >= from && light(h.t) && sprayProblems(hours, i, th)?.length === 0;
    if (ok) { if (cur) cur.end = h.t + 3600; else cur = { start: h.t, end: h.t + 3600 }; }
    else if (cur) { out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out.filter((w) => w.end - w.start >= 7200);
}

export type Level = 'נמוך' | 'בינוני' | 'גבוה' | 'לא ידוע';

/** היוריסטיקה: שעות של לחות ≥90% ב-10°–25° (תנאי רטיבות עלים). אינה מודל מחלה לגידול מסוים. */
export function fungalRisk(hours: Hour[]): { level: Level; wetHours: number } {
  const known = hours.filter((h) => h.rh != null && h.temp != null);
  if (known.length < 24) return { level: 'לא ידוע', wetHours: 0 };
  const wetHours = known.filter((h) => h.rh! >= 90 && h.temp! >= 10 && h.temp! <= 25).length;
  return { level: wetHours >= 18 ? 'גבוה' : wetHours >= 8 ? 'בינוני' : 'נמוך', wetHours };
}

export function frostRisk(days: Day[], threshold: number): { level: Level; min: number | null; t: number | null } {
  const known = days.filter((d) => d.tmin != null);
  if (!known.length) return { level: 'לא ידוע', min: null, t: null };
  const low = known.reduce((a, b) => (b.tmin! < a.tmin! ? b : a));
  return { level: low.tmin! <= threshold ? 'גבוה' : low.tmin! <= threshold + 2 ? 'בינוני' : 'נמוך', min: low.tmin, t: low.t };
}

export interface Balance { rain: number | null; et0: number | null; net: number | null; advice: string }
/** מאזן גשם–ET₀ של 7 ימים אחורה ו-7 קדימה (מקדם גידול 1). */
export function irrigation(days: Day[], todayIndex: number): Balance {
  const range = days.slice(Math.max(0, todayIndex - 7), todayIndex + 7);
  if (!range.length || range.some((d) => d.precip == null || d.et0 == null)) return { rain: null, et0: null, net: null, advice: 'חסרים נתונים להערכה' };
  const rain = range.reduce((a, d) => a + d.precip!, 0);
  const et0 = range.reduce((a, d) => a + d.et0!, 0);
  const net = rain - et0;
  const advice = net >= -5 ? 'כנראה אין צורך' : net >= -20 ? 'כדאי לבדוק את הקרקע' : 'כנראה נדרשת השקיה';
  return { rain: Math.round(rain * 10) / 10, et0: Math.round(et0 * 10) / 10, net: Math.round(net * 10) / 10, advice };
}
