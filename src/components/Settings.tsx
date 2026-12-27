import { DEFAULT_THRESHOLDS, type Thresholds } from '../lib/types';

const FIELDS: [keyof Thresholds, string][] = [
  ['rain24', 'גשם משמעותי (מ״מ ב־24 שעות)'], ['gust', 'רוח חזקה: משבים (קמ״ש)'], ['frost', 'קרה: מינימום (°)'], ['heat', 'עומס חום: מורגש (°)'], ['dryGap', 'הפסקה בין מערכות גשם (שעות)'],
  ['sprayWind', 'ריסוס: רוח מרבית (קמ״ש)'], ['sprayGust', 'ריסוס: משב מרבי (קמ״ש)'], ['sprayRhMin', 'ריסוס: לחות מינימלית (%)'], ['sprayRhMax', 'ריסוס: לחות מרבית (%)'],
  ['sprayTempMin', 'ריסוס: טמפ׳ מינימלית (°)'], ['sprayTempMax', 'ריסוס: טמפ׳ מרבית (°)'], ['sprayDryHours', 'ריסוס: שעות יבשות נדרשות'],
];

export function Settings({ value, onChange }: { value: Thresholds; onChange: (v: Thresholds) => void }) {
  return (
    <details className="card">
      <summary className="cursor-pointer font-bold text-[15px]">ספי התראות וריסוס</summary>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
        {FIELDS.map(([k, label]) => (
          <label key={k} className="flex flex-col gap-1 mut">{label}
            <input className="field" type="number" value={value[k]} onChange={(e) => e.target.value !== '' && onChange({ ...value, [k]: Number(e.target.value) })} />
          </label>
        ))}
      </div>
      <button className="btn self-start mt-2" onClick={() => onChange(DEFAULT_THRESHOLDS)}>איפוס לברירת המחדל</button>
    </details>
  );
}
