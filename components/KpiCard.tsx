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
    <dl className="glass grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 overflow-hidden h-full">
      {items.map((k) => (
        // Hairlines drawn as 1px shadows; the tile's clip trims the ones on its outer edge.
        <div key={k.label} className="flex min-w-0 flex-col gap-1 p-4 sm:p-5 shadow-[1px_1px_0_0_var(--edge)] [overflow-wrap:anywhere]">
          <dt className="text-xs text-ink-muted">{k.label}</dt>
          <dd className={`figure text-[1.75rem] leading-tight ${k.accent ? "text-accent" : "text-ink"}`}>
            <Seps text={k.value} />
          </dd>
          {k.sub && <dd className="text-xs leading-normal text-ink-2 text-pretty">{k.sub}</dd>}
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

/** Mono figure text with its thousands commas tucked in (see .sep in globals.css). */
export function Seps({ text }: { text: string }) {
  const parts = text.split(/(?<=\d),(?=\d{3})/);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span className="sep">,</span>}
          {p}
        </span>
      ))}
    </>
  );
}
