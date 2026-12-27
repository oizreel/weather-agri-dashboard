import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Card } from './Card';
import { fetchRadar, fetchRainGrid } from '../lib/providers';
import { useData } from '../lib/useData';
import { hhmm } from '../lib/format';
import type { Place, Station } from '../lib/types';

const colour = (mm: number) => (mm < 1 ? '#60a5fa' : mm < 4 ? '#2563eb' : mm < 8 ? '#7c3aed' : '#c026d3');

export default function RadarMap({ place, station }: { place: Place; station?: Station }) {
  const radar = useData('radar', 5 * 60_000, fetchRadar);
  const grid = useData(`grid:${place.id}`, 3600_000, () => fetchRainGrid(place));
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  const radarLayers = useRef<L.TileLayer[]>([]);
  const model = useRef<L.LayerGroup | null>(null);
  const [frame, setFrame] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [full, setFull] = useState(false);

  const past = radar.data ?? [];
  const lastRadar = past.at(-1)?.t ?? Date.now() / 1000;
  const future = (grid.data?.times ?? []).map((t, i) => ({ t, i })).filter((x) => x.t > lastRadar + 900);
  const total = past.length + future.length;
  const idx = Math.min(frame ?? Math.max(0, past.length - 1), Math.max(0, total - 1));
  const isModel = idx >= past.length && total > 0;

  useEffect(() => {
    const m = L.map(box.current!, { center: [32.5, 35.3], zoom: 8, minZoom: 5, maxZoom: 12 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { className: 'basemap', attribution: '© OpenStreetMap · RainViewer · Open-Meteo' }).addTo(m);
    model.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current!);
    return () => { ro.disconnect(); m.remove(); map.current = null; radarLayers.current = []; marker.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current!;
    m.setView([place.lat, place.lon], m.getZoom());
    marker.current?.remove();
    marker.current = L.circleMarker([place.lat, place.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#e0701b', fillOpacity: 1 })
      .addTo(m).bindTooltip(place.name, { permanent: true, direction: 'right' });
  }, [place]);

  useEffect(() => {
    if (!station) return;
    const mark = L.circleMarker([station.lat, station.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#22a55a', fillOpacity: 1 })
      .addTo(map.current!).bindTooltip(`תחנת מדידה: ${station.name} (${station.distanceKm} ק״מ)`);
    return () => { mark.remove(); };
  }, [station?.id, station?.distanceKm]);

  useEffect(() => {
    const m = map.current!;
    radarLayers.current.forEach((l) => l.remove());
    radarLayers.current = (radar.data ?? []).map((f) => L.tileLayer(f.url, { opacity: 0, maxNativeZoom: 7, zIndex: 5 }).addTo(m));
  }, [radar.data]);

  useEffect(() => {
    radarLayers.current.forEach((l, i) => l.setOpacity(i === idx ? 0.75 : 0));
    model.current?.clearLayers();
    const f = future[idx - past.length];
    if (!f || !grid.data) return;
    const h = grid.data.step / 2;
    for (const c of grid.data.cells) {
      const mm = c.mm[f.i];
      if (mm != null && mm >= 0.1) L.rectangle([[c.lat - h, c.lon - h], [c.lat + h, c.lon + h]], { stroke: false, fillColor: colour(mm), fillOpacity: 0.5 }).addTo(model.current!);
    }
  }, [idx, radar.data, grid.data]);

  useEffect(() => {
    if (!playing || total < 2) return;
    const id = setInterval(() => setFrame((f) => ((f ?? past.length - 1) + 1) % total), 650);
    return () => clearInterval(id);
  }, [playing, total, past.length]);

  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [full]);

  const t = isModel ? future[idx - past.length]?.t : past[idx]?.t;
  return (
    <Card title="מכ״ם גשם" className={full ? '!fixed inset-2 z-[2000]' : ''} at={radar.at} stale={radar.stale} error={radar.error ?? grid.error}
      source="עבר: מכ״ם RainViewer · עתיד: מודל Open-Meteo (אינו מכ״ם)"
      actions={<>
        <span className="text-xs font-bold rounded-full border px-2 py-1" style={{ color: isModel ? 'var(--warn)' : 'var(--ink)' }}>{t ? `${isModel ? 'תחזית מודל' : 'מכ״ם'} · ${hhmm(t)}` : '—'}</span>
        <button className="btn" onClick={() => setFull(!full)}>{full ? 'סגירה' : 'מסך מלא'}</button>
      </>}>
      <div ref={box} dir="ltr" className="rounded-xl overflow-hidden flex-1 isolate" style={{ minHeight: full ? 0 : 400 }} />
      <div dir="ltr" className="flex gap-2 items-center">
        <button className="btn on min-w-20" onClick={() => setPlaying(!playing)}>{playing ? 'עצירה' : 'הפעלה'}</button>
        <input type="range" className="flex-1" min={0} max={Math.max(0, total - 1)} value={idx} onChange={(e) => { setPlaying(false); setFrame(+e.target.value); }} aria-label="ציר זמן" />
      </div>
      <div className="mut">עוצמה במודל (מ״מ/שעה): {[['#60a5fa', 'עד 1'], ['#2563eb', '1–4'], ['#7c3aed', '4–8'], ['#c026d3', '8+']].map(([c, l]) => <span key={l} className="ms-2"><b style={{ color: c }}>■</b> {l}</span>)}</div>
    </Card>
  );
}
