import { frostRisk, sprayWindows } from '../lib/calc/agri';
import { sumBetween } from '../lib/calc/rain';
import { dayMonth, full, num, weekday } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast, Thresholds, Warning } from '../lib/types';

const EVENTS: Record<string, string> = { 'RAIN-FLOOD': 'גשם והצפות', RAIN: 'גשם', FLOOD: 'שיטפונות', WIND: 'רוחות', FOG: 'ערפל', THUNDERSTORM: 'סופות רעמים', 'HIGH-TEMPERATURE': 'חום', 'LOW-TEMPERATURE': 'קור', 'SNOW-ICE': 'שלג וקרח', 'COASTAL EVENT': 'ים סוער', 'FOREST-FIRE': 'שריפות' };

export function Alerts({ fc, warnings, now, today, th }: { fc: Loaded<Forecast>; warnings: Loaded<Warning[]>; now: number; today: number; th: Thresholds }) {
  const items: { key: string; color: string; title: string; sub: string; href?: string }[] = [];
  warnings.data?.filter((w) => w.expires > now).forEach((w, i) => items.push({
    key: 'w' + i, color: w.severity === 'Severe' || w.severity === 'Extreme' ? 'var(--bad)' : 'var(--warn)',
    title: `אזהרה רשמית: ${EVENTS[w.event] ?? w.event}`, sub: `${full(w.onset)} – ${full(w.expires)}`, href: w.url,
  }));
  const d = fc.data;
  if (d) {
    const next = d.hourly.filter((h) => h.t > now);
    const rain = sumBetween(next.filter((h) => h.precip != null).map((h) => ({ t: h.t, mm: h.precip! })), now, now + 86400);
    if (rain >= th.rain24) items.push({ key: 'rain', color: 'var(--rain)', title: 'גשם משמעותי צפוי', sub: `${num(rain)} מ״מ ב־24 השעות הקרובות` });
    const gust = next.slice(0, 48).filter((h) => (h.gust ?? 0) >= th.gust);
    if (gust.length) items.push({ key: 'wind', color: 'var(--wind)', title: `משבים עד ${num(Math.max(...gust.map((h) => h.gust!)))} קמ״ש`, sub: `החל מ־${full(gust[0].t)}` });
    const frost = frostRisk(d.daily.slice(today, today + 7), th.frost);
    if (frost.level === 'גבוה') items.push({ key: 'frost', color: 'var(--rain)', title: 'חשש לקרה', sub: `מינימום ${num(frost.min)}° ב־${weekday(frost.t!)} ${dayMonth(frost.t!)}` });
    const hot = d.daily.slice(today, today + 7).find((x) => (x.appMax ?? -99) >= th.heat);
    if (hot) items.push({ key: 'heat', color: 'var(--temp)', title: 'עומס חום', sub: `טמפרטורה מורגשת עד ${num(hot.appMax)}°` });
    const w = sprayWindows(d.hourly, d.daily, now, th).find((x) => x.start < now + 86400);
    if (!w) items.push({ key: 'spray', color: 'var(--bad)', title: 'אין חלון ריסוס', sub: 'לא נמצאו תנאים מתאימים ב־24 השעות הקרובות' });
  }
  return (
    <div className="flex flex-wrap gap-3" aria-label="התראות">
      {items.map((a) => (
        <div key={a.key} className="card !py-2.5 !gap-0 flex-1 basis-56" style={{ borderInlineStart: `4px solid ${a.color}` }}>
          <b className="text-[13px]">{a.title}</b><span className="mut">{a.sub}</span>
          {a.href && <a className="text-xs underline" href={a.href} target="_blank" rel="noreferrer">לפרטים באתר IMS</a>}
        </div>
      ))}
      {!items.length && d && <div className="card !py-2.5 flex-1 mut">אין התראות לפי הספים שהוגדרו{warnings.data ? ' ואין אזהרות רשמיות לאזור' : ''}.</div>}
      {warnings.error && <div role="alert" className="card !py-2.5 basis-56 mut">אזהרות רשמיות לא זמינות: {warnings.error}</div>}
    </div>
  );
}
