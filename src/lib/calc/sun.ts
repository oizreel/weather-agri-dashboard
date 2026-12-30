const RAD = Math.PI / 180;

/** "אור אחרון" = סוף הדמדומים האזרחיים (השמש 6° מתחת לאופק). מחושב כתוספת לזמן השקיעה (שניות). */
export function lastLight(sunset: number, lat: number): number | null {
  const d = twilight(sunset, lat);
  return d == null ? null : sunset + d;
}

/** "אור ראשון" = תחילת הדמדומים האזרחיים, לפני הזריחה. */
export function firstLight(sunrise: number, lat: number): number | null {
  const d = twilight(sunrise, lat);
  return d == null ? null : sunrise - d;
}

/** משך הדמדומים האזרחיים בשניות, ביום של הזמן הנתון. */
function twilight(sunset: number, lat: number): number | null {
  const day = (sunset - Date.UTC(new Date(sunset * 1000).getUTCFullYear(), 0, 1) / 1000) / 86400;
  const decl = -23.44 * RAD * Math.cos((2 * Math.PI * (day + 10)) / 365.24);
  const hourAngle = (alt: number) => Math.acos((Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl)));
  const diff = hourAngle(-6) - hourAngle(-0.833); // רדיאנים; יום שלם = 2π
  return Number.isNaN(diff) ? null : (diff / (2 * Math.PI)) * 86400;
}
