import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Card } from './Card';
import { compass, full, hhmm, num } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast, Thresholds } from '../lib/types';

export function Wind({ fc, now, th }: { fc: Loaded<Forecast>; now: number; th: Thresholds }) {
  const c = fc.data?.current;
  const next = fc.data?.hourly.filter((h) => h.t > now).slice(0, 24) ?? [];
  const max = Math.max(0, ...next.map((h) => h.gust ?? 0));
  return (
    <Card title="רוח" kind="forecast" source="Open-Meteo" {...fc}>
      {c && (
        <div className="flex flex-col items-center gap-2">
          <svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={`רוח מ${compass(c.windDir)}, ${num(c.wind)} קמ״ש`}>
            <circle cx="85" cy="85" r="78" fill="none" strokeWidth="8" style={{ stroke: 'var(--card2)' }} />
            <g fontSize="12" textAnchor="middle" style={{ fill: 'var(--mut)' }}><text x="85" y="24">צפון</text><text x="85" y="156">דרום</text><text x="142" y="89">מז׳</text><text x="28" y="89">מע׳</text></g>
            {/* החץ מצביע על הכיוון שממנו נושבת הרוח */}
            <path d="M85 28 L94 52 L85 46 L76 52 Z" transform={`rotate(${c.windDir} 85 85)`} style={{ fill: 'var(--wind)' }} />
            <text x="85" y="94" fontSize="34" fontWeight="700" textAnchor="middle" style={{ fill: 'var(--ink)' }}>{num(c.wind)}</text>
            <text x="85" y="112" fontSize="11" textAnchor="middle" style={{ fill: 'var(--mut)' }}>קמ״ש</text>
          </svg>
          <span className="text-[13px]">מ{compass(c.windDir)} · משבים <b>{num(c.gust)}</b> קמ״ש · מרבי ב־24 שעות <b>{num(max)}</b></span>
        </div>
      )}
      <span className="mut">משבים שעתיים (אדום: מעל {th.gust} קמ״ש)</span>
      <div dir="ltr" style={{ height: 90 }}><ResponsiveContainer>
        <BarChart data={next}><XAxis dataKey="t" reversed tickFormatter={hhmm} interval={5} stroke="var(--line)" />
          <Tooltip cursor={false} content={({ active, payload }) => { const h = payload?.[0]?.payload; return active && h ? <div className="tooltip">{full(h.t)}<br />רוח {num(h.wind)} · משב {num(h.gust)} קמ״ש<br />מ{compass(h.windDir ?? 0)}</div> : null; }} />
          <Bar dataKey="gust" radius={[3, 3, 0, 0]} isAnimationActive={false}>{next.map((h) => <Cell key={h.t} fill={(h.gust ?? 0) >= th.gust ? 'var(--bad)' : 'var(--wind)'} />)}</Bar>
        </BarChart>
      </ResponsiveContainer></div>
    </Card>
  );
}
