export interface Place { id: string; name: string; region?: string; lat: number; lon: number }

/** מקור הנתון: מדידה בתחנה, תחזית מודל, או אומדן (מודל/ניתוח לאחור). לעולם לא מערבבים. */
export type DataKind = 'observation' | 'forecast' | 'estimate';

export interface Hour {
  t: number; // unix שניות. כמות המשקעים היא לשעה שמסתיימת ב-t
  temp: number | null; apparent: number | null; rh: number | null; dew: number | null;
  precip: number | null; prob: number | null; cloud: number | null; pressure: number | null;
  wind: number | null; windDir: number | null; gust: number | null;
  soil0: number | null; soil6: number | null; soil18: number | null; soil54: number | null;
  sm0: number | null; sm1: number | null; sm3: number | null; sm9: number | null; sm27: number | null;
  et0: number | null; radiation: number | null; uv: number | null;
}

export interface Day {
  t: number; tmax: number | null; tmin: number | null; precip: number | null; prob: number | null;
  et0: number | null; sunrise: number | null; sunset: number | null; uvMax: number | null;
  windMax: number | null; gustMax: number | null; appMax: number | null; code: number | null;
}

export interface Forecast {
  fetchedAt: number; timezone: string; elevation: number;
  current: { t: number; temp: number; apparent: number; rh: number; cloud: number; pressure: number; dew: number; wind: number; windDir: number; gust: number; code: number };
  hourly: Hour[]; daily: Day[];
}

export interface Warning { event: string; severity: string; area: string; onset: number; expires: number; description: string; url: string }

export interface Station {
  id: number; name: string; lat: number; lon: number; distanceKm: number;
}
export interface StationRain { station: Station; updatedAt: number; hours: { t: number; mm: number }[]; from: number; complete: boolean }

export interface Thresholds {
  rain24: number; gust: number; frost: number; heat: number; dryGap: number;
  sprayWind: number; sprayGust: number; sprayRhMin: number; sprayRhMax: number; sprayTempMin: number; sprayTempMax: number; sprayDryHours: number;
}
export const DEFAULT_THRESHOLDS: Thresholds = {
  rain24: 10, gust: 40, frost: 2, heat: 38, dryGap: 12,
  sprayWind: 15, sprayGust: 25, sprayRhMin: 40, sprayRhMax: 90, sprayTempMin: 8, sprayTempMax: 28, sprayDryHours: 6,
};

export interface StationHistory { station: { name: string; distanceKm: number }; months: Record<string, Record<string, number>>; pending: number }
