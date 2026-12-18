"use client";

import { useEffect, useMemo, useState } from "react";
import {
  applyFilters,
  comebacks,
  computeKpis,
  eraDominance,
  finishDistribution,
  gridToFinish,
  pointShare,
  seasonTrends,
  standings,
} from "@/lib/analytics";
import { Dataset, Filters, RACE } from "@/lib/types";
import { FilterBar } from "./FilterBar";
import { Kpi, KpiStrip, fmtNum, fmtPct } from "./KpiCard";
import {
  EraDominanceChart,
  FinishDistributionChart,
  GridToFinishChart,
  PitStopChart,
  PointShareChart,
  ReliabilityChart,
} from "./Charts";
import { StandingsTable } from "./StandingsTable";
import { ChampionshipBattle } from "./ChampionshipBattle";
import { ComebackTable } from "./ComebackTable";
import { ThemeToggle } from "./theme";
import { TeamPerformance } from "./TeamPerformance";

export function Dashboard() {
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    fetch("/data/f1.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: Dataset) => {
        setData(d);
        const years = d.races.map((r) => r[RACE.year]);
        setFilters({
          seasonFrom: Math.min(...years),
          seasonTo: Math.max(...years),
          session: "all",
          driver: null,
          team: null,
          circuit: null,
          circuitCountry: "",
          driverNationality: "",
          status: "all",
          gridBucket: "all",
        });
      })
      .catch((e) => setError(String(e)));
  }, [attempt]);

  const seasons = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.races.map((r) => r[RACE.year]))].sort((a, b) => a - b);
  }, [data]);

  const filtered = useMemo(() => (data && filters ? applyFilters(data, filters) : []), [data, filters]);
  const kpis = useMemo(() => {
    const k = computeKpis(filtered);
    if (data) k.seasons = new Set(filtered.map((r) => data.races[r[0]][RACE.year])).size;
    return k;
  }, [filtered, data]);
  const trends = useMemo(() => (data ? seasonTrends(filtered, data) : []), [filtered, data]);
  const gridStats = useMemo(() => gridToFinish(filtered), [filtered]);
  const distribution = useMemo(() => finishDistribution(filtered), [filtered]);
  const driverStandings = useMemo(() => (data ? standings(filtered, data, "driver") : []), [filtered, data]);
  const constructorStandings = useMemo(() => (data ? standings(filtered, data, "constructor") : []), [filtered, data]);
  const dominance = useMemo(() => (data ? eraDominance(filtered, data) : { seasons: [], names: [], leaders: [] }), [filtered, data]);
  const topComebacks = useMemo(() => (data ? comebacks(filtered, data) : []), [filtered, data]);
  const share = useMemo(() => (data && filters ? pointShare(filtered, data, filters.session) : []), [filtered, data, filters]);

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-ink-2">The race data didn&apos;t load ({error}).</p>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
          className="h-11 px-5 rounded-full bg-raised text-sm text-ink cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data || !filters) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-ink-muted" role="status">
        Loading every season since 1950…
      </div>
    );
  }

  const entityName =
    filters.driver !== null
      ? data.drivers[filters.driver].name
      : filters.team !== null
        ? data.constructors[filters.team].name
        : null;
  const entityMode = entityName !== null;
  const updated = new Date(`${data.last.date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace(/ /g, "\u00a0");

  const gap = kpis.avgTeammateGapMs;
  // From 2025 the source stops giving a cause, so name the split only where it is known.
  const known = (kpis.mechPct ?? 0) + (kpis.incidentPct ?? 0) > 0;
  const dnfSub = !known && (kpis.unknownPct ?? 0) > 0
    ? "Cause not published from 2025"
    : `Mechanical ${fmtPct(kpis.mechPct)}, incident ${fmtPct(kpis.incidentPct)}${(kpis.unknownPct ?? 0) > 0 ? `, unknown ${fmtPct(kpis.unknownPct)}` : ""}`;
  const kpiItems: Kpi[] = entityMode
    ? [
        { label: "Grand Prix wins", value: kpis.wins.toLocaleString(), sub: `${fmtPct(kpis.winPct)} of ${kpis.races.toLocaleString()} races entered`, accent: true },
        { label: "Podiums", value: kpis.podiums.toLocaleString(), sub: `${fmtPct(kpis.podiumPct)} of starts, ${kpis.poles} poles, ${kpis.lapsLed.toLocaleString()} laps led` },
        { label: "Points per race", value: fmtNum(kpis.pointsPerEntry, 2), sub: kpis.mechPct ? `${fmtNum(kpis.pointsPerEntryExclMech, 2)} without mechanical retirements` : "Sprint points included" },
        { label: "Qualifying gap to teammate", value: gap === null ? "—" : `${gap <= 0 ? "" : "+"}${(gap / 1000).toFixed(3)}s`, sub: "Average, 1994 onward; minus is faster" },
        { label: "Places gained per race", value: kpis.posGained === null ? "—" : (kpis.posGained > 0 ? "+" : "") + kpis.posGained.toFixed(2), sub: `Grid ${fmtNum(kpis.avgGrid)} to finish ${fmtNum(kpis.avgFinish)}` },
        { label: "Retirements", value: fmtPct(kpis.dnfPct), sub: dnfSub },
      ]
    : [
        { label: "Grands Prix", value: kpis.races.toLocaleString(), sub: `Across ${kpis.seasons} ${kpis.seasons === 1 ? "season" : "seasons"}` },
        { label: "Different winners", value: kpis.uniqueWinners.toLocaleString(), sub: "Grand Prix winners; fewer means one team ruled", accent: true },
        { label: "Retirements", value: fmtPct(kpis.dnfPct), sub: dnfSub },
        { label: "Wins from pole", value: fmtPct(kpis.poleWinConversion), sub: "Share of Grand Prix wins started from P1" },
        { label: "Drivers", value: kpis.drivers.toLocaleString(), sub: `For ${kpis.constructors.toLocaleString()}\u00a0constructors` },
        { label: "Finishers per race", value: fmtNum(kpis.avgFinishersPerRace), sub: "Cars classified" },
      ];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 xl:px-8 pt-6 sm:pt-10 pb-8 flex flex-col gap-4 sm:gap-6">
      <header className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <a href="https://gerymefernando.com/work" className="inline-flex items-center gap-2 min-h-11 text-sm text-ink-2 hover:text-ink">
            <svg viewBox="0 0 48 48" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M24 3.5 A20.5 20.5 0 1 1 8.6 10.4" />
              <path d="M24 11.5 A12.5 12.5 0 1 0 33.4 32.2" />
              <circle cx="24" cy="24" r="2.2" fill="var(--accent)" stroke="none" />
            </svg>
            Geryme Fernando
          </a>
          <ThemeToggle />
        </div>
        <h1 className="font-display font-normal [font-variation-settings:'opsz'_11] text-[2.75rem] sm:text-6xl leading-[1.02] tracking-[-0.02em] text-ink mt-4 hyphens-auto [overflow-wrap:anywhere]">
          <span className="font-mono text-[0.78em] tracking-[-0.04em] mr-[0.08em]">F1</span> Analytics
        </h1>
        <p className="text-lg leading-[1.4] text-ink-2 mt-3 max-w-[52ch] text-pretty">
          Every World Championship race from {seasons[0]} to {seasons[seasons.length - 1]}, updated after the {data.last.year}{" "}
          {data.last.name.replace(" Grand Prix", "\u00a0GP")} ({updated}).
        </p>
      </header>

      <div className="md:sticky md:top-3 md:z-30">
        <FilterBar
          filters={filters}
          setFilters={setFilters}
          data={data}
          seasons={seasons}
          entryCount={filtered.length}
          totalCount={data.results.length}
        />
      </div>

      {entityName && (
        <p className="text-sm text-ink-2 -mb-1">
          Showing <span className="text-accent">{entityName}</span>
          {filters.driver !== null && `, ${data.drivers[filters.driver].nationality}`}
          {filters.driver === null && filters.team !== null && `, ${data.constructors[filters.team].nationality}`}
        </p>
      )}

      {/* Bento: tile size follows the priority list. Headline numbers and the main chart lead;
          supporting charts sit in a row of three widths; the title fight and climbs pair below. */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <div className="lg:col-span-4">
          <KpiStrip items={kpiItems} />
        </div>
        {entityMode ? (
          <PointShareChart data={share} entityName={entityName} className="lg:col-span-8 lg:row-span-2" height="h-72 sm:h-80 lg:h-auto lg:flex-1 lg:min-h-80" />
        ) : (
          <EraDominanceChart data={dominance} className="lg:col-span-8 lg:row-span-2" height="h-80 sm:h-96 lg:h-auto lg:flex-1 lg:min-h-96" />
        )}
        <PitStopChart data={trends} className="lg:col-span-4" height="h-44 sm:h-48 lg:h-auto lg:flex-1 lg:min-h-44" />
        <ReliabilityChart data={trends} className="lg:col-span-5" />
        <GridToFinishChart data={gridStats} className="lg:col-span-4" />
        <FinishDistributionChart data={distribution} className="lg:col-span-3" />
        <div className="lg:col-span-7">
          <ChampionshipBattle data={data} />
        </div>
        <div className="lg:col-span-5">
          <ComebackTable rows={topComebacks} />
        </div>
      </div>

      <TeamPerformance data={data} preferredTeam={filters.team} />

      <StandingsTable drivers={driverStandings} constructors={constructorStandings} />

      <footer className="text-sm leading-relaxed text-ink-muted pt-4 max-w-[80ch] text-pretty [overflow-wrap:anywhere]">
        <p>
          Data: 1950–2024 from the{" "}
          <a href="https://www.kaggle.com/datasets/rohanrao/formula-1-world-championship-1950-2020" target="_blank" rel="noopener noreferrer" className="py-1 underline underline-offset-2 hover:text-ink">
            Formula 1 World Championship dataset
          </a>{" "}
          (Ergast); 2025 onward from the{" "}
          <a href="https://github.com/jolpica/jolpica-f1" target="_blank" rel="noopener noreferrer" className="py-1 underline underline-offset-2 hover:text-ink">
            Jolpica-F1 API
          </a>{" "}
          (CC BY-NC-SA 4.0), refreshed every Monday. Qualifying data starts in 1994 and pit stops in 2011; earlier poles use
          grid P1. From 2025 the source no longer says why a car retired. Not affiliated with Formula 1.
        </p>
        <p className="mt-3 flex flex-wrap gap-y-1">
          <a href="https://gerymefernando.com" className="inline-flex items-center min-h-11 pr-6 underline underline-offset-2 hover:text-ink">
            Built by Geryme Fernando
          </a>
          <a href="https://gerymefernando.com/work" className="inline-flex items-center min-h-11 underline underline-offset-2 hover:text-ink">
            How it was built
          </a>
        </p>
      </footer>
    </div>
  );
}
