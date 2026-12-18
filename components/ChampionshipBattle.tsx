"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Dataset } from "@/lib/types";
import { legendLeft, useChartColors, useChartMotion } from "./theme";
import { Segmented } from "./Segmented";

export function ChampionshipBattle({ data }: { data: Dataset }) {
  const c = useChartColors();
  const motion = useChartMotion();
  const years = data.battles.map((b) => b.y);
  const [year, setYear] = useState(years[years.length - 1]);
  const [mode, setMode] = useState<"drivers" | "constructors">("drivers");

  const battle = data.battles.find((b) => b.y === year)!;
  const series = mode === "drivers" ? battle.d : battle.c;
  const nameOf = (i: number) => (mode === "drivers" ? data.drivers[i].name : data.constructors[i].name);

  const { chartData, stats } = useMemo(() => {
    const rows = battle.races.map((race, r) => {
      const row: Record<string, number | string> = { round: r + 1, race };
      for (const s of series) row[nameOf(s.i)] = s.p[r] ?? 0;
      return row;
    });
    // Lead changes: how often the championship leader differs from the previous round's.
    let leadChanges = 0;
    let prevLeader = -1;
    for (let r = 0; r < battle.races.length; r++) {
      let leader = -1;
      let best = -1;
      for (const s of series) {
        const v = s.p[r] ?? 0;
        if (v > best) {
          best = v;
          leader = s.i;
        }
      }
      if (prevLeader !== -1 && leader !== prevLeader) leadChanges++;
      if (leader !== -1) prevLeader = leader;
    }
    const final = [...series].sort((a, b) => (b.p[b.p.length - 1] ?? 0) - (a.p[a.p.length - 1] ?? 0));
    const champion = final[0] ? nameOf(final[0].i) : "—";
    const margin =
      final.length > 1 ? (final[0].p[final[0].p.length - 1] ?? 0) - (final[1].p[final[1].p.length - 1] ?? 0) : 0;
    return { chartData: rows, stats: { champion, margin: Math.round(margin * 100) / 100, leadChanges } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battle, mode]);

  return (
    <section className="glass p-5 sm:p-6 flex flex-col gap-5 h-full">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-4">
        <h2 className="text-lg leading-[1.4] text-ink">Title fight, round by round</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <Segmented
            label="Championship"
            value={mode}
            onChange={setMode}
            options={[
              { value: "drivers", label: "Drivers" },
              { value: "constructors", label: "Constructors" },
            ]}
          />
          <select
            id="battle-season"
            aria-label="Season"
            className="h-11.5 bg-raised rounded-full pl-4 pr-9 text-sm text-ink figure cursor-pointer"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[...years].reverse().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-3 border-y border-edge py-3 [overflow-wrap:anywhere]">
        <div className="col-span-2 sm:col-span-1 min-w-0">
          <dt className="text-xs text-ink-muted">Champion</dt>
          <dd className="text-sm text-accent font-medium text-pretty">{stats.champion}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Final margin</dt>
          <dd className="figure text-sm text-ink">{stats.margin} pts</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Lead changes</dt>
          <dd className="figure text-sm text-ink">{stats.leadChanges}</dd>
        </div>
      </dl>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: -15 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="round" stroke={c.axis} fontSize={12} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} />
            <YAxis stroke={c.axis} fontSize={12} fontFamily="var(--font-mono)" tickLine={false} axisLine={false} domain={[0, "auto"]} />
            <Tooltip
              contentStyle={c.tooltip}
              labelFormatter={(l, payload) => `Round ${l}, ${payload?.[0]?.payload?.race ?? ""}`}
              formatter={(v, name) => [Number(v).toLocaleString(), name]}
              itemSorter={(item) => -Number(item.value ?? 0)}
            />
            <Legend {...legendLeft} formatter={(v) => <span style={{ color: c.axis, fontSize: 12 }}>{v}</span>} />
            {series.map((s, k) => (
              <Line
                key={s.i}
                type="monotone"
                dataKey={nameOf(s.i)}
                stroke={c.series[k % c.series.length]}
                strokeWidth={k === 0 ? 2.5 : 1.6}
                dot={false}
                {...motion}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="group border-t border-edge pt-1">
        <summary className="flex min-h-11 items-center cursor-pointer list-none text-sm text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="mr-2 inline-block transition-transform duration-(--base-ms) ease-(--ease) group-open:rotate-90">
            ›
          </span>
          How to read this
        </summary>
        <p className="pb-1 text-sm leading-relaxed text-ink-2 text-pretty">
          Cumulative points for the season&apos;s top {mode === "drivers" ? "drivers" : "constructors"}, whole seasons: the
          filters above don&apos;t apply here. Lines that stay together mean a close season; an early split means dominance. Lead changes count how often the
          championship lead swapped hands: try the 2021 drivers&apos; fight or 2007&apos;s three-way&nbsp;finish.
        </p>
      </details>
    </section>
  );
}
