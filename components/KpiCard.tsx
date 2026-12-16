export interface Kpi {
  label: string;
  value: string;
  sub?: string;
  /** The one figure that matters most in this view gets the accent. */
  accent?: boolean;
}

/**
 * The timing strip: one panel of figures separated by hairlines, read like a
 * timing tower. Explanations live in the charts' "How to read this", not in
 * hover-only tooltips a phone can't open.
 */
export function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 xl:grid-flow-col xl:auto-cols-fr rounded-2xl bg-surface overflow-hidden">
      {items.map((k) => (
        <div key={k.label} className="flex flex-col gap-1 p-4 sm:p-5 border-edge border-r border-b xl:border-b-0 last:border-r-0">
          <dt className="text-xs text-ink-muted">{k.label}</dt>
          <dd className={`figure text-[1.75rem] leading-tight ${k.accent ? "text-accent" : "text-ink"}`}>{k.value}</dd>
          {k.sub && <dd className="text-[13px] leading-snug text-ink-2">{k.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function fmtPct(v: number | null): string {
  return v === null ? "—" : `${v.toFixed(1)}%`;
}

export function fmtNum(v: number | null, digits = 1): string {
  return v === null ? "—" : v.toFixed(digits);
}
