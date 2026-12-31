import { Card } from './Card';
import { rainSystems, sumBetween, WET } from '../lib/calc/rain';
import { full, num } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast, Thresholds } from '../lib/types';

export function RainOutlook({ fc, now, th }: { fc: Loaded<Forecast>; now: number; th: Thresholds }) {
  const samples = (fc.data?.hourly ?? []).filter((h) => h.precip != null).map((h) => ({ t: h.t, mm: h.precip! }));
  const coming = rainSystems(samples, th.dryGap).find((s) => s.end > now && s.mm >= 0.2);
  const sums: [string, string][] = [
    ['ב־24 שעות', `${num(sumBetween(samples, now, now + 86400), 1)} מ״מ`],
    ['ב־48 שעות', `${num(sumBetween(samples, now, now + 2 * 86400), 1)} מ״מ`],
    ['בשבוע', `${num(sumBetween(samples, now, now + 7 * 86400))} מ״מ`],
  ];
  return (
    <Card title="גשם צפוי" kind="forecast" source="Open-Meteo" className="md:max-w-md" {...fc}>
      {fc.data && (
        <>
          <div>{sums.map(([k, v]) => <div key={k} className="kv"><span className="mut">{k}</span><b>{v}</b></div>)}</div>
          <div className="tile"><span className="mut">הגשם הבא (משוער)</span>
            <b className="text-base">{coming ? `${coming.start <= now ? 'כעת' : full(coming.start)} – ${full(coming.end)} · ${num(coming.mm, 1)} מ״מ${samples.some((x) => x.t > coming.start && x.t <= coming.end && x.mm < WET) ? ', לסירוגין' : ''}` : `לא צפוי (${WET} מ״מ ומעלה)`}</b>
          </div>
        </>
      )}
    </Card>
  );
}
