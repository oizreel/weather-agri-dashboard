import data from '../data/manualRain.json';
import { summarize } from '../lib/calc/manual';
import { num } from '../lib/format';

const dm = (date: string) => `${Number(date.slice(8))}.${Number(date.slice(5, 7))}`;
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const suspects: Record<string, string> = data.suspects;

function Row({ label, mm }: { label: string; mm: number }) {
  return <div className="kv"><span className="mut">{label}</span><b style={{ color: 'var(--rain)' }}>{num(mm, 1)} מ״מ</b></div>;
}

/** מדידות תחנה שהוזנו ידנית. ימים שלא נרשמו אינם נחשבים כאפס. */
export function Manual({ placeId }: { placeId: string }) {
  if (placeId !== data.placeId || !data.days.length) return null;
  const s = summarize(data.days, suspects);
  const last = s.last!;
  return (
    <div className="tile text-[13px]">
      <b>מדידת תחנה (הוזנה ידנית) · {data.station}</b>
      <span className="mut text-[12px]">מ־{dm(s.first.date)} עד {dm(last.date)}{last.asOf ? ` בשעה ${last.asOf}` : ''}</span>
      <span>סה״כ העונה (מ־{dm(data.noRainBefore.from)}): <b className="text-[20px]" style={{ color: 'var(--rain)' }}>{num(s.total, 1)} מ״מ</b></span>
      <span className="mut text-[12px]">{data.noRainBefore.note}</span>
      {s.months.map((m) => <Row key={m.month} label={MONTHS[Number(m.month.slice(5)) - 1]} mm={m.mm} />)}
      <span className="mut">ימי הגשם האחרונים:</span>
      {s.rainy.slice(0, 5).map((d) => <Row key={d.date} label={`${dm(d.date)}${d.asOf ? ` (עד ${d.asOf})` : ''}${suspects[d.date] ? ' ⚠' : ''}`} mm={d.mm} />)}
      {Object.entries(suspects).map(([date, why]) => <span key={date} style={{ color: 'var(--warn)' }}>⚠ {dm(date)}: {why}.</span>)}
      {s.suspect > 0 && <span>סה״כ בלי הנתון החשוד: <b>{num(s.total - s.suspect, 1)} מ״מ</b></span>}
      {(s.missing > 0 || s.gaps > 0) && <span className="mut">ייתכן שהסכום חסר: {s.missing} מדידות של 10 דקות חסרות{s.gaps ? `, ו־${s.gaps} פערים של ימים` : ''}.</span>}
      <span className="mut text-[12px]">{data.source}</span>
    </div>
  );
}
