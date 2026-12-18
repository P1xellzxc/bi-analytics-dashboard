"use client";

import { Comeback } from "@/lib/analytics";

export function ComebackTable({ rows }: { rows: Comeback[] }) {
  return (
    <section className="glass overflow-hidden flex flex-col h-full">
      <div className="p-5 sm:p-6 pb-4">
        <h2 className="text-lg leading-[1.4] text-ink">Biggest climbs</h2>
      </div>
      <div className="overflow-x-auto overflow-y-auto flex-1 max-h-96 lg:max-h-none lg:flex-[1_1_0px] lg:min-h-72" tabIndex={0} role="region" aria-label="Biggest climbs, scrollable">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-glass backdrop-blur-xl z-10">
            <tr className="border-b border-edge">
              <th className="pl-5 sm:pl-6 pr-3 py-2.5 text-xs font-normal text-ink-muted text-left">Driver</th>
              <th className="hidden sm:table-cell px-3 py-2.5 text-xs font-normal text-ink-muted text-left">Race</th>
              <th className="pl-3 pr-5 sm:pr-3 py-2.5 text-xs font-normal text-ink-muted text-right whitespace-nowrap">Grid → finish</th>
              <th className="hidden sm:table-cell pl-3 pr-5 sm:pr-6 py-2.5 text-xs font-normal text-ink-muted text-right">Gained</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-edge hover:bg-raised">
                <td className="pl-5 sm:pl-6 pr-3 py-2.5 text-ink">
                  <span className="whitespace-nowrap">{r.driver}</span>
                  {/* On a phone the race rides under the team, so the gain column stays on screen. */}
                  <span className="block text-xs leading-normal text-ink-muted text-pretty">
                    {r.constructor}
                    <span className="sm:hidden">
                      , <span className="figure">{r.year}</span> {r.race}
                    </span>
                  </span>
                </td>
                <td className="hidden sm:table-cell px-3 py-2.5 text-ink-2">
                  <span className="figure">{r.year}</span> {r.race}
                </td>
                <td className="pl-3 pr-5 sm:pr-3 py-2.5 text-right figure text-ink whitespace-nowrap">
                  {/* On a phone the gain sits above its grid-to-finish pair: two columns instead of four. */}
                  <span className="block text-accent sm:hidden">+{r.gained}</span>
                  P{r.grid} → P{r.finish}
                </td>
                <td className="hidden sm:table-cell pl-3 pr-5 sm:pr-6 py-2.5 text-right figure text-accent">+{r.gained}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="pl-5 sm:pl-6 pr-3 py-6 text-left text-sm text-ink-muted">
                  No comeback drives in the current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <details className="group mx-5 sm:mx-6 mb-5 sm:mb-6 mt-auto border-t border-edge pt-1">
        <summary className="flex min-h-11 items-center cursor-pointer list-none text-sm text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="mr-2 inline-block transition-transform duration-(--base-ms) ease-(--ease) group-open:rotate-90">
            ›
          </span>
          How to read this
        </summary>
        <p className="pb-1 text-sm leading-relaxed text-ink-2 text-pretty">
          Most places gained from grid to classified finish in one Grand Prix, for the filters above. The 1950–1960
          Indianapolis 500s are left out: their 33-car oval fields would fill the list.
        </p>
      </details>
    </section>
  );
}
