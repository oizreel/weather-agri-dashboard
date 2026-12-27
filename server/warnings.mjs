/** אזהרות IMS דרך MeteoAlarm (CC BY 4.0). */
import { inPolygon } from './geo.mjs';

const FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-israel';
const tag = (xml, name) => xml.match(new RegExp(`<(?:cap:)?${name}>([\\s\\S]*?)</(?:cap:)?${name}>`))?.[1]?.trim() ?? '';

export function parseFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    event: tag(e, 'event'), severity: tag(e, 'severity'), area: tag(e, 'areaDesc'),
    onset: Date.parse(tag(e, 'onset')) / 1000, expires: Date.parse(tag(e, 'expires')) / 1000,
    type: tag(e, 'message_type'), status: tag(e, 'status'),
    polygons: [...e.matchAll(/<cap:polygon>([\s\S]*?)<\/cap:polygon>/g)].map(([, p]) => p.trim().split(/\s+/).map((c) => c.split(',').map(Number))),
    cap: e.match(/type="application\/cap\+xml"\s+href="([^"]+)"/)?.[1] ?? '',
  }));
}

export const relevant = (entries, lat, lon, now) => entries.filter(
  (e) => e.status === 'Actual' && e.type !== 'Cancel' && e.expires > now && e.polygons.some((p) => inPolygon(lat, lon, p)));

let feed = { at: 0, entries: [] };
export async function warnings(lat, lon) {
  if (Date.now() - feed.at > 10 * 60_000) {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`פיד האזהרות החזיר ${res.status}`);
    feed = { at: Date.now(), entries: parseFeed(await res.text()) };
  }
  const list = relevant(feed.entries, lat, lon, Date.now() / 1000);
  return Promise.all(list.map(async (e) => {
    let description = '';
    try { description = tag(await (await fetch(e.cap, { signal: AbortSignal.timeout(10_000) })).text(), 'description'); } catch { /* התיאור אופציונלי */ }
    return { event: e.event, severity: e.severity, area: e.area, onset: e.onset, expires: e.expires, description, url: 'https://ims.gov.il/he/IMSwarnings' };
  }));
}
