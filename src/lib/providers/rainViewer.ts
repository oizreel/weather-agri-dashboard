import { getJson } from '../cache';

export interface RadarFrame { t: number; url: string }
export async function fetchRadar(): Promise<RadarFrame[]> {
  const r = await getJson<{ host: string; radar: { past: { time: number; path: string }[] } }>('https://api.rainviewer.com/public/weather-maps.json');
  return r.radar.past.map((f) => ({ t: f.time, url: `${r.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` }));
}
