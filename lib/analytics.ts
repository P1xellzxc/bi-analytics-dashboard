import { Dataset, Filters, R, RACE, ResultRow } from "./types";

const pct = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);
const avg = (sum: number, d: number) => (d > 0 ? sum / d : null);

/**
 * Rows that count as races. Sprints add championship points but are not
 * Grands Prix: counting a sprint win as a win (or a sprint-grid P1 as a pole)
 * inflates every modern driver's record and divides points by too many
 * "races". So wins, podiums, poles, finishes and retirements come from Grand
 * Prix rows; points come from every row. If the filter leaves only sprints,
 * the sprints are the races.
 */
export function raceRows(rows: ResultRow[]): ResultRow[] {
  const gp = rows.filter((r) => r[R.sprint] === 0);
  return gp.length > 0 ? gp : rows;
}

export function applyFilters(data: Dataset, f: Filters): ResultRow[] {
  return data.results.filter((r) => {
    const race = data.races[r[R.race]];
    const year = race[RACE.year];
    if (year < f.seasonFrom || year > f.seasonTo) return false;
    if (f.session === "race" && r[R.sprint] === 1) return false;
    if (f.session === "sprint" && r[R.sprint] === 0) return false;
    if (f.driver !== null && r[R.driver] !== f.driver) return false;
    if (f.team !== null && r[R.constructor] !== f.team) return false;
    if (f.circuit !== null && race[RACE.circuit] !== f.circuit) return false;
    if (f.circuitCountry && data.circuits[race[RACE.circuit]].country !== f.circuitCountry) return false;
    if (f.driverNationality && data.drivers[r[R.driver]].nationality !== f.driverNationality) return false;
    if (f.status !== "all") {
      const s = r[R.status];
      if (f.status === "finished" && s !== 0) return false;
      if (f.status === "mechanical" && s !== 1) return false;
      if (f.status === "incident" && s !== 2) return false;
      if (f.status === "unknown" && s !== 5) return false;
      if (f.status === "dsq" && s !== 3) return false;
    }
    if (f.gridBucket !== "all") {
      const g = r[R.grid];
      if (f.gridBucket === "pole" && g !== 1) return false;
      if (f.gridBucket === "front" && (g < 1 || g > 2)) return false;
      if (f.gridBucket === "top10" && (g < 1 || g > 10)) return false;
      if (f.gridBucket === "back" && g <= 10) return false;
      if (f.gridBucket === "pit" && g !== 0) return false;
    }
    return true;
  });
}

export interface Kpis {
  entries: number;
  races: number;
  wins: number;
  winPct: number | null;
  podiums: number;
  podiumPct: number | null;
  poles: number;
  points: number;
  pointsPerEntry: number | null;
  avgFinish: number | null; // classified results only
  avgGrid: number | null; // grid > 0 only
  posGained: number | null; // grid - finish, classified with grid > 0
  dnfPct: number | null; // mechanical + incident + cause not published
  mechPct: number | null;
  incidentPct: number | null;
  unknownPct: number | null; // retired, cause not published (2025+)
  avgPitMs: number | null;
  lapsLed: number;
  fastestLaps: number;
  pointsPerEntryExclMech: number | null; // PPR excluding mechanical-DNF entries
  avgTeammateGapMs: number | null; // mean quali gap to best teammate (capped at 3s outliers)
  poleWinConversion: number | null; // % of races won from pole (league view)
  avgFinishersPerRace: number | null;
  uniqueWinners: number;
  drivers: number; // different drivers who started
  constructors: number;
  seasons: number;
}

