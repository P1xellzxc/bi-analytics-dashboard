"use client";

import { Comeback } from "@/lib/analytics";

export function ComebackTable({ rows }: { rows: Comeback[] }) {
  return (
    <section className="rounded-2xl bg-surface overflow-hidden flex flex-col">
      <div className="p-5 sm:p-6 pb-4">
        <h2 className="text-base font-medium text-ink">Biggest climbs</h2>
        <p className="text-sm text-ink-muted mt-1">Most places gained from grid to finish in one Grand Prix, for the filters above (Indianapolis 500 left out)</p>
      </div>
      <div className="overflow-x-auto overflow-y-auto flex-1 max-h-96" tabIndex={0} role="region" aria-label="Biggest climbs, scrollable">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface z-10">
            <tr className="border-b border-edge">
              <th className="pl-5 sm:pl-6 pr-3 py-2.5 text-xs font-normal text-ink-muted text-left">Driver</th>
              <th className="px-3 py-2.5 text-xs font-normal text-ink-muted text-left">Race</th>
              <th className="px-3 py-2.5 text-xs font-normal text-ink-muted text-right whitespace-nowrap">Grid → finish</th>
              <th className="pl-3 pr-5 sm:pr-6 py-2.5 text-xs font-normal text-ink-muted text-right">Gained</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-edge hover:bg-raised">
                <td className="pl-5 sm:pl-6 pr-3 py-2.5 text-ink whitespace-nowrap">
                  {r.driver}
                  <span className="block text-xs text-ink-muted">{r.constructor}</span>
                </td>
                <td className="px-3 py-2.5 text-ink-2">
                  <span className="figure">{r.year}</span> {r.race}
                </td>
                <td className="px-3 py-2.5 text-right figure text-ink whitespace-nowrap">
                  P{r.grid} → P{r.finish}
                </td>
                <td className="pl-3 pr-5 sm:pr-6 py-2.5 text-right figure text-accent">+{r.gained}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-xs text-ink-muted">
                  No comeback drives in the current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
