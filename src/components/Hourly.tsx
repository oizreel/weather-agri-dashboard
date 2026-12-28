import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from './Card';
import { intensity, rainSystems, sumBetween, WET } from '../lib/calc/rain';
import { full, hhmm, num } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast, Thresholds } from '../lib/types';

export function Hourly({ fc, now, th }: { fc: Loaded<Forecast>; now: number; th: Thresholds }) {
  const [table, setTable] = useState(false);
  const all = fc.data?.hourly ?? [];
  const next = all.filter((h) => h.t > now).slice(0, 48);
  const samples = all.filter((h) => h.precip != null).map((h) => ({ t: h.t, mm: h.precip! }));
  const coming = rainSystems(samples, th.dryGap).find((s) => s.end > now && s.mm >= 0.2);
  const week = sumBetween(samples, now, now + 7 * 86400);
  const axis = <XAxis dataKey="t" reversed tickFormatter={hhmm} interval={5} stroke="var(--line)" />;
  const tip = (
    <Tooltip content={({ active, payload }) => {
      const h = payload?.[0]?.payload;
      return active && h ? <div className="tooltip"><b>{full(h.t)}</b><div>{num(h.temp, 1)}° · מורגש {num(h.apparent, 1)}°</div><div>{num(h.precip, 1)} מ״מ ({intensity(h.precip ?? 0)}) · {num(h.prob)}% סיכוי</div></div> : null;
    }} />
  );
  const chart = (title: string, height: number, body: React.ReactElement) => (
    <div><span className="mut">{title}</span><div dir="ltr" style={{ height }}><ResponsiveContainer>{body}</ResponsiveContainer></div></div>
  );
  return (
    <Card title="48 השעות הקרובות" kind="forecast" source="Open-Meteo" {...fc} actions={<button className="btn" onClick={() => setTable(!table)}>{table ? 'גרפים' : 'טבלה'}</button>}>
      {!fc.data ? null : table ? (
        <div className="max-h-96 overflow-auto"><table className="w-full text-[13px] text-center">
          <thead><tr className="mut"><th>זמן</th><th>טמפ׳</th><th>גשם (מ״מ)</th><th>סיכוי</th><th>רוח</th></tr></thead>
          <tbody>{next.map((h) => <tr key={h.t} className="border-t border-[var(--line)]"><td>{full(h.t)}</td><td dir="ltr">{num(h.temp, 1)}°</td><td>{num(h.precip, 1)}</td><td>{num(h.prob)}%</td><td>{num(h.wind)}</td></tr>)}</tbody>
        </table></div>
      ) : (
        <>
          {chart('טמפרטורה (°C)', 150, <AreaChart data={next} syncId="h"><CartesianGrid stroke="var(--line)" vertical={false} />{axis}<YAxis orientation="right" width={32} domain={['dataMin - 2', 'dataMax + 2']} tickFormatter={(v) => num(v)} stroke="var(--line)" />{tip}<Area dataKey="temp" type="monotone" stroke="var(--temp)" strokeWidth={2} fill="var(--temp)" fillOpacity={0.14} isAnimationActive={false} /></AreaChart>)}
          {chart('כמות גשם (מ״מ לשעה)', 120, <BarChart data={next} syncId="h"><CartesianGrid stroke="var(--line)" vertical={false} />{axis}<YAxis orientation="right" width={32} domain={[0, (max: number) => Math.max(2, Math.ceil(max))]} stroke="var(--line)" />{tip}<Bar dataKey="precip" fill="var(--rain)" radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart>)}
          {chart('הסתברות לגשם (%)', 100, <BarChart data={next} syncId="h">{axis}<YAxis orientation="right" width={32} domain={[0, 100]} ticks={[0, 50, 100]} stroke="var(--line)" />{tip}<Bar dataKey="prob" fill="var(--rain)" fillOpacity={0.55} radius={[3, 3, 0, 0]} isAnimationActive={false} /></BarChart>)}
        </>
      )}
      {next.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[['גשם צפוי ב־24 שעות', `${num(sumBetween(samples, now, now + 86400), 1)} מ״מ`], ['ב־48 שעות', `${num(sumBetween(samples, now, now + 2 * 86400), 1)} מ״מ`], ['בשבוע', `${num(week)} מ״מ`],
            ['הגשם הבא (משוער)', coming ? `${coming.start <= now ? 'כעת' : full(coming.start)} – ${full(coming.end)} · ${num(coming.mm, 1)} מ״מ${samples.some((x) => x.t > coming.start && x.t <= coming.end && x.mm < WET) ? ', לסירוגין' : ''}` : `לא צפוי (${WET} מ״מ ומעלה)`]].map(([k, v]) => (
            <div key={k} className="tile"><span className="mut">{k}</span><b className="text-base">{v}</b></div>
          ))}
        </div>
      )}
    </Card>
  );
}