export function computeKpis(rows: ResultRow[]): Kpis {
  let wins = 0;
  let podiums = 0;
  let poles = 0;
  let points = 0;
  let finSum = 0;
  let finN = 0;
  let gridSum = 0;
  let gridN = 0;
  let gainSum = 0;
  let gainN = 0;
  let mech = 0;
  let incident = 0;
  let unknown = 0;
  let pitMsSum = 0;
  let pitN = 0;
  let lapsLed = 0;
  let fastestLaps = 0;
  let poleWins = 0;
  let finished = 0;
  let tmGapSum = 0;
  let tmGapN = 0;
  const raceIds = new Set<number>();
  const winners = new Set<number>();
  const driverSet = new Set<number>();
  const conSet = new Set<number>();

  for (const r of rows) points += r[R.points]; // sprint points count toward the championship
  const main = raceRows(rows);
  for (const r of main) {
    raceIds.add(r[R.race]);
    driverSet.add(r[R.driver]);
    conSet.add(r[R.constructor]);
    const pos = r[R.pos];
    if (pos === 1) {
      wins++;
      winners.add(r[R.driver]);
      if (r[R.grid] === 1) poleWins++;
    }
    if (pos !== null && pos <= 3) podiums++;
    const q = r[R.quali];
    if (q === 1 || (q === null && r[R.grid] === 1)) poles++;
    if (pos !== null) {
      finSum += pos;
      finN++;
    }
    if (r[R.grid] > 0) {
      gridSum += r[R.grid];
      gridN++;
      if (pos !== null) {
        gainSum += r[R.grid] - pos;
        gainN++;
      }
    }
    if (r[R.status] === 0) finished++;
    if (r[R.status] === 1) mech++;
    if (r[R.status] === 2) incident++;
    if (r[R.status] === 5) unknown++;
    const pitAvg = r[R.pitAvgMs];
    const pitCount = r[R.pitCount];
    if (pitAvg !== null && pitCount !== null) {
      pitMsSum += pitAvg * pitCount;
      pitN += pitCount;
    }
    lapsLed += r[R.lapsLed];
    fastestLaps += r[R.fastestLap];
    const gap = r[R.tmGap];
    // Gaps beyond ±3s are wet sessions, damage or out-laps, not pace.
    if (gap !== null && Math.abs(gap) <= 3000) {
      tmGapSum += gap;
      tmGapN++;
    }
  }

  const n = main.length;
  return {
    entries: n,
    races: raceIds.size,
    wins,
    winPct: pct(wins, raceIds.size),
    podiums,
    podiumPct: pct(podiums, n),
    poles,
    points,
    pointsPerEntry: avg(points, n),
    avgFinish: avg(finSum, finN),
    avgGrid: avg(gridSum, gridN),
    posGained: avg(gainSum, gainN),
    dnfPct: pct(mech + incident + unknown, n),
    mechPct: pct(mech, n),
    incidentPct: pct(incident, n),
    unknownPct: pct(unknown, n),
    avgPitMs: avg(pitMsSum, pitN),
    lapsLed,
    fastestLaps,
    pointsPerEntryExclMech: avg(points, n - mech),
    avgTeammateGapMs: avg(tmGapSum, tmGapN),
    poleWinConversion: pct(poleWins, wins),
    avgFinishersPerRace: avg(finished, raceIds.size),
    uniqueWinners: winners.size,
    drivers: driverSet.size,
    constructors: conSet.size,
    seasons: 0, // set by the caller, which has the race table
  };
}

export interface SeasonPoint {
  season: number;
  points: number;
  wins: number;
  mechPct: number | null;
  incidentPct: number | null;
  unknownPct: number | null;
  avgPitS: number | null;
  entries: number;
}

export function seasonTrends(rows: ResultRow[], data: Dataset): SeasonPoint[] {
  const by = new Map<number, ResultRow[]>();
  for (const r of rows) {
    const y = data.races[r[R.race]][RACE.year];
    const arr = by.get(y);
    if (arr) arr.push(r);
    else by.set(y, [r]);
  }
  return [...by.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([season, rs]) => {
      const k = computeKpis(rs);
      return {
        season,
        points: k.points,
        wins: k.wins,
        // From 2025 the source gives no cause, so the split is unknown, not zero.
        mechPct: k.unknownPct ? null : k.mechPct,
        incidentPct: k.unknownPct ? null : k.incidentPct,
        unknownPct: k.unknownPct || null,
        avgPitS: k.avgPitMs !== null ? k.avgPitMs / 1000 : null,
        entries: k.entries,
      };
    });
}

