import { isDry } from '../src/lib/calc/rain';
import { unpack } from '../src/lib/providers/local';
import { describe, expect, it } from 'vitest';
import { summarize } from '../src/lib/calc/manual';
import { lastLight } from '../src/lib/calc/sun';
import { periodTotal, climate, covers, rainSystems, sumBetween } from '../src/lib/calc/rain';
import { sprayProblems, irrigation } from '../src/lib/calc/agri';
import { parseForecast } from '../src/lib/providers/openMeteo';
import { DEFAULT_THRESHOLDS, type Day, type Hour } from '../src/lib/types';
// @ts-expect-error מודול JS של השרת
import { parseFeed, relevant } from '../server/warnings.mjs';
// @ts-expect-error מודול JS של השרת
import { imsTime, toHourly, nearest } from '../server/ims.mjs';

const H = 3600;
describe('rain', () => {
  const s = [1, 2, 3, 20, 40].map((h) => ({ t: h * H, mm: 2 }));
  it('splits systems by the dry gap', () => {
    expect(rainSystems(s, 12).map((x) => x.mm)).toEqual([6, 2, 2]);
    expect(rainSystems(s, 24).map((x) => x.mm)).toEqual([10]);
  });
  it('rejects a date range with gaps', () => {
    const d = [{ date: '2026-09-01', mm: 0 }, { date: '2026-09-02', mm: 1 }];
    expect(covers(d, '2026-09-01', '2026-09-02')).toBe(true);
    expect(covers(d, '2026-09-01', '2026-09-03')).toBe(false);
  });
  it('sums a half-open window', () => expect(sumBetween(s, H, 3 * H)).toBe(4));
  it('compares to date within past seasons only', () => {
    const c = climate([
      { date: '2024-10-01', mm: 10 }, { date: '2025-01-05', mm: 50 },
      { date: '2025-10-01', mm: 30 }, { date: '2026-12-01', mm: 999 },
    ], '2026-12-27');
    expect(c.seasons).toBe(2);
    expect(c.seasonToDateAvg).toBe(20);
    expect(c.monthAvg[1]).toBe(25);
  });
});

describe('agri', () => {
  const hour = (i: number, over: Partial<Hour> = {}) => ({ t: i * H, wind: 8, gust: 14, rh: 60, temp: 18, precip: 0, ...over }) as Hour;
  const hours = Array.from({ length: 12 }, (_, i) => hour(i, i === 9 ? { precip: 1 } : {}));
  it('rejects spraying before rain and reports missing data', () => {
    expect(sprayProblems(hours, 0, DEFAULT_THRESHOLDS)).toEqual([]);
    expect(sprayProblems(hours, 4, DEFAULT_THRESHOLDS)).toEqual(['גשם']);
    expect(sprayProblems(hours, 11, DEFAULT_THRESHOLDS)).toBeNull();
  });
  it('advises irrigation on a deficit', () => {
    const days = Array.from({ length: 14 }, () => ({ precip: 0, et0: 5 }) as Day);
    expect(irrigation(days, 7).net).toBe(-70);
  });
  it('does not guess when data is missing', () => {
    const days = Array.from({ length: 14 }, (_, i) => ({ precip: i === 3 ? null : 0, et0: 5 }) as Day);
    expect(irrigation(days, 7).net).toBeNull();
  });
});

describe('providers', () => {
  it('maps Open-Meteo series and keeps missing values as null', () => {
    const f = parseForecast({ timezone: 'Asia/Jerusalem', elevation: -236, current: { time: 1 }, hourly: { time: [1], temperature_2m: [12] }, daily: { time: [1] } });
    expect(f.hourly[0].temp).toBe(12);
    expect(f.hourly[0].precip).toBeNull();
  });
  it('reads IMS time as winter time and sums 10-minute rain per hour', () => {
    expect(imsTime('2026-07-01T12:00:00+03:00')).toBe(Date.parse('2026-07-01T10:00:00Z') / 1000);
    const row = (m: string, value: number, status = 1) => ({ datetime: `2026-12-01T${m}:00+02:00`, channels: [{ name: 'Rain', value, status, valid: true }] });
    expect(toHourly([row('10:10', 0.2), row('10:50', 0.3), row('11:00', 0.1), row('10:20', 9, 2)])).toEqual([{ t: Date.parse('2026-12-01T09:00:00Z') / 1000, mm: 0.6 }]);
  });
  it('picks the nearest station that measures rain', () => {
    const st = (id: number, lat: number, rain: boolean) => ({ stationId: id, name: String(id), active: true, location: { latitude: lat, longitude: 35.5 }, monitors: rain ? [{ name: 'Rain', channelId: 1, active: true }] : [] });
    expect(nearest([st(1, 32.56, false), st(2, 32.4, true), st(3, 31, true)], 32.56, 35.56).id).toBe(2);
  });
  it('keeps only active warnings whose polygon contains the place', () => {
    const entry = (expires: string) => `<entry><cap:polygon>32,35 32,36 33,36 33,35</cap:polygon><cap:event>RAIN</cap:event><cap:expires>${expires}</cap:expires><cap:message_type>Alert</cap:message_type><cap:status>Actual</cap:status></entry>`;
    const list = parseFeed(entry('2030-01-01T00:00:00Z') + entry('2000-01-01T00:00:00Z'));
    expect(relevant(list, 32.5, 35.5, Date.now() / 1000)).toHaveLength(1);
    expect(relevant(list, 31, 35.5, Date.now() / 1000)).toHaveLength(0);
  });
});

