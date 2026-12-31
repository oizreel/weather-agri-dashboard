/** נקודת ההחלפה היחידה בין ספקים: מחליפים כאן מתאם ולא נוגעים במסכים. */
export { fetchForecast, fetchDailyRain, searchPlaces, fetchRainGrid } from './openMeteo';
export type { Grid } from './openMeteo';
export { fetchRadar } from './rainViewer';
export type { RadarFrame } from './rainViewer';
export { fetchWarnings, fetchStationRain, fetchStationHistory } from './local';