/** Average classified finish position and win rate by starting grid slot (1..20). */
export function gridToFinish(rows: ResultRow[]): { grid: number; avgFinish: number | null; winPct: number | null; entries: number }[] {
  const buckets = Array.from({ length: 20 }, () => ({ finSum: 0, finN: 0, wins: 0, n: 0 }));
  for (const r of raceRows(rows)) {
    const g = r[R.grid];
    if (g < 1 || g > 20) continue;
    const b = buckets[g - 1];
    b.n++;
    const pos = r[R.pos];
    if (pos !== null) {
      b.finSum += pos;
      b.finN++;
      if (pos === 1) b.wins++;
    }
  }
  return buckets.map((b, i) => ({
    grid: i + 1,
    avgFinish: avg(b.finSum, b.finN),
    winPct: pct(b.wins, b.n),
    entries: b.n,
  }));
}

export interface StandingRow {
  idx: number;
  name: string;
  sub: string; // nationality (drivers) / nationality (constructors)
  entries: number;
  wins: number;
  podiums: number;
  poles: number;
  points: number;
  pointsPerEntry: number;
  avgFinish: number | null;
  dnfPct: number | null;
  lapsLed: number; // from 1996 (lap-by-lap data)
  fastestLaps: number; // from 2004 (fastest-lap rank)
}

export function standings(rows: ResultRow[], data: Dataset, by: "driver" | "constructor"): StandingRow[] {
  const key = by === "driver" ? R.driver : R.constructor;
  const sprintOnly = rows.every((r) => r[R.sprint] === 1);
  const acc = new Map<number, { n: number; wins: number; pod: number; poles: number; pts: number; finSum: number; finN: number; dnf: number; led: number; fl: number }>();
  for (const r of rows) {
    const id = r[key];
    let a = acc.get(id);
    if (!a) {
      a = { n: 0, wins: 0, pod: 0, poles: 0, pts: 0, finSum: 0, finN: 0, dnf: 0, led: 0, fl: 0 };
      acc.set(id, a);
    }
    a.pts += r[R.points];
    // Sprints add points only; everything else counts Grands Prix.
    if (r[R.sprint] === 1 && !sprintOnly) continue;
    a.n++;
    const pos = r[R.pos];
    if (pos === 1) a.wins++;
    if (pos !== null && pos <= 3) a.pod++;
    const q = r[R.quali];
    if (q === 1 || (q === null && r[R.grid] === 1)) a.poles++;
    if (pos !== null) {
      a.finSum += pos;
      a.finN++;
    }
    if (r[R.status] === 1 || r[R.status] === 2 || r[R.status] === 5) a.dnf++;
    a.led += r[R.lapsLed];
    a.fl += r[R.fastestLap];
  }
  return [...acc.entries()].filter(([, a]) => a.n > 0).map(([idx, a]) => ({
    idx,
    name: by === "driver" ? data.drivers[idx].name : data.constructors[idx].name,
    sub: by === "driver" ? data.drivers[idx].nationality : data.constructors[idx].nationality,
    entries: a.n,
    wins: a.wins,
    podiums: a.pod,
    poles: a.poles,
    points: Math.round(a.pts * 100) / 100,
    pointsPerEntry: a.n ? a.pts / a.n : 0,
    avgFinish: avg(a.finSum, a.finN),
    dnfPct: pct(a.dnf, a.n),
    lapsLed: a.led,
    fastestLaps: a.fl,
  }));
}

export interface SeasonLeader {
  season: number;
  name: string;
  wins: number;
  races: number; // Grands Prix won by anyone in the filtered set
}

/** Win share by constructor by season (top N + Other), for a 100% stacked area. */
export function eraDominance(
  rows: ResultRow[],
  data: Dataset,
  topN = 6,
): { seasons: Record<string, number | string>[]; names: string[]; leaders: SeasonLeader[] } {
  const winsByCon = new Map<number, number>();
  const bySeason = new Map<number, Map<number, number>>(); // year -> conIdx -> wins
  for (const r of rows) {
    if (r[R.pos] !== 1 || r[R.sprint] === 1) continue;
    const y = data.races[r[R.race]][RACE.year];
    const c = r[R.constructor];
    winsByCon.set(c, (winsByCon.get(c) ?? 0) + 1);
    let m = bySeason.get(y);
    if (!m) {
      m = new Map();
      bySeason.set(y, m);
    }
    m.set(c, (m.get(c) ?? 0) + 1);
  }
  const top = [...winsByCon.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN).map(([i]) => i);
  const names = top.map((i) => data.constructors[i].name);
  const seasons = [...bySeason.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, m]) => {
      const total = [...m.values()].reduce((s, v) => s + v, 0);
      const row: Record<string, number | string> = { season: year };
      let covered = 0;
      top.forEach((i, k) => {
        const share = ((m.get(i) ?? 0) / total) * 100;
        row[names[k]] = share;
        covered += share;
      });
      row["Other"] = Math.max(0, 100 - covered);
      return row;
    });
  // Each season's top constructor, for the chart's one-line answer.
  const leaders: SeasonLeader[] = [...bySeason.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([season, m]) => {
      const total = [...m.values()].reduce((s, v) => s + v, 0);
      const [ci, wins] = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
      return { season, name: data.constructors[ci].name, wins, races: total };
    });
  return { seasons, names: [...names, "Other"], leaders };
}

