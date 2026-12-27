let zone = 'Asia/Jerusalem';
export const setZone = (z: string) => { zone = z; };
const f = (o: Intl.DateTimeFormatOptions) => (t: number) => new Intl.DateTimeFormat('he-IL', { timeZone: zone, ...o }).format(t * 1000);
export const hhmm = f({ hour: '2-digit', minute: '2-digit', hour12: false });
export const weekday = f({ weekday: 'short' });
export const dayMonth = f({ day: 'numeric', month: 'numeric' });
export const full = (t: number) => `${weekday(t)} ${dayMonth(t)} ${hhmm(t)}`;
/** YYYY-MM-DD באזור הזמן של היישוב */
export const isoDate = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t * 1000);
export const num = (v: number | null | undefined, digits = 0) => (v == null || Number.isNaN(v) ? '—' : v.toFixed(digits));
export const COMPASS = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'];
export const compass = (deg: number) => COMPASS[Math.round(deg / 45) % 8];
