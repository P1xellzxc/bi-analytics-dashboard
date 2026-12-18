"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  HeadToHead,
  PaceMetric,
  paceByRound,
  paceRanking,
  paceSeasons,
  teammateHeadToHead,
} from "@/lib/analytics";
import { Dataset } from "@/lib/types";
import { ChartCard } from "./ChartCard";
import { legendLeft, useChartColors, useChartMotion } from "./theme";
import { Segmented } from "./Segmented";

const gapFmt = (v: number) => (v === 0 ? "fastest" : `+${v.toFixed(2)}%`);

/** Even gap-axis steps from 0% (the fastest car) down to the slowest value shown. */
function gapAxis(values: (number | null | undefined)[]) {
  const max = Math.max(0.1, ...values.filter((v): v is number => typeof v === "number"));
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10].find((st) => max / st <= 4) ?? 20;
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => Math.round(k * step * 100) / 100);
  const digits = step >= 1 ? 0 : Number.isInteger(Math.round(step * 1000) / 100) ? 1 : 2;
  return { domain: [0, top] as [number, number], ticks, fmt: (v: number) => (v === 0 ? "0%" : `${Number(v).toFixed(digits)}%`) };
}

/** One row of a head-to-head: left count, a split bar, right count. */
function SplitRow({
  label,
  left,
  right,
  unit = "",
}: {
  label: string;
  left: number;
  right: number;
  unit?: string;
}) {
  const total = left + right;
  const lw = total ? (left / total) * 100 : 50;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className={`figure ${left > right ? "text-accent" : "text-ink"}`}>
          {left.toLocaleString()}
          {unit}
        </span>
        <span className="text-xs text-ink-muted">{label}</span>
        <span className={`figure ${right > left ? "text-accent" : "text-ink"}`}>
          {right.toLocaleString()}
          {unit}
        </span>
      </div>
      <div
        className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full"
        aria-hidden="true"
      >
        <div
          className={left >= right ? "bg-accent" : "bg-teal/50"}
          style={{ width: `${lw}%` }}
        />
        <div
          className={right > left ? "bg-accent" : "bg-teal/50"}
          style={{ width: `${100 - lw}%` }}
        />
      </div>
    </div>
  );
}

function HeadToHeadTile({
  h,
  team,
  season,
}: {
  h: HeadToHead | null;
  team: string;
  season: number;
}) {
  if (!h) {
    return (
      <section className="glass p-5 sm:p-6 lg:col-span-4">
        <h3 className="text-sm text-ink-2">Teammate head to head</h3>
        <p className="text-lg leading-[1.4] text-ink mt-1.5 text-pretty">
          {team} ran fewer than two drivers in {season}.
        </p>
      </section>
    );
  }
  const q = h.quali[0] - h.quali[1];
  const leader = q === 0 ? null : q > 0 ? h.a : h.b;
  const gap = h.qualiGapMs;
  const insight =
    leader === null
      ? `${h.a} and ${h.b} split qualifying ${h.quali[0]}–${h.quali[1]}.`
      : `${leader} out-qualified their teammate ${Math.max(...h.quali)} times to ${Math.min(...h.quali)}.`;
  return (
    <section className="glass p-5 sm:p-6 flex flex-col gap-5 lg:col-span-4">
      <div>
        <h3 className="text-sm text-ink-2">Teammate head to head, {season}</h3>
        <p className="text-lg leading-[1.4] text-ink mt-1.5 text-pretty">
          {insight}
        </p>
      </div>
      <div className="flex justify-between gap-4 text-sm text-ink">
        <span className="min-w-0 text-pretty">{h.a}</span>
        <span className="min-w-0 text-pretty text-right">{h.b}</span>
      </div>
      <div className="flex flex-col gap-4">
        <SplitRow label="Qualifying" left={h.quali[0]} right={h.quali[1]} />
        <SplitRow
          label="Race, both finished"
          left={h.race[0]}
          right={h.race[1]}
        />
        <SplitRow label="Points" left={h.points[0]} right={h.points[1]} />
      </div>
      <p className="mt-auto text-sm text-ink-2 border-t border-edge pt-3 text-pretty">
        Same car, so the purest driver comparison: <span className="figure text-ink">{h.races}</span> races together.
        {gap !== null && (
          <>
            {" "}Median qualifying gap:{" "}
            <span className="figure text-ink">
              {(Math.abs(gap) / 1000).toFixed(3)}s
            </span>{" "}
            in favour of {gap <= 0 ? h.a : h.b}.
          </>
        )}
      </p>
    </section>
  );
}