describe('lastLight', () => {
  it('ends civil twilight about 26–30 minutes after sunset in Yardena', () => {
    for (const [sunset, min, max] of [['2026-12-28T14:39:00Z', 26, 29], ['2027-06-21T16:49:00Z', 27, 31]] as const) {
      const s = Date.parse(sunset) / 1000;
      const minutes = (lastLight(s, 32.57)! - s) / 60;
      expect(minutes).toBeGreaterThan(min);
      expect(minutes).toBeLessThan(max);
    }
  });
});

describe('summarize manual readings', () => {
  it('totals by month, separates suspect days and counts gaps', () => {
    const s = summarize([{ date: '2026-11-01', mm: 2, missing: 1 }, { date: '2026-10-30', mm: 5 }, { date: '2026-11-02', mm: 0 }], { '2026-10-30': 'x' });
    expect(s.months.map((m) => [m.month, m.mm])).toEqual([['2026-10', 5], ['2026-11', 2]]);
    expect([s.total, s.suspect, s.gaps, s.missing, s.rainy.length]).toEqual([7, 5, 1, 1, 2]);
  });
});

describe('קבצים סטטיים', () => {
  it('דוחה נתון ישן או חסר', () => {
    expect(unpack({ generatedAt: 0, data: [] }, 1000, 500)).toEqual([]);
    expect(() => unpack({ generatedAt: 0, data: [] }, 1000, 2000)).toThrow();
    expect(() => unpack({ generatedAt: 0, error: 'x' })).toThrow('x');
  });
});

describe('יום יבש', () => {
  const now = 1_000_000, at = (h: number, mm: number) => ({ t: now + h * 3600, mm });
  it('יבש רק כשאין גשם 24 שעות לשני הכיוונים', () => {
    expect(isDry([at(-30, 5)], [at(1, 0), at(30, 5)], now)).toBe(true);
    expect(isDry([at(-2, 0.5)], [at(1, 0)], now)).toBe(false);
    expect(isDry([], [at(20, 0.5)], now)).toBe(false);
    expect(isDry([], [], now)).toBe(false);
  });
});

describe('periodTotal', () => {
  it('sums one month and returns null when nothing was measured', () => {
    const rows = [{ date: '2026-11-01', mm: 2 }, { date: '2026-11-02', mm: 0 }, { date: '2026-12-01', mm: null }];
    expect(periodTotal(rows, '2026-11')).toBe(2);
    expect(periodTotal(rows, '2026-12')).toBeNull();
  });
});

describe('station history', () => {
  it('keeps only days with nearly all samples and treats the rest as missing', () => {
    const row = (day: string, i: number, value: number) => ({ datetime: `2025-11-${day}T${String(i).padStart(3, '0')}`, channels: [{ name: 'Rain', valid: true, status: 1, value }] });
    const rows = [...Array.from({ length: 144 }, (_, i) => row('01', i, i < 2 ? 1.5 : 0)), ...Array.from({ length: 50 }, (_, i) => row('02', i, 0))];
    const month = toDaily(rows);
    expect(month).toEqual({ '01': 3 });
    const days = stationDays({ '2025-11': month });
    expect(days).toHaveLength(30);
    expect(days.slice(0, 2)).toEqual([{ date: '2025-11-01', mm: 3 }, { date: '2025-11-02', mm: null }]);
  });
});

// @ts-expect-error קובץ שרת ללא טיפוסים
import { toDaily } from '../server/ims.mjs';
import { stationDays } from '../src/lib/calc/rain';

describe('climate with gaps', () => {
  it('leaves out a month that is missing more than two days', () => {
    const season = (y: number, gaps: number) => stationDays({ [`${y}-12`]: Object.fromEntries(Array.from({ length: 31 - gaps }, (_, i) => [String(i + 1).padStart(2, '0'), 1])) });
    const c = climate([...season(2023, 0), ...season(2024, 5)], '2026-12-31');
    expect(c.sameMonth).toEqual([{ year: 2023, mm: 31 }]);
    expect([c.monthAvg[12], c.monthToDateAvg]).toEqual([31, 31]);
  });
});
