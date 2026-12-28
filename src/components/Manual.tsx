import data from '../data/manualRain.json';
import { num } from '../lib/format';

const dm = (date: string) => `${Number(date.slice(8))}.${Number(date.slice(5, 7))}`;

/** מדידות שהוזנו ידנית. ימים שלא נרשמו אינם נחשבים כאפס, ולכן הסכום הוא של הימים הרשומים בלבד. */
export function Manual({ placeId }: { placeId: string }) {
  if (placeId !== data.placeId || !data.days.length) return null;
  const days = [...data.days].sort((a, b) => b.date.localeCompare(a.date));
  const total = days.reduce((a, d) => a + d.mm, 0);
  return (
    <div className="tile text-[13px]">
      <b>מדידה ידנית · {data.station}</b>
      {days.slice(0, 7).map((d) => (
        <div key={d.date} className="kv">
          <span className="mut">{dm(d.date)}{d.asOf ? ` (עד ${d.asOf})` : ''}</span>
          <b style={{ color: 'var(--rain)' }}>{num(d.mm, 1)} מ״מ</b>
        </div>
      ))}
      <span>סה״כ בימים שנרשמו ({days.length}, מ־{dm(days.at(-1)!.date)}): <b>{num(total, 1)} מ״מ</b></span>
      <span className="mut text-[12px]">{data.source}</span>
    </div>
  );
}
