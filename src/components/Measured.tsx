import { Card } from './Card';
import { Manual } from './Manual';
import { climate, covers, rainSystems, sumBetween, type Daily, type Sample } from '../lib/calc/rain';
import { full, num } from '../lib/format';
import type { StationRain } from '../lib/types';
import type { Loaded } from '../lib/useData';

export interface RainData { station: Loaded<StationRain>; model: Sample[]; daily: Daily[]; history?: Daily[]; historyError?: string; loading: boolean; today: string; now: number }

export function Measured({ rain, dryGap, placeId }: { rain: RainData; dryGap: number; placeId: string }) {
  const { station, model, daily, history, loading, today, now } = rain;
  const st = station.data;
  const series: Sample[] = st ? st.hours : model;
  const system = rainSystems(series.filter((x) => x.t <= now), dryGap).at(-1);
  const sumDays = (prefixFrom: string) => daily.filter((d) => d.date >= prefixFrom && d.date <= today).reduce((a, d) => a + (d.mm ?? 0), 0);
  const month = st ? sumBetween(series, Date.parse(`${today.slice(0, 7)}-01T00:00:00+02:00`) / 1000, now) : sumDays(`${today.slice(0, 7)}-01`);
  const seasonStart = `${Number(today.slice(5, 7)) >= 9 ? today.slice(0, 4) : Number(today.slice(0, 4)) - 1}-09-01`;
  const season = st ? sumBetween(series, st.from, now) : sumDays(seasonStart);
  const modelComplete = covers(daily, seasonStart, today);
  const seasonComplete = st ? st.complete : modelComplete;
  // ההשוואה לממוצע תמיד מודל מול מודל, כדי לא להשוות תחנה לניתוח לאחור
  const cl = history && climate(history, today);
  const modelSeason = sumDays(seasonStart);
  const pct = cl && cl.seasonToDateAvg > 0 && modelComplete ? Math.round((modelSeason / cl.seasonToDateAvg) * 100) : null;
  const tiles: [string, number | null][] = [
    ['שעה אחרונה', sumBetween(series, now - 3600, now)], ['6 שעות', sumBetween(series, now - 6 * 3600, now)],
    ['24 שעות', sumBetween(series, now - 24 * 3600, now)], ['72 שעות', sumBetween(series, now - 72 * 3600, now)],
    ['מערכת אחרונה', system?.mm ?? null], ['החודש', st || covers(daily, `${today.slice(0, 7)}-01`, today) ? month : null],
  ];
  return (
    <Card title="גשם שהצטבר" kind={st ? 'observation' : 'estimate'} loading={!st && !model.length && station.loading}
      source={st ? 'מקור: השירות המטאורולוגי (שמ"ט)' : 'Open-Meteo (מודל, לא מד גשם)'} at={st ? st.updatedAt * 1000 : undefined}>
      {st ? (
        <div className="tile text-[12px]"><b>{st.station.name}</b><span className="mut">{st.station.distanceKm} ק״מ מהיישוב · מדידה אחרונה {full(st.updatedAt)}{st.complete ? '' : ' · חלק מהחודשים חסרים'}</span></div>
      ) : (
        <div className="tile mut">אין כרגע מדידת תחנה{station.error ? ` (${station.error})` : ''}. הערכים הם אומדן מודל לנקודת היישוב.</div>
      )}
      <Manual placeId={placeId} />
      <div className="grid grid-cols-2 gap-2">
        {tiles.map(([k, v]) => <div key={k} className="tile"><span className="mut">{k}</span><b className="text-[22px]" style={{ color: 'var(--rain)' }}>{num(series.length ? v : null, 1)} <small className="text-xs">מ״מ</small></b></div>)}
      </div>
      {system && <span className="mut">מערכת אחרונה: {full(system.start)} – {full(system.end)} (הפרדה: {dryGap} שעות ללא גשם)</span>}
      {!system && series.length > 0 && <span className="mut">לא זוהתה מערכת גשם בטווח הנתונים</span>}
      <span className="text-[13px]">העונה: <b>{seasonComplete ? `${num(season, 1)} מ״מ` : loading ? 'טוען…' : 'חסרים נתונים'}</b></span>
      {pct != null ? (
        <>
          <span className="text-[13px]">מול הממוצע לתאריך: <b>{pct}%</b> <span className="mut">(מודל: {num(modelSeason)} מול {num(cl!.seasonToDateAvg)} מ״מ, {cl!.seasons} עונות)</span></span>
          <div className="h-2 rounded-full overflow-hidden bg-[var(--card2)]"><div className="h-full bg-[var(--rain)]" style={{ width: `${Math.min(100, pct)}%` }} /></div>
        </>
      ) : <span className="mut">ההשוואה לממוצע הרב־שנתי אינה זמינה{rain.historyError ? `: ${rain.historyError}` : ' עדיין'}</span>}
    </Card>
  );
}
