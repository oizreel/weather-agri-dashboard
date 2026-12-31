import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from './Card';
import { fungalRisk, frostRisk, irrigation, sprayProblems, sprayWindows } from '../lib/calc/agri';
import { dayMonth, full, hhmm, isoDate, num, weekday } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast, Thresholds } from '../lib/types';

export default function Agri({ fc, now, today, th }: { fc: Loaded<Forecast>; now: number; today: number; th: Thresholds }) {
  const d = fc.data;
  if (!d) return <Card title="חקלאות" {...fc} />;
  const i = Math.max(0, d.hourly.findIndex((h) => h.t > now));
  const h = d.hourly[i];
  const day = d.daily[today];
  const frost = frostRisk(d.daily.slice(today, today + 7), th.frost);
  const fungal = fungalRisk(d.hourly.slice(Math.max(0, i - 48), i + 24));
  const felt = d.daily.slice(today, today + 7).flatMap((x) => (x.appMax == null ? [] : [x.appMax]));
  const heat = felt.length ? Math.max(...felt) : null;
  const heatLevel = heat == null ? 'לא ידוע' : heat >= th.heat ? 'גבוה' : heat >= th.heat - 5 ? 'בינוני' : 'נמוך';
  const bal = irrigation(d.daily, today);
  const windows = sprayWindows(d.hourly, d.daily, now, th).filter((w) => w.start < now + 5 * 86400);
  const level = (l: string) => (l === 'גבוה' ? 'var(--bad)' : l === 'בינוני' ? 'var(--warn)' : l === 'לא ידוע' ? 'var(--mut)' : 'var(--agri)');
  const tiles: [string, string, string, string][] = [
    ['ET₀ היום', `${num(day?.et0, 1)} מ״מ`, 'FAO-56', 'var(--agri)'],
    ['קרינה סולארית', `${num(h?.radiation)} W/m²`, 'בשעה הקרובה', 'var(--ink)'],
    ['מדד UV', num(h?.uv, 1), `מרבי היום ${num(day?.uvMax, 1)}`, 'var(--ink)'],
    ['סיכון לקרה', frost.level, `מינימום ${num(frost.min, 1)}° ב־7 ימים`, level(frost.level)],
    ['עומס חום', heatLevel, `מורגש מרבי ${num(heat)}°`, level(heatLevel)],
    ['מחלות פטרייתיות', fungal.level, `${fungal.wetHours} שעות לחות ב־72 שעות`, level(fungal.level)],
    ['לחץ ברומטרי', `${num(d.current.pressure)} hPa`, 'עכשיו', 'var(--ink)'],
    ['נקודת טל', `${num(d.current.dew, 1)}°`, 'עכשיו', 'var(--ink)'],
  ];
  const balance = d.daily.slice(today, today + 7).map((x) => ({ t: x.t, rain: x.precip, et0: x.et0 }));
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        {tiles.map(([k, v, n, c]) => <div key={k} className="card !gap-0.5"><span className="mut">{k}</span><b className="text-[22px]" style={{ color: c }}>{v}</b><span className="mut">{n}</span></div>)}
      </div>
      <Card title="חלונות ריסוס, 3 ימים (שעות אור)" kind="forecast" source={`רוח עד ${th.sprayWind} קמ״ש, משבים עד ${th.sprayGust}, ללא גשם ב־${th.sprayDryHours} השעות הבאות, לחות ${th.sprayRhMin}–${th.sprayRhMax}%, טמפ׳ ${th.sprayTempMin}–${th.sprayTempMax}°`} at={fc.at}>
        {d.daily.slice(today, today + 3).map((dd) => {
          const slots = d.hourly.map((x, k) => ({ x, k })).filter(({ x }) => dd.sunrise != null && x.t + 1800 >= dd.sunrise && x.t < dd.sunset!);
          return (
            <div key={dd.t} className="flex gap-2 items-center"><span className="w-16 text-[13px]">{weekday(dd.t)} {dayMonth(dd.t)}</span>
              <div className="flex-1 flex gap-0.5">{slots.map(({ x, k }) => {
                const why = sprayProblems(d.hourly, k, th);
                const ok = why?.length === 0;
                const gone = x.t < now - 3600;
                return <div key={x.t} title={`${hhmm(x.t)} · ${why == null ? 'חסר מידע' : ok ? 'מתאים' : why.join(', ')}`} className="flex-1 h-10 rounded flex flex-col items-center justify-center text-[11px]" style={{ background: ok ? 'var(--agri)' : 'var(--card2)', color: ok ? '#fff' : 'var(--mut)', opacity: gone ? 0.35 : 1 }}><b>{why == null ? '?' : ok ? '✓' : '✕'}</b><span className="hidden sm:inline">{hhmm(x.t).slice(0, 2)}</span></div>;
              })}</div>
            </div>
          );
        })}
        <span className="text-[13px]">{windows.length ? <>החלונות הקרובים: {windows.slice(0, 3).map((w) => `${full(w.start)}–${hhmm(w.end)}`).join(' · ')}</> : 'לא נמצא חלון של שעתיים לפחות ב־5 הימים הקרובים.'}</span>
      </Card>
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card title="טמפרטורת קרקע" kind="estimate" at={fc.at}>
          {([['פני השטח', h?.soil0], ['6 ס״מ', h?.soil6], ['18 ס״מ', h?.soil18], ['54 ס״מ', h?.soil54]] as const).map(([k, v]) => <div key={k} className="kv"><span className="mut">{k}</span><b dir="ltr">{num(v, 1)}°</b></div>)}
        </Card>
        <Card title="לחות קרקע (נפחית)" kind="estimate" at={fc.at} source="אינו תחליף לחיישן בשטח">
          {([['0–1 ס״מ', h?.sm0], ['1–3 ס״מ', h?.sm1], ['3–9 ס״מ', h?.sm3], ['9–27 ס״מ', h?.sm9], ['27–81 ס״מ', h?.sm27]] as const).map(([k, v]) => (
            <div key={k} className="flex gap-2 items-center text-[13px]"><span className="mut w-16">{k}</span><div className="flex-1 h-2 rounded-full bg-[var(--card2)]"><div className="h-full rounded-full bg-[var(--agri)]" style={{ width: `${Math.min(100, (v ?? 0) * 100)}%` }} /></div><b>{v == null ? '—' : `${num(v * 100)}%`}</b></div>
          ))}
        </Card>
        <Card title="גשם מול התאדות (ET₀)" kind="forecast" className="xl:col-span-2" at={fc.at}>
          <div dir="ltr" style={{ height: 150 }}><ResponsiveContainer>
            <BarChart data={balance} barGap={2}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="t" reversed tickFormatter={weekday} stroke="var(--line)" /><YAxis orientation="right" width={30} stroke="var(--line)" />
              <Tooltip cursor={false} content={({ active, payload }) => { const x = payload?.[0]?.payload; return active && x ? <div className="tooltip">{isoDate(x.t)}<br />גשם {num(x.rain, 1)} מ״מ<br />ET₀ {num(x.et0, 1)} מ״מ</div> : null; }} />
              <Bar dataKey="rain" fill="var(--rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} /><Bar dataKey="et0" fill="var(--agri)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer></div>
          <span className="mut"><b style={{ color: 'var(--rain)' }}>■</b> גשם <b style={{ color: 'var(--agri)' }}>■</b> ET₀</span>
          <span className="text-[13px]">14 יום (7 אחורה, 7 קדימה): גשם {num(bal.rain)} מ״מ, ET₀ {num(bal.et0)} מ״מ, מאזן <b dir="ltr">{num(bal.net)}</b> מ״מ</span>
          <span className="text-[13px]">הערכת השקיה: <b style={{ color: bal.net == null ? 'var(--mut)' : bal.net >= -5 ? 'var(--agri)' : 'var(--warn)' }}>{bal.advice}</b> <span className="mut">(מקדם גידול 1; יש לאמת בבדיקת קרקע)</span></span>
        </Card>
      </div>
    </div>
  );
}
