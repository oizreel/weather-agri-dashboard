/** מקורות שעוברים דרך השרת המקומי (טוקן מוגן / אין CORS). */
import { getJson } from '../cache';
import type { Place, StationRain, Warning } from '../types';

export const fetchWarnings = (p: Place) => getJson<Warning[]>(`/api/warnings?lat=${p.lat}&lon=${p.lon}`);
export const fetchStationRain = (p: Place, seasonStart: string) => getJson<StationRain>(`/api/ims/rain?lat=${p.lat}&lon=${p.lon}&from=${seasonStart}`);
