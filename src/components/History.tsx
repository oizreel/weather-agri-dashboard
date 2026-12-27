import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from './Card';
import { climate, covers, rainSystems, seasonStartYear } from '../lib/calc/rain';
import { full, num } from '../lib/format';
import type { RainData } from './Measured';

const MONTHS = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
const SEASON = [9, 10, 11, 12, 1, 2, 3, 4, 5];

export default function History({ rain, dryGap }: { rain: RainData; dryGap: number }) {
  const { history, daily, today, now, station } = rain;
  if (!history) return <Card title="נתונים היסטוריים" loading={!rain.historyError} error={rain.historyError} />;
  const cl = climate(history, today);
  const season = seasonStartYear(today);
  const months = SEASON.map((m) => {
    const prefix = `${m >= 9 ? season : season + 1}-${String(m).padStart(2, '0')}`;
    const rows = daily.filter((d) => d.date.startsWith(prefix) && d.date <= today);
    const monthEnd = new Date(Date.UTC(Number(prefix.slice(0, 4)), m, 0)).toISOString().slice(0, 10);
    const whole = covers(daily, `${prefix}-01`, monthEnd < today ? monthEnd : today);
    return { name: MONTHS[m - 1], current: rows.length && whole ? Math.round(rows.reduce((a, d) => a + (d.mm ?? 0), 0)) : null, avg: Math.round(cl.monthAvg[m]) };
  });
  const month = Number(today.slice(5, 7));
  const thisMonth = daily.filter((d) => d.date.startsWith(today.slice(0, 7)) && d.date <= today).reduce((a, d) => a + (d.mm ?? 0), 0);
  const monthKnown = covers(daily, `${today.slice(0, 7)}-01`, today);
  const years = [...cl.sameMonth.slice(-15), ...(monthKnown ? [{ year: Number(today.slice(0, 4)), mm: Math.round(thisMonth) }] : [])];
  const series = station.data ? station.data.hours : rain.model;
  const systems = rainSystems(series.filter((x) => x.t <= now), dryGap).filter((s) => s.mm >= 1).slice(-8).reverse();
  const chart = (data: object[], x: string, bars: React.ReactNode) => (
    <div dir="ltr" style={{ height: 240 }}><ResponsiveContainer>
      <BarChart data={data} barGap={2}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey={x} reversed stroke="var(--line)" /><YAxis orientation="right" width={36} stroke="var(--line)" />
        <Tooltip cursor={false} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', direction: 'rtl', fontSize: 12 }} />{bars}</BarChart>
    </ResponsiveContainer></div>
  );
  return (
    <div className="grid xl:grid-cols-3 gap-3">
      <Card title={`גשם חודשי: ${season}/${(season + 1) % 100} מול ממוצע (מ״מ)`} kind="estimate" className="xl:col-span-2" source={`ניתוח לאחור Open-Meteo, ממוצע ${cl.seasons} עונות. אינו מדידת תחנה.`}>
        {chart(months, 'name', <><Bar dataKey="current" name="העונה" fill="var(--rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} /><Bar dataKey="avg" name="ממוצע (חודש מלא)" fill="var(--mut)" fillOpacity={0.45} radius={[3, 3, 0, 0]} isAnimationActive={false} /></>)}
        <span className="mut"><b style={{ color: 'var(--rain)' }}>■</b> העונה (החודש הנוכחי חלקי) <b>■</b> ממוצע חודש מלא</span>
      </Card>
      <Card title="מערכות גשם אחרונות" kind={station.data ? 'observation' : 'estimate'} source={station.data ? station.data.station.name : '31 הימים האחרונים, מודל'}>
        {systems.length ? systems.map((s) => <div key={s.start} className="kv"><span className="mut">{full(s.start)} – {full(s.end)}</span><b>{num(s.mm, 1)} מ״מ</b></div>) : <span className="mut">לא זוהו מערכות גשם</span>}
      </Card>
      <Card title={`${MONTHS[month - 1]} עד ה־${Number(today.slice(8))} בחודש, לפי שנה (מ״מ)`} kind="estimate" className="xl:col-span-3" source={`ממוצע לאותו טווח: ${num(cl.monthToDateAvg)} מ״מ · השנה: ${monthKnown ? `${num(thisMonth)} מ״מ` : 'חסרים נתונים'}`}>
        {chart(years, 'year', <Bar dataKey="mm" name="מ״מ" fill="var(--rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} />)}
      </Card>
    </div>
  );
}
