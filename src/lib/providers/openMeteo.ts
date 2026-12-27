import { getJson } from '../cache';
import type { Day, Forecast, Hour, Place } from '../types';

const HOURLY: [keyof Hour, string][] = [
  ['temp', 'temperature_2m'], ['apparent', 'apparent_temperature'], ['rh', 'relative_humidity_2m'], ['dew', 'dew_point_2m'],
  ['precip', 'precipitation'], ['prob', 'precipitation_probability'], ['cloud', 'cloud_cover'], ['pressure', 'pressure_msl'],
  ['wind', 'wind_speed_10m'], ['windDir', 'wind_direction_10m'], ['gust', 'wind_gusts_10m'],
  ['soil0', 'soil_temperature_0cm'], ['soil6', 'soil_temperature_6cm'], ['soil18', 'soil_temperature_18cm'], ['soil54', 'soil_temperature_54cm'],
  ['sm0', 'soil_moisture_0_to_1cm'], ['sm1', 'soil_moisture_1_to_3cm'], ['sm3', 'soil_moisture_3_to_9cm'], ['sm9', 'soil_moisture_9_to_27cm'], ['sm27', 'soil_moisture_27_to_81cm'],
  ['et0', 'et0_fao_evapotranspiration'], ['radiation', 'shortwave_radiation'], ['uv', 'uv_index'],
];
const DAILY: [keyof Day, string][] = [
  ['tmax', 'temperature_2m_max'], ['tmin', 'temperature_2m_min'], ['precip', 'precipitation_sum'], ['prob', 'precipitation_probability_max'],
  ['et0', 'et0_fao_evapotranspiration'], ['sunrise', 'sunrise'], ['sunset', 'sunset'], ['uvMax', 'uv_index_max'],
  ['windMax', 'wind_speed_10m_max'], ['gustMax', 'wind_gusts_10m_max'], ['appMax', 'apparent_temperature_max'], ['code', 'weather_code'],
];
const CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,cloud_cover,pressure_msl,dew_point_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code';

type Series = Record<string, (number | null)[]> & { time: number[] };
interface Raw { timezone: string; elevation: number; current: Record<string, number>; hourly: Series; daily: Series }

export const PAST_DAYS = 31;

function rows<T>(series: Series, map: [keyof T, string][]): T[] {
  return series.time.map((t, i) => Object.fromEntries([['t', t], ...map.map(([k, v]) => [k, series[v]?.[i] ?? null])]) as T);
}

export function parseForecast(raw: Raw, fetchedAt = Date.now()): Forecast {
  const c = raw.current;
  return {
    fetchedAt, timezone: raw.timezone, elevation: raw.elevation,
    current: { t: c.time, temp: c.temperature_2m, apparent: c.apparent_temperature, rh: c.relative_humidity_2m, cloud: c.cloud_cover, pressure: c.pressure_msl, dew: c.dew_point_2m, wind: c.wind_speed_10m, windDir: c.wind_direction_10m, gust: c.wind_gusts_10m, code: c.weather_code },
    hourly: rows<Hour>(raw.hourly, HOURLY),
    daily: rows<Day>(raw.daily, DAILY),
  };
}

export async function fetchForecast(p: Place): Promise<Forecast> {
  const q = new URLSearchParams({
    latitude: String(p.lat), longitude: String(p.lon), timezone: 'auto', timeformat: 'unixtime',
    forecast_days: '10', past_days: String(PAST_DAYS), current: CURRENT,
    hourly: HOURLY.map((x) => x[1]).join(','), daily: DAILY.map((x) => x[1]).join(','),
  });
  return parseForecast(await getJson<Raw>(`https://api.open-meteo.com/v1/forecast?${q}`));
}

/** סכומי גשם יומיים מניתוח לאחור (ERA5): אומדן, לא מדידה. */
export async function fetchDailyRain(p: Place, start: string, end: string): Promise<{ date: string; mm: number | null }[]> {
  const q = new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lon), timezone: 'auto', start_date: start, end_date: end, daily: 'precipitation_sum' });
  const r = await getJson<{ daily: { time: string[]; precipitation_sum: (number | null)[] } }>(`https://archive-api.open-meteo.com/v1/archive?${q}`);
  return r.daily.time.map((date, i) => ({ date, mm: r.daily.precipitation_sum[i] }));
}

export async function searchPlaces(name: string): Promise<Place[]> {
  const q = new URLSearchParams({ name, language: 'he', count: '8' });
  const r = await getJson<{ results?: { id: number; name: string; latitude: number; longitude: number; country?: string; admin1?: string }[] }>(`https://geocoding-api.open-meteo.com/v1/search?${q}`);
  return (r.results ?? []).map((x) => ({ id: String(x.id), name: x.name, region: [x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude }));
}

/** רשת נקודות סביב היישוב, להצגת תנועת המשקעים הצפויה לפי המודל. */
export interface Grid { step: number; cells: { lat: number; lon: number; mm: (number | null)[] }[]; times: number[] }
export async function fetchRainGrid(p: Place): Promise<Grid> {
  const step = 0.25, n = 4;
  const pts: [number, number][] = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) pts.push([+(p.lat + i * step).toFixed(3), +(p.lon + j * step).toFixed(3)]);
  const q = new URLSearchParams({ latitude: pts.map((x) => x[0]).join(','), longitude: pts.map((x) => x[1]).join(','), hourly: 'precipitation', forecast_hours: '7', timeformat: 'unixtime' });
  const r = await getJson<{ hourly: { time: number[]; precipitation: (number | null)[] } }[]>(`https://api.open-meteo.com/v1/forecast?${q}`);
  return { step, times: r[0].hourly.time, cells: r.map((x, k) => ({ lat: pts[k][0], lon: pts[k][1], mm: x.hourly.precipitation })) };
}
