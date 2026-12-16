"use client";

import { useMemo, useState } from "react";
import { StandingRow } from "@/lib/analytics";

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

  const seg = (active: boolean) =>
    `h-11 px-4 text-sm transition-colors cursor-pointer ${active ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"}`;

  return (
    <section className="rounded-2xl bg-surface overflow-hidden">
      <div className="p-5 sm:p-6 pb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h2 className="text-base font-medium text-ink">Championship table</h2>
          <p className="text-sm text-ink-muted mt-1 max-w-[60ch] text-pretty">
            Grand Prix totals over the filters; points include sprints. Sort by any column. Points per race is fairer
            than total points, since calendars grew from 7 races in 1950 to 24 today, but scoring changed too: compare it
            within an era. Laps led start in 1996 and fastest laps in 2004, when the lap-by-lap records begin.
          </p>
        </div>
        <div role="group" aria-label="Table" className="flex rounded-full border border-edge overflow-hidden">
          <button type="button" aria-pressed={mode === "drivers"} className={seg(mode === "drivers")} onClick={() => setMode("drivers")}>
            Drivers
          </button>
          <button type="button" aria-pressed={mode === "constructors"} className={seg(mode === "constructors")} onClick={() => setMode("constructors")}>
            Constructors
          </button>
        </div>
      </div>
      <div className="overflow-x-auto max-h-[480px] overflow-y-auto" tabIndex={0} role="region" aria-label="Championship table, scrollable">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface z-10">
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
      {sorted.length > 100 && (
        <p className="px-5 sm:px-6 py-3 text-xs text-ink-muted border-t border-edge">
          Showing the top 100 of {sorted.length.toLocaleString()}. Narrow the filters to see the rest.
        </p>
      )}
    </section>
  );
}
