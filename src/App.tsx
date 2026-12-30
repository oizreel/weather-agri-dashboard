import { lazy, Suspense, useEffect, useState } from 'react';
import { Alerts } from './components/Alerts';
import { Current } from './components/Current';
import { Header } from './components/Header';
import { Measured, type RainData } from './components/Measured';
import { Settings } from './components/Settings';
import { TenDays } from './components/TenDays';
import { seasonStartYear, type Daily } from './lib/calc/rain';
import { isoDate, setZone } from './lib/format';
import { fetchDailyRain, fetchForecast, fetchStationRain, fetchWarnings } from './lib/providers';
import { DEFAULT_THRESHOLDS, type Place } from './lib/types';
import { useData, useStored } from './lib/useData';

const Hourly = lazy(() => import('./components/Hourly').then((m) => ({ default: m.Hourly })));
const Wind = lazy(() => import('./components/Wind').then((m) => ({ default: m.Wind })));
const RadarMap = lazy(() => import('./components/RadarMap'));
const Agri = lazy(() => import('./components/Agri'));
const History = lazy(() => import('./components/History'));

const YARDENA: Place = { id: '293232', name: 'ירדנה', region: 'עמק המעיינות, ישראל', lat: 32.56553, lon: 35.56458 };
const TABS = ['סקירה כללית', 'חקלאות', 'נתונים היסטוריים'];
const DAY = 86400_000;
/** פרסום סטטי (GitHub Pages): אין שרת, ולכן אין תחנת IMS ואין פיד אזהרות. */
const STATIC = import.meta.env.VITE_STATIC === '1';

export default function App() {
  const [place, setPlace] = useStored<Place>('pref:place', YARDENA);
  const [favorites, setFavorites] = useStored<Place[]>('pref:favorites', [YARDENA]);
  const [theme, setTheme] = useStored<'dark' | 'light'>('pref:theme', 'dark');
  const [stored, setTh] = useStored('pref:thresholds', DEFAULT_THRESHOLDS);
  const th = { ...DEFAULT_THRESHOLDS, ...stored };
  const [tab, setTab] = useState(0);
  const [clock, setClock] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setClock(Date.now()), 60_000); return () => clearInterval(id); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { document.title = `${place.name} · מזג אוויר וחקלאות`; }, [place]);

  const fc = useData(`fc:${place.id}`, 15 * 60_000, () => fetchForecast(place));
  if (fc.data) setZone(fc.data.timezone);
  const now = clock / 1000;
  const today = isoDate(now);
  const todayIndex = Math.max(0, fc.data?.daily.findIndex((d) => isoDate(d.t) === today) ?? 0);

  // היסטוריה: 30 עונות שהסתיימו (נשמר לחודש) + העונה הנוכחית עד לפני 6 ימים
  const season = seasonStartYear(today);
  const history = useData(`hist:${place.id}:${season}`, 30 * DAY, () => fetchDailyRain(place, `${season - 30}-09-01`, `${season}-08-31`));
  const until = isoDate(now - 6 * 86400);
  const current = useData(until >= `${season}-09-01` ? `season:${place.id}:${season}` : null, 6 * 3600_000, () => fetchDailyRain(place, `${season}-09-01`, until));
  const seasonStart = `${season}-09-01`;
  const station = useData(STATIC ? null : `ims:${place.id}:${season}`, 10 * 60_000, () => fetchStationRain(place, seasonStart));
  const warnings = useData(STATIC ? null : `warn:${place.id}`, 10 * 60_000, () => fetchWarnings(place));

  const byDate = new Map<string, number | null>((current.data ?? []).map((d) => [d.date, d.mm]));
  fc.data?.daily.forEach((d) => { const date = isoDate(d.t); if (date <= today && date >= seasonStart && d.precip != null) byDate.set(date, d.precip); });
  // היום: רק מה שכבר ירד, לא התחזית להמשך היום
  const model = fc.data?.hourly.filter((h) => h.precip != null && h.t <= now).map((h) => ({ t: h.t, mm: h.precip! })) ?? [];
  if (fc.data) byDate.set(today, model.filter((s) => isoDate(s.t - 1) === today).reduce((a, s) => a + s.mm, 0));
  const daily: Daily[] = [...byDate].map(([date, mm]) => ({ date, mm })).sort((a, b) => a.date.localeCompare(b.date));
  const rain: RainData = { station, model, daily, history: history.data, historyError: history.error, loading: fc.loading || current.loading, today, now };

  const toggleFavorite = () => setFavorites(favorites.some((f) => f.id === place.id) ? favorites.filter((f) => f.id !== place.id) : [...favorites, place]);
  const refresh = () => [fc, history, current, station, warnings].forEach((x) => x.reload());

  return (
    <div className="max-w-[1500px] mx-auto p-3 sm:p-4 flex flex-col gap-3">
      <Header place={place} favorites={favorites} onSelect={setPlace} onToggleFavorite={toggleFavorite} theme={theme} onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} onRefresh={refresh} />
      <nav className="flex flex-wrap gap-2" aria-label="אזורים">
        {TABS.map((t, i) => <button key={t} className={`btn ${tab === i ? 'on' : ''}`} aria-current={tab === i} onClick={() => setTab(i)}>{t}</button>)}
      </nav>
      <Suspense fallback={<div className="card mut">טוען…</div>}>
        {tab === 0 && (
          <>
            <Alerts fc={fc} warnings={warnings} now={now} today={todayIndex} th={th} />
            {STATIC && <div className="mut">בגרסה המקוונת אין אזהרות רשמיות ואין מדידות תחנה. <a className="underline" href="https://ims.gov.il/he/IMSwarnings" target="_blank" rel="noreferrer">לאזהרות באתר השירות המטאורולוגי</a></div>}
            <div className="grid gap-3 xl:grid-cols-[300px_minmax(0,1fr)_300px]">
              <Current fc={fc} today={todayIndex} lat={place.lat} />
              <Suspense fallback={<div className="card mut">טוען מפה…</div>}><RadarMap place={place} station={station.data?.station} /></Suspense>
              <Measured rain={rain} dryGap={th.dryGap} placeId={place.id} />
            </div>
            <Suspense fallback={<div className="card mut">טוען גרף…</div>}><Hourly fc={fc} now={now} th={th} /></Suspense>
            <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <TenDays fc={fc} today={todayIndex} />
              <Suspense fallback={<div className="card mut">טוען…</div>}><Wind fc={fc} now={now} th={th} /></Suspense>
            </div>
          </>
        )}
        {tab === 1 && <Agri fc={fc} now={now} today={todayIndex} th={th} />}
        {tab === 2 && <History rain={rain} dryGap={th.dryGap} />}
      </Suspense>
      <Settings value={th} onChange={setTh} />
      {!STATIC && <div className="text-[13px]">חלק מהנתונים מקורם בשירות המטאורולוגי (שמ״ט). השמ״ט אינו נושא באחריות כלשהי למידע או לשימוש בו, ואינו צד לפרסומו.</div>}
      <footer className="mut">נתוני מזג אוויר: <a className="underline" href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0) · מכ״ם: <a className="underline" href="https://www.rainviewer.com/">RainViewer</a> {!STATIC && '· אזהרות: IMS דרך MeteoAlarm (CC BY 4.0) '}· מפה: © OpenStreetMap. לשימוש אישי בלבד.</footer>
    </div>
  );
}
