/** מקורות שלא ניתן למשוך ישירות מהדפדפן (טוקן מוגן / אין CORS): דרך השרת, או מקבצים שנוצרו מראש. */
import places from '../../data/places.json';
import { getJson } from '../cache';
import type { Place, StationHistory, StationRain, Warning } from '../types';

const STATIC = import.meta.env.VITE_STATIC === '1';
/** אזהרות ישנות מזה לא מוצגות, כדי ש"אין אזהרות" לא יסתמך על נתון ישן. */
const WARNINGS_MAX_AGE = 3 * 3600_000;

export interface Snapshot<T> { generatedAt: number; data?: T; error?: string }

export function unpack<T>(s: Snapshot<T>, maxAge = Infinity, now = Date.now()): T {
  if (s.data === undefined) throw new Error(s.error ?? 'אין נתונים');
  if (now - s.generatedAt > maxAge) throw new Error('העדכון האחרון ישן מדי');
  return s.data;
}

async function snapshot<T>(kind: 'rain' | 'warnings' | 'history', p: Place, maxAge?: number) {
  if (!places.some((x) => x.id === p.id)) throw new Error(`בגרסה המקוונת זמין רק ל${places.map((x) => x.name).join(', ')}`);
  return unpack(await getJson<Snapshot<T>>(`${import.meta.env.BASE_URL}data/${kind}-${p.id}.json`), maxAge);
}

export const fetchWarnings = (p: Place) => STATIC
  ? snapshot<Warning[]>('warnings', p, WARNINGS_MAX_AGE)
  : getJson<Warning[]>(`/api/warnings?lat=${p.lat}&lon=${p.lon}`);
export const fetchStationRain = (p: Place, seasonStart: string) => STATIC
  ? snapshot<StationRain>('rain', p)
  : getJson<StationRain>(`/api/ims/rain?lat=${p.lat}&lon=${p.lon}&from=${seasonStart}`);
/** שנים קודמות נבנות רק בתהליך הפרסום, ולכן זמינות רק בגרסה המקוונת. */
export const fetchStationHistory = (p: Place) => STATIC
  ? snapshot<StationHistory>('history', p)
  : Promise.reject(new Error('היסטוריית תחנה זמינה רק בגרסה המקוונת'));
