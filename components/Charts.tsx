"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SeasonLeader, SeasonPoint } from "@/lib/analytics";
import { ChartCard } from "./ChartCard";
import { legendLeft, useChartColors, useChartMotion } from "./theme";

const fmt1 = (v: number) => v.toFixed(1);
const fmtPctTick = (v: number) => `${v}%`;
const pct0 = (v: number) => `${Math.round(v)}%`;

function useAxisProps() {
  const c = useChartColors();
  return {
    stroke: c.axis,
    fontSize: 12,
    fontFamily: "var(--font-mono)",
    tickLine: false,
    axisLine: false,
  } as const;
}

function useLegend() {
  const c = useChartColors();
  return function legendLabel(v: string) {
    return <span style={{ color: c.axis, fontSize: 12 }}>{v}</span>;
  };
}

type Tile = { className?: string; height?: string };

/** Entity view main chart: share of every point scored that season, so 1960 and 2024 sit on one scale. */
export function PointShareChart({
  data,
  entityName,
  className,
  height,
}: { data: { season: number; share: number | null; points: number }[]; entityName: string } & Tile) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const motion = useChartMotion();
  const scored = data.filter((d) => d.share !== null) as { season: number; share: number; points: number }[];
  const peak = scored.reduce<(typeof scored)[number] | null>((m, d) => (m === null || d.share > m.share ? d : m), null);
  const latest = scored[scored.length - 1];
  const insight =
    peak === null
      ? `${entityName} scored no points under these filters.`
      : peak.season === latest.season
        ? `Best season: ${peak.season}, with ${pct0(peak.share)} of all points scored.`
        : `Best season: ${peak.season}, with ${pct0(peak.share)} of all points scored. ${latest.season}: ${pct0(latest.share)}.`;
  return (
    <ChartCard
      title={`${entityName}: share of each season's points`}
      insight={insight}
      sub="Percent of all championship points scored that season"
      className={className}
      height={height ?? "h-72 sm:h-80"}
      info="Points systems changed many times (10-6-4-3-2-1 until 2002, 25-18-15… since 2010), so raw totals can't compare eras. A share can: 20% of a season's points is a title-contending year in any decade. Peaks are title campaigns; cliffs are car or team changes. The dashed line marks the best season."
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 5, right: 20, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="share-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.accent} stopOpacity={0.28} />
              <stop offset="100%" stopColor={c.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="season" {...axisProps} minTickGap={28} />
          <YAxis {...axisProps} domain={[0, "auto"]} tickCount={4} tickFormatter={fmtPctTick} />
          <Tooltip
            contentStyle={c.tooltip}
            formatter={(v, _n, item) => [`${fmt1(Number(v))}% (${Number(item.payload.points).toLocaleString()} pts)`, "Share of points"]}
            labelFormatter={(l) => `Season ${l}`}
          />
          {peak && scored.length > 1 && <ReferenceLine x={peak.season} stroke={c.axis} strokeDasharray="3 4" />}
          <Area
            type="monotone"
            dataKey="share"
            stroke={c.accent}
            strokeWidth={2}
            fill="url(#share-fill)"
            {...motion}
            dot={data.length <= 12 ? { r: 3, fill: c.accent, strokeWidth: 0 } : false}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Mean of a per-season value across one decade's seasons. */
function decadeMean(data: SeasonPoint[], key: "mechPct" | "incidentPct", decade: number) {
  const vals = data.filter((d) => Math.floor(d.season / 10) * 10 === decade && d[key] !== null).map((d) => d[key] as number);
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
}

export function ReliabilityChart({ data, className }: { data: SeasonPoint[] } & Tile) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const motion = useChartMotion();
  const legend = useLegend();
  const names: Record<string, string> = { mechPct: "Mechanical", incidentPct: "Incident", unknownPct: "Cause not published" };
  const hasUnknown = data.some((d) => (d.unknownPct ?? 0) > 0);
  const known = data.filter((d) => d.mechPct !== null);

  let insight: string;
  if (known.length === 0) {
    const u = data.map((d) => d.unknownPct ?? 0);
    insight = `${pct0(u.reduce((s, v) => s + v, 0) / Math.max(u.length, 1))} of cars retired; causes are not published from 2025.`;
  } else {
    const d0 = Math.floor(known[0].season / 10) * 10;
    const d1 = Math.floor(known[known.length - 1].season / 10) * 10;
    const m0 = decadeMean(data, "mechPct", d0) ?? 0;
    const m1 = decadeMean(data, "mechPct", d1) ?? 0;
    insight =
      d0 === d1
        ? `Mechanical failures stopped ${pct0(m0)} of cars in the ${d0}s.`
        : `Mechanical failures stopped ${pct0(m0)} of cars in the ${d0}s and ${pct0(m1)} in the ${d1}s.`;
  }

  return (
    <ChartCard
      title="Retirements by season"
      insight={insight}
      sub="Share of entries that did not finish, by cause"
      className={className}
      info="The engineering story. Mechanical retirements fall from around 30% in the 1950s to single digits today. From 2025 the public data stops giving a cause, so the mechanical and incident lines end in 2024 and those retirements get their own dashed line instead of being guessed into either group."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 20, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="season" {...axisProps} minTickGap={28} />
          <YAxis {...axisProps} domain={[0, "auto"]} tickCount={4} tickFormatter={fmtPctTick} />
          <Tooltip
            contentStyle={c.tooltip}
            formatter={(v, name) => [`${fmt1(Number(v))}%`, names[String(name)] ?? name]}
            labelFormatter={(l) => `Season ${l}`}
          />
          <Legend {...legendLeft} formatter={(v) => legend(names[v] ?? v)} itemSorter={null} />
          {known.length > 0 && <Line type="monotone" dataKey="mechPct" stroke={c.accent} strokeWidth={2.2} dot={false} connectNulls {...motion} />}
          {known.length > 0 && <Line type="monotone" dataKey="incidentPct" stroke={c.neutral} strokeWidth={1.6} dot={false} connectNulls {...motion} />}
          {hasUnknown && (
            <Line
              type="monotone"
              dataKey="unknownPct"
              stroke={c.soft}
              strokeWidth={1.6}
              strokeDasharray="4 4"
              dot={{ r: 2 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function GridToFinishChart({ data, className }: { data: { grid: number; avgFinish: number | null; entries: number }[] } & Tile) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const motion = useChartMotion();
  // Keep empty slots so the x axis stays even and the "no change" line is true at every slot.
  const lastUsed = data.reduce((m, d) => (d.entries > 0 ? d.grid : m), 0);
  const bars = data.slice(0, lastUsed);
  const used = bars.filter((d) => d.avgFinish !== null) as { grid: number; avgFinish: number; entries: number }[];
  // Even steps from P1 (there is no P0), up to the highest bar or slot.
  const gridTop = Math.max(lastUsed, ...used.map((d) => Math.ceil(d.avgFinish)), 1);
  const gridTicks = [1, 5, 10, 15, 20, 25, 30].filter((t) => t <= gridTop);
  const front = used[0];
  const ten = used.find((d) => d.grid === 10);

  let insight = "No classified finishes under these filters.";
  if (front) {
    const from = front.grid === 1 ? "From pole" : `From P${front.grid}`;
    insight = `${from}, cars finish P${fmt1(front.avgFinish)} on average`;
    insight += ten && ten !== front ? `; from P10, P${fmt1(ten.avgFinish)}.` : ".";
  }

  return (
    <ChartCard
      title="Where each grid slot finishes"
      insight={insight}
      sub="Average classified finish by starting slot. Teal gains places, grey loses them."
      className={className}
      info="How much qualifying decides the race. The dashed line is 'finish where you started': a bar below it means drivers starting there usually move forward. Only classified finishes count, so back-of-grid bars flatter the cars that survived. With a driver selected, bars well under the line are the mark of a strong racer; slots with few starts are noisy."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bars} margin={{ top: 5, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="grid" {...axisProps} interval="preserveStartEnd" />
          <YAxis {...axisProps} domain={[0, gridTop]} ticks={gridTicks} tickFormatter={(v) => `P${v}`} />
          <Tooltip
            contentStyle={c.tooltip}
            cursor={{ fill: c.cursorFill }}
            formatter={(v, _n, item) => [
              `Average finish P${fmt1(Number(v))} (${item.payload.entries.toLocaleString()} starts)`,
              `From grid P${item.payload.grid}`,
            ]}
            labelFormatter={() => ""}
          />
          <Bar dataKey="avgFinish" radius={[3, 3, 0, 0]} {...motion}>
            {bars.map((d) => (
              <Cell key={d.grid} fill={d.avgFinish !== null && d.avgFinish > d.grid ? c.soft : c.neutral} />
            ))}
          </Bar>
          {bars.length > 0 && (
            <ReferenceLine
              segment={[
                { x: 1, y: 1 },
                { x: lastUsed, y: lastUsed },
              ]}
              stroke={c.axis}
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function PitStopChart({ data, className, height }: { data: SeasonPoint[] } & Tile) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const motion = useChartMotion();
  const withPits = data.filter((d) => d.avgPitS !== null) as (SeasonPoint & { avgPitS: number })[];
  const fastest = withPits.reduce<(typeof withPits)[number] | null>((m, d) => (m === null || d.avgPitS < m.avgPitS ? d : m), null);
  const slowest = withPits.reduce<(typeof withPits)[number] | null>((m, d) => (m === null || d.avgPitS > m.avgPitS ? d : m), null);
  // Whole seconds in even steps around the data (the axis starts near it, not at zero).
  const pitLo = fastest ? Math.floor(fastest.avgPitS) : 0;
  const pitSpan = Math.max((slowest ? Math.ceil(slowest.avgPitS) : 1) - pitLo, 1);
  const pitStep = pitSpan > 4 ? 2 : 1;
  const pitHi = pitLo + Math.ceil(pitSpan / pitStep) * pitStep;
  const pitTicks = Array.from({ length: Math.floor((pitHi - pitLo) / pitStep) + 1 }, (_, k) => pitLo + k * pitStep);
  const insight =
    fastest === null || slowest === null
      ? "No pit stop data under these filters (it starts in 2011)."
      : fastest === slowest
        ? `${fmt1(fastest.avgPitS)} s in the pit lane per stop in ${fastest.season}.`
        : `Quickest: ${fastest.season}, ${fmt1(fastest.avgPitS)} s per stop. Slowest: ${slowest.season}, ${fmt1(slowest.avgPitS)} s.`;
  return (
    <ChartCard
      title="Pit-lane time per stop"
      insight={insight}
      sub="Average entry-to-exit time by season, 2011 onward; orange marks the quickest"
      className={className}
      height={height ?? "h-44 sm:h-48"}
      info="This is the whole pit-lane drive, not just the 2–3 s stationary stop, so circuit layouts and pit speed limits move it as much as crew speed. The axis starts near the data, not at zero, so a one-second change is visible. Stops over 60 s (red flags, repairs) are left out."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={withPits} margin={{ top: 8, right: 20, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="season" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} domain={[pitLo, pitHi]} ticks={pitTicks} padding={{ bottom: 10 }} tickFormatter={(v) => `${v}s`} />
          <Tooltip contentStyle={c.tooltip} formatter={(v) => [`${fmt1(Number(v))} s`, "Pit-lane time"]} labelFormatter={(l) => `Season ${l}`} />
          <Line
            type="monotone"
            dataKey="avgPitS"
            stroke={c.neutral}
            strokeWidth={2}
            connectNulls
            {...motion}
            dot={(p: { cx?: number; cy?: number; payload?: { season: number } }) => {
              const best = p.payload?.season === fastest?.season;
              return <circle key={p.payload?.season} cx={p.cx} cy={p.cy} r={best ? 5 : 2.5} fill={best ? c.accent : c.neutral} stroke="none" />;
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** League view main chart: who won each season, as a share of that season's Grands Prix. */
export function EraDominanceChart({
  data,
  className,
  height,
}: { data: { seasons: Record<string, number | string>[]; names: string[]; leaders: SeasonLeader[] } } & Tile) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const legend = useLegend();
  const latest = data.leaders[data.leaders.length - 1];
  // Most one-sided season, among seasons with at least 5 Grands Prix won in the filters.
  const peak = data.leaders
    .filter((l) => l.races >= 5)
    .reduce<SeasonLeader | null>((m, l) => (m === null || l.wins / l.races > m.wins / m.races ? l : m), null);
  let insight = "No Grand Prix wins under these filters.";
  if (latest) {
    insight = `${latest.name} won ${latest.wins} of ${latest.races} Grands Prix in ${latest.season}.`;
    if (peak && peak.season !== latest.season)
      insight += ` Most one-sided season: ${peak.name} in ${peak.season}, ${peak.wins} of ${peak.races}.`;
  }
  return (
    <ChartCard
      title="Who won each era"
      insight={insight}
      sub="Share of Grand Prix wins by constructor, every season"
      className={className}
      height={height ?? "h-80 sm:h-96"}
      info="One colour filling a column is a season one team ruled: McLaren 1988, Mercedes 2014–2020, Red Bull 2023. Many thin bands mean an open era. Constructors outside the top six for the filters are grouped as Other, the pale ground."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.seasons} margin={{ top: 5, right: 8, bottom: 0, left: -16 }} stackOffset="expand" barCategoryGap={0}>
          <XAxis dataKey="season" {...axisProps} minTickGap={28} />
          <YAxis {...axisProps} tickCount={3} tickFormatter={(v) => `${Math.round(Number(v) * 100)}%`} />
          <Tooltip
            contentStyle={c.tooltip}
            cursor={{ fill: c.cursorFill }}
            formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name]}
            labelFormatter={(l) => `Season ${l}`}
            itemSorter={(item) => -Number(item.value ?? 0)}
          />
          <Legend {...legendLeft} formatter={(v) => legend(String(v))} itemSorter={null} />
          {data.names.map((name, k) => (
            <Bar
              key={name}
              dataKey={name}
              stackId="wins"
              fill={name === "Other" ? c.other : c.series[k % c.series.length]}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function FinishDistributionChart({ data, className }: { data: { label: string; entries: number }[] } & Tile) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const motion = useChartMotion();
  const total = data.reduce((s, d) => s + d.entries, 0);
  const rows = data.map((d) => ({ ...d, share: total ? (d.entries / total) * 100 : 0 }));
  const podium = rows.filter((d) => d.label === "P1" || d.label === "P2–P3").reduce((s, d) => s + d.share, 0);
  const dnf = rows.find((d) => d.label === "DNF/NC")?.share ?? 0;
  const insight = total ? `${pct0(podium)} reached the podium; ${pct0(dnf)} did not finish.` : "No results under these filters.";
  return (
    <ChartCard
      title="Where the entries finished"
      insight={insight}
      sub="Share of Grand Prix results by finishing position"
      className={className}
      info="The shape of a career or an era. For a top driver the P1 bar (in orange) and P2–P3 dominate; a midfield team piles into P7–P10. A tall DNF bar is a reliability or crash problem: check it with the Result filter."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 22, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="label" {...axisProps} interval={0} fontSize={11} fontFamily="var(--font-sans)" />
          <YAxis hide domain={[0, "auto"]} />
          <Tooltip
            contentStyle={c.tooltip}
            cursor={{ fill: c.cursorFill }}
            formatter={(v, _n, item) => [`${fmt1(Number(v))}% (${item.payload.entries.toLocaleString()} results)`, item.payload.label]}
            labelFormatter={() => ""}
          />
          <Bar dataKey="share" radius={[3, 3, 0, 0]} {...motion}>
            {rows.map((d) => (
              <Cell key={d.label} fill={d.label === "P1" ? c.accent : d.label === "DNF/NC" ? c.soft : c.neutral} />
            ))}
            <LabelList dataKey="share" position="top" formatter={(v) => pct0(Number(v))} style={{ fill: c.axis, fontSize: 12, fontFamily: "var(--font-mono)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
