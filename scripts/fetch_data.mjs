/** מושך נתוני תחנה ואזהרות לקבצים סטטיים (במקום השרת). מריצים אחרי build. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stationHistory, stationRain } from '../server/ims.mjs';
import { warnings } from '../server/warnings.mjs';

const places = JSON.parse(await readFile(new URL('../src/data/places.json', import.meta.url), 'utf8'));
const out = new URL('../dist/data/', import.meta.url);
/** כתובת האתר שכבר פורסם: ממנה משחזרים קובץ כשהמשיכה נכשלת. */
const published = process.env.PUBLISHED_URL?.replace(/\/?$/, '/');

// עונת הגשמים מתחילה ב-1 בספטמבר
const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date()).split('-').map(Number);
const seasonStart = `${m >= 9 ? y : y - 1}-09-01`;

async function previous(name) {
  if (!published) return null;
  try {
    const res = await fetch(`${published}data/${name}`, { signal: AbortSignal.timeout(20_000) });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

async function save(name, load) {
  let body;
  try {
    body = { generatedAt: Date.now(), data: await load() };
  } catch (e) {
    console.log(`::warning::${name}: ${e.message}`);
    // generatedAt של הקובץ הישן נשמר, כך שהדפדפן יודע שהוא לא עדכני
    body = (await previous(name)) ?? { generatedAt: Date.now(), error: e.message };
  }
  await writeFile(new URL(name, out), JSON.stringify(body));
}

await mkdir(out, { recursive: true });
// תקציב משותף להשלמת ההיסטוריה, כדי שהפרסום לא יתארך
const deadline = Date.now() + 6 * 60_000;
for (const p of places) {
  await save(`rain-${p.id}.json`, () => stationRain(p.lat, p.lon, seasonStart));
  await save(`warnings-${p.id}.json`, () => warnings(p.lat, p.lon));
  const name = `history-${p.id}.json`;
  const before = (await previous(name))?.data;
  await save(name, async () => {
    const h = await stationHistory(p.lat, p.lon, seasonStart, before, { deadline });
    const days = Object.values(h.months).reduce((a, m) => a + Object.keys(m).length, 0);
    console.log(`${name}: ${h.station.name}, ${days} days, ${h.pending} months pending`);
    return h;
  });
}
