export interface ManualDay { date: string; mm: number; asOf?: string; missing?: number }

export function summarize(days: ManualDay[], suspects: Record<string, string>) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const months: { month: string; mm: number; days: number }[] = [];
  let gaps = 0;
  sorted.forEach((d, i) => {
    const month = d.date.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, mm: 0, days: 0 });
    months.at(-1)!.mm += d.mm;
    months.at(-1)!.days++;
    if (i && Date.parse(d.date) - Date.parse(sorted[i - 1].date) > 86400_000) gaps++;
  });
  const total = sorted.reduce((a, d) => a + d.mm, 0);
  const suspect = sorted.filter((d) => suspects[d.date]).reduce((a, d) => a + d.mm, 0);
  return {
    months, total, suspect, gaps,
    missing: sorted.reduce((a, d) => a + (d.missing ?? 0), 0),
    rainy: sorted.filter((d) => d.mm >= 0.1).reverse(),
    first: sorted[0], last: sorted.at(-1),
  };
}
