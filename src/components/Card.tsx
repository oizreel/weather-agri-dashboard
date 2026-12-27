import type { ReactNode } from 'react';
import { full } from '../lib/format';
import type { DataKind } from '../lib/types';

const KIND: Record<DataKind, [string, string]> = { observation: ['מדידת תחנה', 'var(--agri)'], forecast: ['תחזית מודל', 'var(--warn)'], estimate: ['אומדן מודל', 'var(--mut)'] };

export function Badge({ kind }: { kind: DataKind }) {
  const [label, color] = KIND[kind];
  return <span style={{ color, borderColor: color }} className="text-[11px] font-bold border rounded-full px-2 py-0.5 whitespace-nowrap">{label}</span>;
}

export function Card({ title, kind, source, at, stale, error, loading, className = '', actions, children }: {
  title: string; kind?: DataKind; source?: string; at?: number; stale?: boolean; error?: string; loading?: boolean; className?: string; actions?: ReactNode; children?: ReactNode;
}) {
  return (
    <section className={`card ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-[15px] font-bold">{title}</h2>
        <div className="flex gap-2 items-center">{actions}{kind && <Badge kind={kind} />}</div>
      </div>
      {loading ? <div className="mut animate-pulse py-6 text-center">טוען נתונים…</div> : children}
      {error && <div role="alert" className="text-[12px]" style={{ color: 'var(--bad)' }}>{stale ? 'מוצג עותק שמור. ' : ''}{error}</div>}
      {(source || at) && <div className="mut mt-auto">{[source, at ? `עודכן ${full(at / 1000)}` : ''].filter(Boolean).join(' · ')}</div>}
    </section>
  );
}
