"use client";

import { useMemo, useState } from "react";
import { StandingRow } from "@/lib/analytics";
import { Segmented } from "./Segmented";

type SortKey = "name" | "entries" | "wins" | "podiums" | "poles" | "lapsLed" | "fastestLaps" | "points" | "pointsPerEntry" | "avgFinish" | "dnfPct";

const COLS: { key: SortKey; label: string; title?: string }[] = [
  { key: "name", label: "Name" },
  { key: "entries", label: "Races", title: "Grand Prix entries in the filtered set (sprints add points only)" },
  { key: "wins", label: "Wins" },
  { key: "podiums", label: "Podiums", title: "Top-3 finishes" },
  { key: "poles", label: "Poles", title: "Qualifying P1 (grid P1 for pre-1994 seasons)" },
  { key: "lapsLed", label: "Laps led", title: "Laps completed in the lead, 1996 onward" },
  { key: "fastestLaps", label: "Fastest laps", title: "Fastest lap of the race, 2004 onward" },
  { key: "points", label: "Points" },
  { key: "pointsPerEntry", label: "Pts/race" },
  { key: "avgFinish", label: "Avg finish", title: "Average classified finishing position" },
  { key: "dnfPct", label: "DNF %", title: "Share of entries that retired" },
];

function sortValue(s: StandingRow, key: SortKey): string | number {
  if (key === "name") return s.name;
  const v = s[key];
  return v === null ? (key === "avgFinish" ? 999 : -1) : v;
}

export function StandingsTable({ drivers, constructors }: { drivers: StandingRow[]; constructors: StandingRow[] }) {
  const [mode, setMode] = useState<"drivers" | "constructors">("drivers");
  const [sortKey, setSortKey] = useState<SortKey>("points");
  const [desc, setDesc] = useState(true);

  const stats = mode === "drivers" ? drivers : constructors;
  const sorted = useMemo(() => {
    return [...stats].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      const cmp = typeof av === "string" ? av.localeCompare(bv as string) : (av as number) - (bv as number);
      return desc ? -cmp : cmp;
    });
  }, [stats, sortKey, desc]);

  const onSort = (key: SortKey) => {
    if (key === sortKey) setDesc(!desc);
    else {
      setSortKey(key);
      setDesc(key !== "name" && key !== "avgFinish");
    }
  };

  return (
    <section className="glass overflow-hidden">
      <div className="p-5 sm:p-6 pb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-4">
        <h2 className="text-lg leading-[1.4] text-ink">Championship table</h2>
        <Segmented
          label="Table"
          value={mode}
          onChange={setMode}
          options={[
            { value: "drivers", label: "Drivers" },
            { value: "constructors", label: "Constructors" },
          ]}
        />
      </div>
      <div className="overflow-x-auto max-h-[480px] overflow-y-auto" tabIndex={0} role="region" aria-label="Championship table, scrollable">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-glass backdrop-blur-xl z-10">
            <tr className="border-b border-edge">
              {COLS.map((c) => (
                <th
                  key={c.key}
                  title={c.title}
                  aria-sort={sortKey === c.key ? (desc ? "descending" : "ascending") : "none"}
                  className={`p-0 text-xs font-normal text-ink-muted whitespace-nowrap ${c.key === "name" ? "text-left" : "text-right"}`}
                >
                  <button
                    type="button"
                    onClick={() => onSort(c.key)}
                    className={`w-full min-h-11 px-3 cursor-pointer hover:text-ink ${c.key === "name" ? "text-left pl-5 sm:pl-6" : "text-right"} ${sortKey === c.key ? "text-ink" : ""}`}
                  >
                    {c.label}
                    {sortKey === c.key && <span className="ml-1 text-accent" aria-hidden="true">{desc ? "↓" : "↑"}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, 100).map((s) => (
              <tr key={`${mode}-${s.idx}`} className="border-b border-edge hover:bg-raised">
                <td className="pl-5 sm:pl-6 pr-3 py-2.5 text-ink whitespace-nowrap">
                  {s.name}
                  <span className="ml-2 text-xs text-ink-muted">{s.sub}</span>
                </td>
                <td className="px-3 py-2.5 text-right figure text-ink-muted">{s.entries.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">{s.wins}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">{s.podiums}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">{s.poles}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">{s.lapsLed.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">{s.fastestLaps}</td>
                <td className="px-3 py-2.5 text-right figure text-accent">{s.points.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">{s.pointsPerEntry.toFixed(2)}</td>
                <td className="px-3 py-2.5 text-right figure text-ink">
                  {s.avgFinish === null ? "—" : s.avgFinish.toFixed(1)}
                </td>
                <td className={`px-3 py-2.5 text-right figure ${s.dnfPct !== null && s.dnfPct > 30 ? "text-neg" : "text-ink"}`}>
                  {s.dnfPct === null ? "—" : `${s.dnfPct.toFixed(1)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-5 sm:px-6 pb-5 sm:pb-6">
        {sorted.length > 100 && (
          <p className="py-3 text-sm text-ink-muted">
            Showing the top 100 of <span className="figure">{sorted.length.toLocaleString()}</span>. Narrow the filters to see the rest.
          </p>
        )}
        <details className="group border-t border-edge pt-1">
          <summary className="flex min-h-11 items-center cursor-pointer list-none text-sm text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="mr-2 inline-block transition-transform duration-(--base-ms) ease-(--ease) group-open:rotate-90">
              ›
            </span>
            How to read this
          </summary>
          <p className="pb-1 text-sm leading-relaxed text-ink-2 text-pretty">
            Grand Prix totals for the filters; points include sprints. Laps led start in 1996 and fastest laps in 2004.
            Compare points per race within an era: calendars and scoring both changed. Tap a column to sort by it.
          </p>
        </details>
      </div>
    </section>
  );
}
