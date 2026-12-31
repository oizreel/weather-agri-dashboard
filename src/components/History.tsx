import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from './Card';
import report from '../data/manualRain.json';
import { climate, covers, periodTotal, rainSystems, seasonStartYear, stationDays } from '../lib/calc/rain';
import { full, isoDate, num } from '../lib/format';
import type { RainData } from './Measured';
import type { StationHistory } from '../lib/types';

const MONTHS = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
const SEASON = [9, 10, 11, 12, 1, 2, 3, 4, 5];

export default function History({ rain, dryGap, placeId, past }: { rain: RainData; dryGap: number; placeId: string; past?: StationHistory }) {
  const { history, daily, today, now, station } = rain;
  const st = station.data;
  // דוח תחנה מקומי שהוזן ידנית (קיים רק לירדנה)
  const local = placeId === report.placeId ? report : null;
  // ממוצע ושנים קודמות ממדידות, כשיש מספיק עונות שלמות; אחרת מהמודל
  const fromStation = past && climate(stationDays(past.months), today);
  const measuredAvg = !!fromStation && fromStation.seasons >= 5;
  if (!history && !st && !local && !measuredAvg) return <Card title="נתונים היסטוריים" loading={!rain.historyError} error={rain.historyError} />;
  const cl = measuredAvg ? fromStation : history && climate(history, today);
  const avgLabel = measuredAvg ? `תחנת ${past!.station.name}` : 'מודל';
  const season = seasonStartYear(today);
  // t = סוף השעה, ולכן שיוך היום לפי שנייה לפני
  const stationRows = st?.hours.map((h) => ({ date: isoDate(h.t - 1), mm: h.mm })) ?? [];
  const months = SEASON.map((m) => {
    const prefix = `${m >= 9 ? season : season + 1}-${String(m).padStart(2, '0')}`;
    const monthEnd = new Date(Date.UTC(Number(prefix.slice(0, 4)), m, 0)).toISOString().slice(0, 10);
    const started = `${prefix}-01` <= today;
    const whole = started && covers(daily, `${prefix}-01`, monthEnd < today ? monthEnd : today);
    return {
      name: MONTHS[m - 1],
      local: local ? periodTotal(local.days, prefix) : null,
      station: periodTotal(stationRows, prefix),
      model: !st && !local && whole ? periodTotal(daily.filter((d) => d.date <= today), prefix) : null,
      avg: cl ? Math.round(cl.monthAvg[m]) : null,
    };
  });
  const measured = !!(st || local);
  const lastLocal = local?.days.at(-1) as { date: string; asOf?: string } | undefined;
  const dm = (date: string) => `${Number(date.slice(8))}.${Number(date.slice(5, 7))}`;
  const month = Number(today.slice(5, 7));
  const thisPrefix = today.slice(0, 7);
  const thisMonth = periodTotal(daily.filter((d) => d.date <= today), thisPrefix) ?? 0;
  const stationMonth = periodTotal(stationRows, thisPrefix);
  // העמודה של השנה באותה שיטה כמו שאר השנים
  const thisValue = measuredAvg ? (st?.complete ? stationMonth : null) : covers(daily, `${thisPrefix}-01`, today) ? thisMonth : null;
  const years = cl ? [...cl.sameMonth.slice(-15), ...(thisValue != null ? [{ year: Number(today.slice(0, 4)), mm: Math.round(thisValue) }] : [])] : [];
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
      <Card title={`גשם חודשי: ${season}/${(season + 1) % 100} מול ממוצע (מ״מ)`} kind={measured ? 'observation' : 'estimate'} className="xl:col-span-2"
        source={[st ? `מדידה: תחנת ${st.station.name} (שמ״ט), ${st.station.distanceKm} ק״מ` : '', cl ? (measuredAvg ? `ממוצע: מדידות תחנת ${past!.station.name} (${past!.station.distanceKm} ק״מ), ${cl.seasons} עונות` : `ממוצע: מודל Open-Meteo, ${cl.seasons} עונות`) : 'הממוצע הרב־שנתי אינו זמין כרגע'].filter(Boolean).join(' · ')}>
        {chart(months, 'name', <>
          {local && <Bar dataKey="local" name={local.station} fill="var(--rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} />}
          {st && <Bar dataKey="station" name={`תחנת ${st.station.name}`} fill={local ? 'var(--wind)' : 'var(--rain)'} radius={[3, 3, 0, 0]} isAnimationActive={false} />}
          {!measured && <Bar dataKey="model" name="העונה (מודל)" fill="var(--rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} />}
          <Bar dataKey="avg" name={`ממוצע חודש מלא (${avgLabel})`} fill="var(--mut)" fillOpacity={0.45} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </>)}
        <span className="mut">
          {local && <><b style={{ color: 'var(--rain)' }}>■</b> {local.station} (דוח ידני) </>}
          {st && <><b style={{ color: local ? 'var(--wind)' : 'var(--rain)' }}>■</b> תחנת {st.station.name} </>}
          {!measured && <><b style={{ color: 'var(--rain)' }}>■</b> העונה, אומדן מודל </>}
          {cl && <><b>■</b> ממוצע חודש מלא ({avgLabel}). </>}החודש הנוכחי חלקי.
        </span>
        {local && lastLocal && <span className="mut">דוח {local.station}: מ־1.10 עד {dm(lastLocal.date)}{lastLocal.asOf ? ` בשעה ${lastLocal.asOf}` : ''}, ואינו מתעדכן אוטומטית. מקור: משרד החקלאות וביטחון המזון, שאינו אחראי לנתונים.</span>}
      </Card>
      <Card title="מערכות גשם אחרונות" kind={station.data ? 'observation' : 'estimate'} source={station.data ? station.data.station.name : '31 הימים האחרונים, מודל'}>
        {systems.length ? systems.map((s) => <div key={s.start} className="kv"><span className="mut">{full(s.start)} – {full(s.end)}</span><b>{num(s.mm, 1)} מ״מ</b></div>) : <span className="mut">לא זוהו מערכות גשם</span>}
      </Card>
      {cl && <Card title={`${MONTHS[month - 1]} עד ה־${Number(today.slice(8))} בחודש, לפי שנה (מ״מ)`} kind={measuredAvg ? 'observation' : 'estimate'} className="xl:col-span-3" source={[measuredAvg ? `מדידות תחנת ${past!.station.name} (שמ״ט), ${past!.station.distanceKm} ק״מ · עונה עם 10 ימים חסרים או יותר אינה מוצגת` : 'כל השנים לפי מודל, כדי להשוות באותה שיטה',
          `ממוצע לאותו טווח (${cl.seasons} עונות): ${num(cl.monthToDateAvg)} מ״מ`, `השנה: ${thisValue != null ? `${num(thisValue, 1)} מ״מ` : 'חסרים נתונים'}`,
          past?.pending ? `${past.pending} חודשים עוד בהשלמה` : ''].filter(Boolean).join(' · ')}>
        {chart(years, 'year', <Bar dataKey="mm" name="מ״מ" fill="var(--rain)" radius={[3, 3, 0, 0]} isAnimationActive={false} />)}
      </Card>}
    </div>
  );
}
