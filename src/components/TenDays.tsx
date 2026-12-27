import { Card } from './Card';
import { describe } from './Current';
import { dayMonth, num, weekday } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast } from '../lib/types';

export function TenDays({ fc, today }: { fc: Loaded<Forecast>; today: number }) {
  const days = fc.data?.daily.slice(today, today + 10) ?? [];
  const lo = Math.min(...days.map((d) => d.tmin ?? Infinity)), hi = Math.max(...days.map((d) => d.tmax ?? -Infinity));
  const span = hi - lo || 1;
  return (
    <Card title="תחזית ל־10 ימים" kind="forecast" source="Open-Meteo · המספר הכחול: גשם במ״מ" {...fc}>
      <div>
        {days.map((d, i) => (
          <div key={d.t} className="grid grid-cols-[76px_24px_minmax(0,1fr)_64px_36px] gap-2 items-center border-b border-[var(--line)] py-1.5 text-[13px]">
            <span>{i === 0 ? 'היום' : `${weekday(d.t)} ${dayMonth(d.t)}`}</span>
            <span title={describe(d.code)[0]}>{describe(d.code)[1]}</span>
            <div className="relative h-2 rounded-full bg-[var(--card2)]">{d.tmin != null && d.tmax != null && <div className="absolute inset-y-0 rounded-full bg-[var(--temp)]" style={{ right: `${((d.tmin - lo) / span) * 100}%`, width: `${((d.tmax - d.tmin) / span) * 100}%` }} />}</div>
            <span dir="ltr">{num(d.tmin)}°–{num(d.tmax)}°</span>
            <b style={{ color: 'var(--rain)' }}>{d.precip == null ? '—' : d.precip >= 0.5 ? num(d.precip) : '·'}</b>
          </div>
        ))}
      </div>
    </Card>
  );
}