export interface Comeback {
  driver: string;
  constructor: string;
  race: string;
  year: number;
  grid: number;
  finish: number;
  gained: number;
}

/**
 * Biggest single-race climbs from grid to classified finish. The 1950–1960
 * Indianapolis 500s are left out: 33-car oval fields run by USAC teams that
 * never raced the rest of the calendar, so their climbs would fill the table.
 */
export function comebacks(rows: ResultRow[], data: Dataset, limit = 15): Comeback[] {
  const out: Comeback[] = [];
  for (const r of rows) {
    const pos = r[R.pos];
    const grid = r[R.grid];
    if (pos === null || grid < 1 || r[R.sprint] === 1) continue;
    const gained = grid - pos;
    if (gained < 5) continue;
    const race = data.races[r[R.race]];
    if (race[RACE.name].startsWith("Indianapolis")) continue;
    out.push({
      driver: data.drivers[r[R.driver]].name,
      constructor: data.constructors[r[R.constructor]].name,
      race: race[RACE.name],
      year: race[RACE.year],
      grid,
      finish: pos,
      gained,
    });
  }
  return out.sort((a, b) => b.gained - a.gained || a.finish - b.finish || b.year - a.year).slice(0, limit);
}

/** Grand Prix results bucketed by finishing position, with non-classified as DNF/NC. */
export function finishDistribution(rows: ResultRow[]): { label: string; entries: number }[] {
  const edges = [
    { label: "P1", test: (p: number) => p === 1 },
    { label: "P2–P3", test: (p: number) => p >= 2 && p <= 3 },
    { label: "P4–P6", test: (p: number) => p >= 4 && p <= 6 },
    { label: "P7–P10", test: (p: number) => p >= 7 && p <= 10 },
    { label: "P11+", test: (p: number) => p >= 11 },
  ];
  const out = edges.map((e) => ({ label: e.label, entries: 0 }));
  let dnf = 0;
  for (const r of raceRows(rows)) {
    const p = r[R.pos];
    if (p === null) {
      dnf++;
      continue;
    }
    const i = edges.findIndex((e) => e.test(p));
    if (i >= 0) out[i].entries++;
  }
  out.push({ label: "DNF/NC", entries: dnf });
  return out;
}

/**
 * Season-by-season share of all championship points that the selected entries
 * scored. Scoring systems changed (10-6-4… became 25-18-15… in 2010), so a
 * share compares eras fairly where raw points cannot.
 */
export function pointShare(rows: ResultRow[], data: Dataset, session: Filters["session"]): { season: number; share: number | null; points: number }[] {
  const totals = new Map<number, number>();
  for (const r of data.results) {
    if (session === "race" && r[R.sprint] === 1) continue;
    if (session === "sprint" && r[R.sprint] === 0) continue;
    const y = data.races[r[R.race]][RACE.year];
    totals.set(y, (totals.get(y) ?? 0) + r[R.points]);
  }
  const mine = new Map<number, number>();
  for (const r of rows) {
    const y = data.races[r[R.race]][RACE.year];
    mine.set(y, (mine.get(y) ?? 0) + r[R.points]);
  }
  return [...mine.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([season, points]) => {
      const t = totals.get(season) ?? 0;
      return { season, points, share: t > 0 ? (points / t) * 100 : null };
    });
}

// ---- Team performance (how a team's performance group compares cars) ------

export type PaceMetric = "quali" | "race";

export interface TeamPace {
  con: number;
  name: string;
  gap: number; // median % gap to the fastest car over the season's rounds
  fastest: number; // rounds this team was the fastest car
  rounds: number;
}