export function TeamPerformance({
  data,
  preferredTeam,
}: {
  data: Dataset;
  preferredTeam: number | null;
}) {
  const c = useChartColors();
  const seasons = useMemo(() => paceSeasons(data), [data]);
  const [season, setSeason] = useState(seasons[seasons.length - 1]);
  const [metric, setMetric] = useState<PaceMetric>("quali");

  const ranking = useMemo(
    () => paceRanking(data, season, metric),
    [data, season, metric],
  );
  // The global constructor filter picks the team when it raced this season; else the season's fastest car.
  const [picked, setPicked] = useState<number | null>(null);
  const inSeason = (i: number | null) =>
    i !== null && ranking.some((t) => t.con === i);
  const team = inSeason(picked)
    ? picked!
    : inSeason(preferredTeam)
      ? preferredTeam!
      : ranking[0]?.con;
  const me = ranking.find((t) => t.con === team);
  const myRank = ranking.findIndex((t) => t.con === team);
  // Closest rival: the next car ahead, or the one behind when this team led.
  const rival = myRank > 0 ? ranking[myRank - 1] : ranking[1];

  const rounds = useMemo(
    () =>
      me && rival ? paceByRound(data, season, metric, [me.con, rival.con]) : [],
    [data, season, metric, me, rival],
  );
  const h2h = useMemo(
    () => (team === undefined ? null : teammateHeadToHead(data, season, team)),
    [data, season, team],
  );

  const roundAxis = gapAxis(
    rounds.flatMap((r) => [me ? (r[me.name] as number | null) : null, rival ? (r[rival.name] as number | null) : null]),
  );
  const motion = useChartMotion();
  const what = metric === "quali" ? "over one lap" : "in race pace";
  const rankInsight = !me
    ? "No pace data for this season."
    : myRank === 0
      ? `${me.name} had the fastest car ${what}: quickest in ${me.fastest} of ${me.rounds} rounds.`
      : `${me.name} ranked P${myRank + 1} ${what}, ${me.gap.toFixed(2)}% off the fastest car.`;
  const ahead = rounds.filter(
    (r) =>
      me &&
      rival &&
      r[me.name] !== null &&
      r[rival.name] !== null &&
      Number(r[me.name]) < Number(r[rival.name]),
  ).length;
  const both = rounds.filter(
    (r) => me && rival && r[me.name] !== null && r[rival.name] !== null,
  ).length;
  const roundInsight =
    me && rival
      ? `${me.name} was ahead of ${rival.name} in ${ahead} of ${both} rounds.`
      : "";

  const selectCls =
    "h-11.5 bg-raised rounded-full pl-4 pr-9 text-sm text-ink cursor-pointer max-w-[14rem] truncate";
  const axis = {
    stroke: c.axis,
    fontSize: 12,
    fontFamily: "var(--font-mono)",
    tickLine: false,
    axisLine: false,
  } as const;

  return (
    <section
      aria-labelledby="team-perf"
      className="flex flex-col gap-4 sm:gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-4">
        <h2
          id="team-perf"
          className="font-display [font-variation-settings:'opsz'_11] text-[1.75rem] sm:text-4xl leading-tight text-ink hyphens-auto [overflow-wrap:anywhere]"
        >
          Team performance
        </h2>
        <div className="flex flex-wrap gap-2 items-center">
          <select
            id="tp-team"
            aria-label="Team"
            className={selectCls}
            value={team ?? ""}
            onChange={(e) => setPicked(Number(e.target.value))}
          >
            {ranking
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((t) => (
                <option key={t.con} value={t.con}>
                  {t.name}
                </option>
              ))}
          </select>
          <select
            id="tp-season"
            aria-label="Season"
            className={`${selectCls} figure`}
            value={season}
            onChange={(e) => setSeason(Number(e.target.value))}
          >
            {[...seasons].reverse().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <Segmented
            label="Pace measure"
            value={metric}
            onChange={setMetric}
            options={[
              { value: "quali", label: "One lap" },
              { value: "race", label: "Race pace" },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <ChartCard
          title={`Car pace ranking, ${season}`}
          insight={rankInsight}
          sub={
            metric === "quali"
              ? "Median gap of each team's best qualifying lap to the fastest of the weekend"
              : "Median gap of each team's best driver's clean race laps to the best team's"
          }
          className="lg:col-span-5"
          height={ranking.length > 10 ? "h-96" : "h-80"}
          info={`Grands Prix from ${seasons[0]}, the first season with complete qualifying times. The 'supertime' method: take each team's single best qualifying lap of the weekend as a percentage of the fastest, then the median across the season, so one wet session or one penalty can't skew it. Race pace uses clean laps only: no lap 1, no in- or out-laps, nothing more than 5% off the driver's own median (safety cars, damage). 0% is the fastest car.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={ranking}
              layout="vertical"
              margin={{ top: 0, right: 56, bottom: 0, left: 0 }}
              barCategoryGap={4}
            >
              <XAxis type="number" hide domain={[0, "auto"]} />
              <YAxis
                type="category"
                dataKey="name"
                width={112}
                {...axis}
                fontFamily="var(--font-sans)"
                fontSize={12}
                interval={0}
              />
              <Tooltip
                contentStyle={c.tooltip}
                cursor={{ fill: c.cursorFill }}
                formatter={(v, _n, item) => [
                  `${gapFmt(Number(v))}, fastest in ${item.payload.fastest} of ${item.payload.rounds}`,
                  "Median gap",
                ]}
              />
              <Bar
                dataKey="gap"
                radius={[0, 3, 3, 0]}
                minPointSize={2}
                isAnimationActive={false}
              >
                {ranking.map((t) => (
                  <Cell
                    key={t.con}
                    fill={
                      t.con === team
                        ? c.accent
                        : rival && t.con === rival.con
                          ? c.neutral
                          : c.other
                    }
                  />
                ))}
                <LabelList
                  dataKey="gap"
                  position="right"
                  formatter={(v) => gapFmt(Number(v))}
                  style={{
                    fill: c.axis,
                    fontSize: 12,
                    fontFamily: "var(--font-mono)",
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title={
            me && rival
              ? `${me.name} against ${rival.name}, round by round`
              : "Round by round"
          }
          insight={roundInsight}
          sub={`Gap to the fastest car ${what} at each round; higher on the chart is faster`}
          className="lg:col-span-7"
          height="h-80 lg:h-auto lg:flex-1 lg:min-h-80"
          info="The closest rival is the next car up the ranking (or the one behind, when the chosen team led). Lines at the top are rounds where that team had the fastest car; the space between the lines is the gap the slower team had to find. Wet sessions and red flags make single rounds jump."
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={rounds}
              margin={{ top: 10, right: 16, bottom: 0, left: -8 }}
            >
              <CartesianGrid stroke={c.grid} vertical={false} />
              <XAxis dataKey="round" {...axis} />
              <YAxis
                {...axis}
                reversed
                domain={roundAxis.domain}
                ticks={roundAxis.ticks}
                interval={0}
                tickFormatter={roundAxis.fmt}
              />
              <Tooltip
                contentStyle={c.tooltip}
                labelFormatter={(l, payload) =>
                  `Round ${l}, ${payload?.[0]?.payload?.race ?? ""}`
                }
                formatter={(v, name) => [gapFmt(Number(v)), name]}
              />
              <Legend
                {...legendLeft}
                formatter={(v) => (
                  <span style={{ color: c.axis, fontSize: 12 }}>{v}</span>
                )}
              />
              {me && (
                <Line
                  type="linear"
                  dataKey={me.name}
                  stroke={c.accent}
                  strokeWidth={2.4}
                  dot={{ r: 2.5, fill: c.accent, strokeWidth: 0 }}
                  connectNulls
                  {...motion}
                />
              )}
              {rival && (
                <Line
                  type="linear"
                  dataKey={rival.name}
                  stroke={c.neutral}
                  strokeWidth={1.8}
                  dot={{ r: 2, fill: c.neutral, strokeWidth: 0 }}
                  connectNulls
                  {...motion}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <HeadToHeadTile h={h2h} team={me?.name ?? ""} season={season} />

        <TeamSeasonTrend
          data={data}
          team={team}
          metric={metric}
          className="lg:col-span-8"
        />
      </div>
    </section>
  );
}

/** The chosen team's season-median gap across every season with pace data: the development story. */
function TeamSeasonTrend({
  data,
  team,
  metric,
  className,
}: {
  data: Dataset;
  team: number | undefined;
  metric: PaceMetric;
  className?: string;
}) {
  const c = useChartColors();
  const seasons = useMemo(() => paceSeasons(data), [data]);
  const rows = useMemo(
    () =>
      seasons.map((y) => {
        const r = paceRanking(data, y, metric);
        const i = r.findIndex((t) => t.con === team);
        return {
          season: y,
          gap: i >= 0 ? r[i].gap : null,
          rank: i >= 0 ? i + 1 : null,
        };
      }),
    [data, seasons, metric, team],
  );
  const motion = useChartMotion();
  if (team === undefined) return null;
  const trendAxis = gapAxis(rows.map((r) => r.gap));
  const name = data.constructors[team].name;
  const raced = rows.filter((r) => r.gap !== null) as {
    season: number;
    gap: number;
    rank: number;
  }[];
  const fastestYears = raced.filter((r) => r.rank === 1).map((r) => r.season);
  const best = raced.reduce<(typeof raced)[number] | null>(
    (m, r) => (m === null || r.gap < m.gap ? r : m),
    null,
  );
  const insight =
    fastestYears.length > 0
      ? `${name} had the fastest car in ${fastestYears.length} ${fastestYears.length === 1 ? "season" : "seasons"}: ${fastestYears.join(", ")}.`
      : best
        ? `${name}'s closest to the front: ${best.season}, ${best.gap.toFixed(2)}% off (P${best.rank}).`
        : "";
  const axis = {
    stroke: c.axis,
    fontSize: 12,
    fontFamily: "var(--font-mono)",
    tickLine: false,
    axisLine: false,
  } as const;
  return (
    <ChartCard
      title={`${name}: gap to the fastest car, every season`}
      insight={insight}
      sub="Season median; zero is the fastest car that year. Higher on the chart is faster."
      className={className}
      height="h-72"
      info="The development story across rule changes. A team climbing to zero built the best car; a sudden drop usually follows a regulation reset (2009, 2014, 2017, 2022, 2026) or a lost engine partner. Seasons the team did not race are gaps in the line."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={rows}
          margin={{ top: 10, right: 16, bottom: 0, left: -8 }}
        >
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="season" {...axis} minTickGap={24} />
          <YAxis
            {...axis}
            reversed
            domain={trendAxis.domain}
            ticks={trendAxis.ticks}
            interval={0}
            tickFormatter={trendAxis.fmt}
          />
          <Tooltip
            contentStyle={c.tooltip}
            labelFormatter={(l) => `Season ${l}`}
            formatter={(v, _n, item) => [
              `${gapFmt(Number(v))} (P${item.payload.rank} of the field)`,
              name,
            ]}
          />
          <Line
            type="linear"
            dataKey="gap"
            stroke={c.accent}
            strokeWidth={2.2}
            connectNulls={false}
            {...motion}
            dot={(p: {
              cx?: number;
              cy?: number;
              payload?: { season: number; rank: number | null };
            }) =>
              p.cy == null || p.payload?.rank == null ? (
                <g key={p.payload?.season} />
              ) : (
                <circle
                  key={p.payload?.season}
                  cx={p.cx}
                  cy={p.cy}
                  r={p.payload?.rank === 1 ? 5 : 2.5}
                  fill={p.payload?.rank === 1 ? c.accent : c.neutral}
                  stroke="none"
                />
              )
            }
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
