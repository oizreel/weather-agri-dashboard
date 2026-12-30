import { Card } from './Card';
import { firstLight, lastLight } from '../lib/calc/sun';
import { compass, hhmm, num } from '../lib/format';
import type { Loaded } from '../lib/useData';
import type { Forecast } from '../lib/types';

export function describe(code: number | null): [string, string] {
  if (code == null) return ['—', '·'];
  if (code === 0) return ['בהיר', '☀️'];
  if (code <= 2) return ['מעונן חלקית', '⛅'];
  if (code === 3) return ['מעונן', '☁️'];
  if (code <= 48) return ['ערפל', '🌫️'];
  if (code <= 57) return ['טפטוף', '🌦️'];
  if (code <= 67) return ['גשם', '🌧️'];
  if (code <= 77) return ['שלג', '❄️'];
  if (code <= 82) return ['ממטרים', '🌦️'];
  return ['סופת רעמים', '⛈️'];
}

export function Current({ fc, today, lat }: { fc: Loaded<Forecast>; today: number; lat: number }) {
  const c = fc.data?.current, d = fc.data?.daily[today];
  const dawn = d?.sunrise ? firstLight(d.sunrise, lat) : null;
  const dusk = d?.sunset ? lastLight(d.sunset, lat) : null;
  const [text, icon] = describe(c?.code ?? null);
  return (
    <Card title="עכשיו" kind="estimate" source="Open-Meteo" {...fc}>
      {c && (
        <>
          <div className="flex items-center justify-between">
            <span dir="ltr" className="text-[64px] font-light leading-none" style={{ color: 'var(--temp)' }}>{num(c.temp, 1)}°</span>
            <span className="text-[56px]" role="img" aria-label={text}>{icon}</span>
          </div>
          <span className="text-sm">{text} · מורגש <b dir="ltr">{num(c.apparent, 1)}°</b></span>
          <span className="text-sm">מינימום <b dir="ltr">{num(d?.tmin)}°</b> · מקסימום <b dir="ltr">{num(d?.tmax)}°</b></span>
          <div>
            {([['לחות יחסית', `${num(c.rh)}%`], ['עננות', `${num(c.cloud)}%`], ['לחץ ברומטרי', `${num(c.pressure)} hPa`], ['נקודת טל', `${num(c.dew, 1)}°`], ['רוח', `${num(c.wind)} קמ״ש ${compass(c.windDir)}`], ['אור ראשון', dawn ? hhmm(dawn) : '—'], ['זריחה', d?.sunrise ? hhmm(d.sunrise) : '—'], ['שקיעה', d?.sunset ? hhmm(d.sunset) : '—'], ['אור אחרון', dusk ? hhmm(dusk) : '—']] as const).map(([k, v]) => (
              <div key={k} className="kv"><span className="mut">{k}</span><b dir="auto">{v}</b></div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
