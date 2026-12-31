/** מתאם לתחנות IMS (Envista). הטוקן נשאר בשרת. חודשים שהסתיימו נשמרים בדיסק. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { distanceKm } from './geo.mjs';

const BASE = 'https://api.ims.gov.il/v1/envista';
const DATA = new URL('../data/', import.meta.url);

async function api(path) {
  const res = await fetch(BASE + path, { headers: { Authorization: `ApiToken ${process.env.IMS_TOKEN}` }, signal: AbortSignal.timeout(60_000) });
  if (res.status === 204) return { data: [] };
  if (!res.ok) throw new Error(`IMS החזיר ${res.status}`);
  return res.json();
}

/** לפי התיעוד, הזמן הוא תמיד שעון חורף (UTC+2), גם כשהסיומת אומרת +03:00. */
export const imsTime = (s) => Date.parse(s.slice(0, 19) + '+02:00') / 1000;

/** דגימות 10 דקות → סכומים שעתיים; t = סוף השעה. */
export function toHourly(rows) {
  const hours = new Map();
  for (const r of rows) {
    const c = r.channels?.find((x) => x.name === 'Rain');
    if (!c || c.valid === false || c.status !== 1 || !(c.value >= 0)) continue;
    const t = Math.ceil(imsTime(r.datetime) / 3600) * 3600;
    hours.set(t, (hours.get(t) ?? 0) + c.value);
  }
  return [...hours].sort((a, b) => a[0] - b[0]).map(([t, mm]) => ({ t, mm: Math.round(mm * 10) / 10 }));
}

export function nearest(stations, lat, lon, forcedId) {
  return stations
    .map((s) => ({ s, rain: s.monitors?.find((m) => m.name === 'Rain' && m.active !== false) }))
    .filter(({ s, rain }) => rain && s.active !== false && s.location?.latitude != null && (!forcedId || s.stationId === forcedId))
    .map(({ s, rain }) => ({ id: s.stationId, name: s.name, channel: rain.channelId, lat: s.location.latitude, lon: s.location.longitude, distanceKm: Math.round(distanceKm(lat, lon, s.location.latitude, s.location.longitude) * 10) / 10 }))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];
}

let stations = { at: 0, list: [] };
const live = new Map();

async function month(st, y, m, finished) {
  const key = `${st.id}-${y}-${String(m).padStart(2, '0')}`;
  const file = new URL(`${key}.json`, DATA);
  if (finished) { try { return JSON.parse(await readFile(file, 'utf8')); } catch { /* עוד לא נשמר */ } }
  const hit = live.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.hours;
  const hours = toHourly((await api(`/stations/${st.id}/data/${st.channel}/monthly/${y}/${String(m).padStart(2, '0')}`)).data ?? []);
  live.set(key, { at: Date.now(), hours });
  if (finished) { await mkdir(DATA, { recursive: true }); await writeFile(file, JSON.stringify(hours)); }
  return hours;
}

export async function stationRain(lat, lon, from) {
  if (!process.env.IMS_TOKEN) { const e = new Error('לא הוגדר טוקן IMS'); e.status = 501; throw e; }
  if (Date.now() - stations.at > 24 * 3600_000) stations = { at: Date.now(), list: await api('/stations') };
  const st = nearest(stations.list, lat, lon, Number(process.env.IMS_STATION_ID) || undefined);
  if (!st) throw new Error('לא נמצאה תחנה פעילה עם מד גשם');
  const now = new Date();
  const hours = [];
  let complete = true;
  for (let d = new Date(`${from}T00:00:00Z`); d <= now; d.setUTCMonth(d.getUTCMonth() + 1, 1)) {
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
    const finished = Date.UTC(y, m, 2) < now.getTime();
    try { hours.push(...(await month(st, y, m, finished))); } catch { complete = false; }
  }
  if (!hours.length) throw new Error('לא התקבלו נתוני גשם מהתחנה');
  const { channel, ...station } = st;
  return { station, hours, updatedAt: hours.at(-1).t, from: Date.parse(from) / 1000, complete };
}

/** יום נחשב מדוד רק אם יש בו לפחות 90% מדגימות 10 הדקות; אחרת הוא חסר, לא יבש. */
export function toDaily(rows) {
  const days = new Map();
  for (const r of rows) {
    const c = r.channels?.find((x) => x.name === 'Rain');
    if (!c || c.valid === false || c.status !== 1 || !(c.value >= 0)) continue;
    const day = r.datetime.slice(8, 10);
    const d = days.get(day) ?? { n: 0, mm: 0 };
    days.set(day, d);
    d.n++; d.mm += c.value;
  }
  return Object.fromEntries([...days].filter(([, d]) => d.n >= 130).sort().map(([k, d]) => [k, Math.round(d.mm * 10) / 10]));
}

/**
 * חודשי ספטמבר–מאי של `seasons` העונות שהסתיימו, כסכומים יומיים.
 * חודש שכבר נמשך לא נמשך שוב; מה שלא הספיק עד deadline יושלם בריצה הבאה.
 */
export async function stationHistory(lat, lon, seasonStart, previous, { seasons = 15, deadline = Infinity, pause = 300 } = {}) {
  if (!process.env.IMS_TOKEN) throw new Error('לא הוגדר טוקן IMS');
  if (Date.now() - stations.at > 24 * 3600_000) stations = { at: Date.now(), list: await api('/stations') };
  const st = nearest(stations.list, lat, lon, Number(process.env.IMS_STATION_ID) || undefined);
  if (!st) throw new Error('לא נמצאה תחנה פעילה עם מד גשם');
  const months = previous?.station?.id === st.id ? { ...previous.months } : {};
  const first = Number(seasonStart.slice(0, 4));
  let pending = 0, failed = 0;
  for (let season = first - 1; season >= first - seasons; season--) {
    for (const m of [9, 10, 11, 12, 1, 2, 3, 4, 5]) {
      const y = m >= 9 ? season : season + 1, mm = String(m).padStart(2, '0');
      const key = `${y}-${mm}`;
      if (months[key]) continue;
      // אחרי כמה כשלונות רצופים אין טעם להמשיך להעמיס על המקור
      if (Date.now() > deadline || failed >= 5) { pending++; continue; }
      try {
        months[key] = toDaily((await api(`/stations/${st.id}/data/${st.channel}/monthly/${y}/${mm}`)).data ?? []);
        failed = 0;
      } catch (e) { pending++; failed++; console.log(`${st.name} ${key}: ${e.message}`); }
      await new Promise((r) => setTimeout(r, pause));
    }
  }
  const { channel, ...station } = st;
  return { station, months, pending };
}
