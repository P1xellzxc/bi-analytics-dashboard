"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SeasonPoint } from "@/lib/analytics";
import { ChartCard } from "./ChartCard";
import { useChartColors } from "./theme";

const fmt1 = (v: number) => v.toFixed(1);
const fmtPctTick = (v: number) => `${v}%`;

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
    return <span style={{ color: c.axis, fontSize: 13 }}>{v}</span>;
  };
}

/** Entity view main chart: share of every point scored that season, so 1960 and 2024 sit on one scale. */
export function PointShareChart({ data, entityName }: { data: { season: number; share: number | null; points: number }[]; entityName: string }) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  return (
    <ChartCard
      title={`${entityName}: share of each season's points`}
      sub="Percent of all championship points scored that season"
      height="h-72 sm:h-80"
      info="Points systems changed many times (10-6-4-3-2-1 until 2002, 25-18-15… since 2010), so raw totals can't compare eras. A share can: 20% of a season's points is a title-contending year in any decade. Peaks are title campaigns; cliffs are car or team changes."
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
          <YAxis {...axisProps} domain={[0, "auto"]} tickFormatter={fmtPctTick} />
          <Tooltip
            contentStyle={c.tooltip}
            formatter={(v, _n, item) => [`${fmt1(Number(v))}% (${Number(item.payload.points).toLocaleString()} pts)`, "Share of points"]}
            labelFormatter={(l) => `Season ${l}`}
          />
          <Area
            type="monotone"
            dataKey="share"
            stroke={c.accent}
            strokeWidth={2}
            fill="url(#share-fill)"
            dot={data.length <= 12 ? { r: 3, fill: c.accent, strokeWidth: 0 } : false}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function ReliabilityChart({ data }: { data: SeasonPoint[] }) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const legend = useLegend();
  const names: Record<string, string> = { mechPct: "Mechanical", incidentPct: "Incident", unknownPct: "Cause not published" };
  const hasUnknown = data.some((d) => (d.unknownPct ?? 0) > 0);
  return (
    <ChartCard
      title="Retirements by season"
      sub="Share of entries that did not finish, by cause"
      info="The engineering story. Mechanical retirements fall from around 30% in the 1950s to single digits today. From 2025 the public data stops giving a cause, so the mechanical and incident lines end in 2024 and those retirements get their own dashed line instead of being guessed into either group."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 20, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="season" {...axisProps} minTickGap={28} />
          <YAxis {...axisProps} domain={[0, "auto"]} tickFormatter={fmtPctTick} />
          <Tooltip
            contentStyle={c.tooltip}
            formatter={(v, name) => [`${fmt1(Number(v))}%`, names[String(name)] ?? name]}
            labelFormatter={(l) => `Season ${l}`}
          />
          <Legend formatter={(v) => legend(names[v] ?? v)} itemSorter={null} />
          <Line type="monotone" dataKey="mechPct" stroke={c.accent} strokeWidth={2} dot={false} connectNulls />
          <Line type="monotone" dataKey="incidentPct" stroke={c.neutral} strokeWidth={1.6} dot={false} connectNulls />
          {hasUnknown && <Line type="monotone" dataKey="unknownPct" stroke={c.soft} strokeWidth={1.6} strokeDasharray="4 4" dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function GridToFinishChart({ data }: { data: { grid: number; avgFinish: number | null; entries: number }[] }) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  // Keep empty slots so the x axis stays even and the "no change" line is true at every slot.
  const lastUsed = data.reduce((m, d) => (d.entries > 0 ? d.grid : m), 0);
  const bars = data.slice(0, lastUsed);
  const first = bars.length ? 1 : undefined;
  const last = lastUsed;
  return (
    <ChartCard
      title="Where each grid slot finishes"
      sub="Average classified finish by starting position"
      info="How much qualifying decides the race. The dashed line is 'finish where you started': a bar below it means drivers starting there usually move forward. Only classified finishes count, so back-of-grid bars flatter the cars that survived. With a driver selected, bars well under the line are the mark of a strong racer; slots with few starts are noisy."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bars} margin={{ top: 5, right: 20, bottom: 0, left: -22 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="grid" {...axisProps} />
          <YAxis {...axisProps} domain={[0, "auto"]} />
          <Tooltip
            contentStyle={c.tooltip}
            cursor={{ fill: c.cursorFill }}
            formatter={(v, _n, item) => [
              `Average finish P${fmt1(Number(v))} (${item.payload.entries.toLocaleString()} starts)`,
              `From grid P${item.payload.grid}`,
            ]}
            labelFormatter={() => ""}
          />
          <Bar dataKey="avgFinish" fill={c.neutral} radius={[3, 3, 0, 0]} />
          {first !== undefined && (
            <ReferenceLine
              segment={[
                { x: first, y: first },
                { x: last, y: last },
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

export function PitStopChart({ data }: { data: SeasonPoint[] }) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const withPits = data.filter((d) => d.avgPitS !== null);
  return (
    <ChartCard
      title="Pit-lane time per stop"
      sub="Average entry-to-exit time by season, 2011 onward"
      info="This is the whole pit-lane drive, not just the 2–3 s stationary stop, so circuit layouts and pit speed limits move it as much as crew speed. The axis starts near the data, not at zero, so a one-second change is visible. Stops over 60 s (red flags, repairs) are left out."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={withPits} margin={{ top: 5, right: 20, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="season" {...axisProps} minTickGap={20} />
          <YAxis {...axisProps} domain={["dataMin - 1", "dataMax + 1"]} allowDecimals={false} tickFormatter={(v) => `${Math.round(Number(v))}s`} />
          <Tooltip contentStyle={c.tooltip} formatter={(v) => [`${fmt1(Number(v))} s`, "Pit-lane time"]} labelFormatter={(l) => `Season ${l}`} />
          <Line type="monotone" dataKey="avgPitS" stroke={c.accent} strokeWidth={2} dot={{ r: 2.5, fill: c.accent, strokeWidth: 0 }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** League view main chart: who won each season, as a share of that season's Grands Prix. */
export function EraDominanceChart({ data }: { data: { seasons: Record<string, number | string>[]; names: string[] } }) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  const legend = useLegend();
  return (
    <ChartCard
      title="Who won each era"
      sub="Share of Grand Prix wins by constructor, every season"
      height="h-80 sm:h-96"
      info="One colour swallowing the chart is a dominance period: Ferrari 2000–2004, Mercedes 2014–2020, Red Bull 2022–2023. Many thin bands mean an open era. Constructors outside the top six for the filters are grouped as Other."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.seasons} margin={{ top: 5, right: 8, bottom: 0, left: -16 }} stackOffset="expand" barCategoryGap={0}>
          <XAxis dataKey="season" {...axisProps} minTickGap={28} />
          <YAxis {...axisProps} tickFormatter={(v) => `${Math.round(Number(v) * 100)}%`} />
          <Tooltip
            contentStyle={c.tooltip}
            cursor={{ fill: c.cursorFill }}
            formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name]}
            labelFormatter={(l) => `Season ${l}`}
            itemSorter={(item) => -Number(item.value ?? 0)}
          />
          <Legend formatter={(v) => legend(String(v))} itemSorter={null} />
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

export function FinishDistributionChart({ data }: { data: { label: string; entries: number }[] }) {
  const c = useChartColors();
  const axisProps = useAxisProps();
  return (
    <ChartCard
      title="Where the entries finished"
      sub="Count of results by finishing position"
      info="The shape of a career or an era. For a top driver the P1 bar (in orange) and P2–P3 dominate; a midfield team piles into P7–P10. A tall DNF bar is a reliability or crash problem: check it with the Result filter."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 20, bottom: 0, left: -8 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} />
          <Tooltip contentStyle={c.tooltip} cursor={{ fill: c.cursorFill }} formatter={(v) => [Number(v).toLocaleString(), "Entries"]} />
          <Bar dataKey="entries" radius={[3, 3, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.label === "P1" ? c.accent : c.neutral} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
