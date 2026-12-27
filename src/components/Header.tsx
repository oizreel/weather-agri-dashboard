import { useEffect, useState } from 'react';
import { searchPlaces } from '../lib/providers';
import type { Place } from '../lib/types';

export function Header({ place, favorites, onSelect, onToggleFavorite, theme, onTheme, onRefresh }: {
  place: Place; favorites: Place[]; onSelect: (p: Place) => void; onToggleFavorite: () => void; theme: string; onTheme: () => void; onRefresh: () => void;
}) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setError('');
    if (q.trim().length < 2) { setResults(null); return; }
    let alive = true;
    const id = setTimeout(() => searchPlaces(q.trim()).then((r) => alive && setResults(r), (e: Error) => alive && setError(e.message)), 350);
    return () => { alive = false; clearTimeout(id); };
  }, [q]);
  const isFav = favorites.some((f) => f.id === place.id);
  const pick = (p: Place) => { onSelect(p); setQ(''); setResults(null); };
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="m-0 text-[22px] font-extrabold">{place.name}</h1>
        <span className="mut">{place.region}</span>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative">
          <input className="field w-52" aria-label="חיפוש יישוב" placeholder="חיפוש יישוב…" value={q} onChange={(e) => setQ(e.target.value)} />
          {(results || error) && (
            <ul className="card !p-1 !gap-0 absolute z-[1200] top-11 start-0 w-64 list-none m-0">
              {error && <li className="p-2 text-[12px]">{error}</li>}
              {results?.length === 0 && <li className="p-2 mut">לא נמצאו יישובים</li>}
              {results?.map((r) => (
                <li key={r.id}><button className="w-full text-start p-2 rounded-lg hover:bg-[var(--card2)] cursor-pointer" onClick={() => pick(r)}><b className="text-[13px]">{r.name}</b> <span className="mut">{r.region}</span></button></li>
              ))}
            </ul>
          )}
        </div>
        {favorites.map((f) => <button key={f.id} className={`btn ${f.id === place.id ? 'on' : ''}`} onClick={() => onSelect(f)}>{f.name}</button>)}
        <button className="btn" onClick={onToggleFavorite} aria-pressed={isFav}>{isFav ? '★ הסרה מהמועדפים' : '☆ הוספה למועדפים'}</button>
        <button className="btn" onClick={onRefresh}>רענון</button>
        <button className="btn" onClick={onTheme}>{theme === 'dark' ? 'מצב בהיר' : 'מצב כהה'}</button>
      </div>
    </header>
  );
}