const medianOf = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Seasons that have pace data (2003 onward). */
export function paceSeasons(data: Dataset): number[] {
  return [...new Set(data.pace.map((p) => data.races[p[0]][RACE.year]))].sort((a, b) => a - b);
}

/** Season ranking: each team's median gap to the fastest car, one lap or race pace. */
export function paceRanking(data: Dataset, season: number, metric: PaceMetric): TeamPace[] {
  const col = metric === "quali" ? 2 : 3;
  const by = new Map<number, number[]>();
  for (const p of data.pace) {
    if (data.races[p[0]][RACE.year] !== season) continue;
    const v = p[col];
    if (v === null) continue;
    const arr = by.get(p[1]) ?? [];
    arr.push(v);
    by.set(p[1], arr);
  }
  return [...by.entries()]
    .map(([con, gaps]) => ({
      con,
      name: data.constructors[con].name,
      gap: medianOf(gaps) ?? 0,
      fastest: gaps.filter((g) => g === 0).length,
      rounds: gaps.length,
    }))
    .sort((a, b) => a.gap - b.gap);
}

/** Round-by-round gap to the fastest car for a set of teams. */
export function paceByRound(data: Dataset, season: number, metric: PaceMetric, teams: number[]): Record<string, number | string | null>[] {
  const col = metric === "quali" ? 2 : 3;
  const rows = new Map<number, Record<string, number | string | null>>();
  for (const p of data.pace) {
    const race = data.races[p[0]];
    if (race[RACE.year] !== season || !teams.includes(p[1])) continue;
    const row = rows.get(p[0]) ?? { round: race[RACE.round], race: race[RACE.name] };
    row[data.constructors[p[1]].name] = p[col];
    rows.set(p[0], row);
  }
  return [...rows.values()].sort((a, b) => Number(a.round) - Number(b.round));
}

export interface HeadToHead {
  a: string;
  b: string;
  quali: [number, number];
  race: [number, number]; // both classified
  points: [number, number];
  qualiGapMs: number | null; // median gap of a to b over shared qualifyings (+ = a slower)
  races: number;
}

/** The team's two most-raced drivers in a season, head to head. */
export function teammateHeadToHead(data: Dataset, season: number, con: number): HeadToHead | null {
  const rows = data.results.filter((r) => r[R.constructor] === con && data.races[r[R.race]][RACE.year] === season);
  const starts = new Map<number, number>();
  for (const r of rows) if (r[R.sprint] === 0) starts.set(r[R.driver], (starts.get(r[R.driver]) ?? 0) + 1);
  const pair = [...starts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([d]) => d);
  if (pair.length < 2) return null;
  const [da, db] = pair;
  const out: HeadToHead = {
    a: data.drivers[da].name,
    b: data.drivers[db].name,
    quali: [0, 0],
    race: [0, 0],
    points: [0, 0],
    qualiGapMs: null,
    races: 0,
  };
  const byRace = new Map<number, { a?: ResultRow; b?: ResultRow }>();
  for (const r of rows) {
    if (r[R.driver] === da) out.points[0] += r[R.points];
    if (r[R.driver] === db) out.points[1] += r[R.points];
    if (r[R.sprint] === 1) continue;
    const e = byRace.get(r[R.race]) ?? {};
    if (r[R.driver] === da) e.a = r;
    if (r[R.driver] === db) e.b = r;
    byRace.set(r[R.race], e);
  }
  const gaps: number[] = [];
  for (const { a, b } of byRace.values()) {
    if (!a || !b) continue;
    out.races++;
    const qa = a[R.quali];
    const qb = b[R.quali];
    if (qa !== null && qb !== null) out.quali[qa < qb ? 0 : 1]++;
    const pa = a[R.pos];
    const pb = b[R.pos];
    if (pa !== null && pb !== null) out.race[pa < pb ? 0 : 1]++;
    // tmGap is a driver's gap to the teammate in their deepest common session.
    const ga = a[R.tmGap];
    if (ga !== null && Math.abs(ga) <= 3000) gaps.push(ga);
  }
  out.qualiGapMs = medianOf(gaps);
  out.points = [Math.round(out.points[0] * 10) / 10, Math.round(out.points[1] * 10) / 10];
  return out;
}
