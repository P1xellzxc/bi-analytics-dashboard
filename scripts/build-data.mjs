// Converts the raw F1 CSVs in /data (Ergast schema via Kaggle) into a compact
// JSON payload consumed by the dashboard at runtime (public/data/f1.json).
// Run with: node scripts/build-data.mjs  (wired into `npm run build` via prebuild)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Quote-aware CSV line splitter (fields may be quoted; \N means null).
function splitLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((v) => (v === "\\N" ? "" : v.trim()));
}

function parseCsv(file) {
  const lines = readFileSync(join(root, "data", file), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");
  const header = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = splitLine(line);
    const row = {};
    header.forEach((h, i) => (row[h] = cells[i] ?? ""));
    return row;
  });
}

const num = (s) => (s === "" || s === undefined ? null : Number(s));

// ---- Lookups -------------------------------------------------------------
const driversRaw = parseCsv("drivers.csv");
const constructorsRaw = parseCsv("constructors.csv");
const circuitsRaw = parseCsv("circuits.csv");
const racesRaw = parseCsv("races.csv").sort((a, b) => num(a.year) - num(b.year) || num(a.round) - num(b.round));
const statusRaw = parseCsv("status.csv");

const driverIdx = new Map(driversRaw.map((d, i) => [d.driverId, i]));
const constructorIdx = new Map(constructorsRaw.map((c, i) => [c.constructorId, i]));
const circuitIdx = new Map(circuitsRaw.map((c, i) => [c.circuitId, i]));
const raceIdx = new Map(racesRaw.map((r, i) => [r.raceId, i]));

const drivers = driversRaw.map((d) => ({
  name: `${d.forename} ${d.surname}`,
  code: d.code || d.surname.slice(0, 3).toUpperCase(),
  nationality: d.nationality,
}));
const constructors = constructorsRaw.map((c) => ({ name: c.name, nationality: c.nationality }));
const circuits = circuitsRaw.map((c) => ({ name: c.name, country: c.country, location: c.location }));
const races = racesRaw.map((r) => [num(r.year), num(r.round), circuitIdx.get(r.circuitId), r.name.replace(" Grand Prix", " GP")]);

// ---- Status classification ----------------------------------------------
// 0 finished/classified, 1 mechanical DNF, 2 incident (crash/collision/spin),
// 3 disqualified/not allowed to start, 4 other (withdrew, injury, ...),
// 5 retired with the cause not published (2025 onward: the Jolpica-F1 API
//   reports only "Retired", so these are kept out of the mechanical/incident split)
const INCIDENT = new Set(["Accident", "Collision", "Spun off", "Collision damage", "Fatal accident", "Damage", "Debris"]);
const ADMIN = new Set(["Disqualified", "Excluded", "Did not qualify", "Did not prequalify", "107% Rule", "Underweight", "Safety belt"]);
const OTHER = new Set([
  "Withdrew", "Injured", "Injury", "Driver unwell", "Illness", "Physical", "Eye injury",
  "Safety concerns", "Not restarted", "Safety", "Driver Seat", "Stalled", "Out of fuel", "Did not start",
]);
const statusClass = new Map(
  statusRaw.map((s) => {
    const t = s.status;
    let cls;
    if (t === "Finished" || t.startsWith("+") || t === "Not classified" || t === "Lapped") cls = 0;
    else if (t === "Retired (cause not published)") cls = 5;
    else if (INCIDENT.has(t)) cls = 2;
    else if (ADMIN.has(t)) cls = 3;
    else if (OTHER.has(t)) cls = 4;
    else cls = 1; // mechanical/technical retirement
    return [s.statusId, cls];
  }),
);

// ---- Aggregations folded into result rows --------------------------------
// Laps led per (raceId, driverId) from 589k lap_times rows.
const lapTimes = parseCsv("lap_times.csv");
const lapsLed = new Map();
for (const l of lapTimes) {
  if (l.position === "1") {
    const k = `${l.raceId}:${l.driverId}`;
    lapsLed.set(k, (lapsLed.get(k) ?? 0) + 1);
  }
}

// Laps on which a car entered the pits, per (raceId, driverId): the in-lap and the
// following out-lap are not representative race pace.
const pitLaps = new Map();
for (const p of parseCsv("pit_stops.csv")) {
  const k = `${p.raceId}:${p.driverId}`;
  const set = pitLaps.get(k) ?? new Set();
  set.add(num(p.lap));
  pitLaps.set(k, set);
}

// Pit stop count + total pit-lane time (entry to exit) per (raceId, driverId), 2011+.
// Stops longer than 60s are red-flag waits or repairs, not racing stops — excluded
// from the time average (still counted as stops).
const pits = new Map();
for (const p of parseCsv("pit_stops.csv")) {
  const k = `${p.raceId}:${p.driverId}`;
  const cur = pits.get(k) ?? { n: 0, ms: 0, msN: 0 };
  cur.n++;
  const ms = num(p.milliseconds) ?? 0;
  if (ms > 0 && ms <= 60000) {
    cur.ms += ms;
    cur.msN++;
  }
  pits.set(k, cur);
}

// Qualifying classification position per (raceId, driverId), and teammate
// qualifying delta: gap in ms to the best teammate's time in the deepest
// session both drivers set a time (Q3 > Q2 > Q1). Identical machinery makes
// this the purest raw-pace metric.
function lapMs(t) {
  if (!t) return null;
  const m = t.match(/^(\d+):(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  return Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000);
}

const quali = new Map();
const qualiByRaceTeam = new Map(); // `${raceId}:${constructorId}` -> [{driverId, q1, q2, q3}]
for (const q of parseCsv("qualifying.csv")) {
  quali.set(`${q.raceId}:${q.driverId}`, num(q.position));
  const k = `${q.raceId}:${q.constructorId}`;
  const arr = qualiByRaceTeam.get(k) ?? [];
  arr.push({ driverId: q.driverId, q1: lapMs(q.q1), q2: lapMs(q.q2), q3: lapMs(q.q3) });
  qualiByRaceTeam.set(k, arr);
}

const teammateGap = new Map(); // `${raceId}:${driverId}` -> ms (+ slower than best teammate)
for (const [key, entries] of qualiByRaceTeam) {
  if (entries.length < 2) continue;
  const raceId = key.split(":")[0];
  for (const me of entries) {
    let best = null;
    for (const session of ["q3", "q2", "q1"]) {
      const mine = me[session];
      if (mine === null) continue;
      const rivals = entries.filter((e) => e !== me && e[session] !== null).map((e) => e[session]);
      if (rivals.length === 0) continue;
      best = mine - Math.min(...rivals);
      break; // deepest common session wins
    }
    if (best !== null) teammateGap.set(`${raceId}:${me.driverId}`, best);
  }
}

// ---- Result rows ----------------------------------------------------------
// [raceIdx, driverIdx, constructorIdx, grid, posOrder, classifiedPos|null, points,
//  statusClass, qualiPos|null, lapsLed, pitCount|null, pitAvgMs|null, fastestLap01, sprint01,
//  teammateQualiGapMs|null]
const rows = [];
function addResults(file, isSprint) {
  for (const r of parseCsv(file)) {
    const ri = raceIdx.get(r.raceId);
    const di = driverIdx.get(r.driverId);
    const ci = constructorIdx.get(r.constructorId);
    if (ri === undefined || di === undefined || ci === undefined) continue;
    const k = `${r.raceId}:${r.driverId}`;
    const pit = !isSprint ? pits.get(k) : undefined;
    rows.push([
      ri,
      di,
      ci,
      num(r.grid) ?? 0,
      num(r.positionOrder),
      num(r.position),
      num(r.points) ?? 0,
      statusClass.get(r.statusId) ?? 4,
      !isSprint ? (quali.get(k) ?? null) : null,
      !isSprint ? (lapsLed.get(k) ?? 0) : 0,
      pit ? pit.n : null,
      pit && pit.msN > 0 ? Math.round(pit.ms / pit.msN) : null,
      !isSprint && r.rank === "1" ? 1 : 0,
      isSprint ? 1 : 0,
      !isSprint ? (teammateGap.get(k) ?? null) : null,
    ]);
  }
}
addResults("results.csv", false);
addResults("sprint_results.csv", true);

// ---- Team pace (how a team's performance group compares cars) -----------
// For every Grand Prix from 2003 (the first season with complete qualifying
// times; lap times start in 1996) and every constructor:
//  q: "supertime", the team's best qualifying lap of the weekend as a % gap to
//     the fastest lap set by anyone (0 = fastest car over one lap);
//  r: race pace, the team's best driver's median clean lap as a % gap to the
//     best team's. Clean laps leave out lap 1, in- and out-laps, and anything
//     more than 5% slower than that driver's own median (safety car, damage,
//     pre-2011 pit laps). A driver needs 10 clean laps to count.
const PACE_FROM = 2003;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const resultCon = new Map(); // `${raceId}:${driverId}` -> constructorId (Grand Prix)
for (const r of parseCsv("results.csv")) resultCon.set(`${r.raceId}:${r.driverId}`, r.constructorId);
const raceYear = new Map(racesRaw.map((r) => [r.raceId, num(r.year)]));

const qBest = new Map(); // raceId -> Map(constructorId -> best ms)
for (const q of parseCsv("qualifying.csv")) {
  if ((raceYear.get(q.raceId) ?? 0) < PACE_FROM) continue;
  const best = [lapMs(q.q1), lapMs(q.q2), lapMs(q.q3)].filter((v) => v !== null);
  if (!best.length) continue;
  const m = qBest.get(q.raceId) ?? new Map();
  m.set(q.constructorId, Math.min(m.get(q.constructorId) ?? Infinity, ...best));
  qBest.set(q.raceId, m);
}

const lapsBy = new Map(); // `${raceId}:${driverId}` -> [ms]
for (const l of lapTimes) {
  if ((raceYear.get(l.raceId) ?? 0) < PACE_FROM || l.lap === "1") continue;
  const k = `${l.raceId}:${l.driverId}`;
  const pl = pitLaps.get(k);
  const lap = num(l.lap);
  if (pl && (pl.has(lap) || pl.has(lap - 1))) continue;
  const ms = num(l.milliseconds);
  if (!ms) continue;
  const arr = lapsBy.get(k) ?? [];
  arr.push(ms);
  lapsBy.set(k, arr);
}
const rPace = new Map(); // raceId -> Map(constructorId -> best driver median ms)
for (const [k, laps] of lapsBy) {
  const own = median(laps);
  const clean = laps.filter((v) => v <= own * 1.05);
  if (clean.length < 10) continue;
  const [raceId] = k.split(":");
  const con = resultCon.get(k);
  if (!con) continue;
  const med = median(clean);
  const m = rPace.get(raceId) ?? new Map();
  m.set(con, Math.min(m.get(con) ?? Infinity, med));
  rPace.set(raceId, m);
}

// [raceIdx, constructorIdx, qualiGapPct|null, raceGapPct|null], gaps to 3 decimals
const pace = [];
for (const r of racesRaw) {
  if (num(r.year) < PACE_FROM) continue;
  const qm = qBest.get(r.raceId);
  const rm = rPace.get(r.raceId);
  if (!qm && !rm) continue;
  const qMin = qm ? Math.min(...qm.values()) : null;
  const rMin = rm ? Math.min(...rm.values()) : null;
  const cons = new Set([...(qm?.keys() ?? []), ...(rm?.keys() ?? [])]);
  for (const c of cons) {
    const ci = constructorIdx.get(c);
    if (ci === undefined) continue;
    const q = qm?.get(c);
    const rr = rm?.get(c);
    pace.push([
      raceIdx.get(r.raceId),
      ci,
      q !== undefined && qMin ? Math.round((q / qMin - 1) * 1e5) / 1e3 : null,
      rr !== undefined && rMin ? Math.round((rr / rMin - 1) * 1e5) / 1e3 : null,
    ]);
  }
}

// ---- Championship battle series ------------------------------------------
// Cumulative points after each round for the season's top contenders, from
// the standings files. Compact: top 6 drivers / top 5 constructors per year.
function battleSeries(file, idCol, idxMap, topN) {
  const standings = new Map(); // raceId -> Map(entityIdx -> cumulative points)
  for (const s of parseCsv(file)) {
    const idx = idxMap.get(s[idCol]);
    if (idx === undefined) continue;
    let m = standings.get(s.raceId);
    if (!m) {
      m = new Map();
      standings.set(s.raceId, m);
    }
    m.set(idx, num(s.points) ?? 0);
  }
  const byYear = new Map();
  for (const r of racesRaw) {
    const arr = byYear.get(r.year) ?? [];
    arr.push(r);
    byYear.set(r.year, arr);
  }
  const out = new Map(); // year -> { races: [...names], series: [{i, p: [...]}] }
  for (const [year, yearRaces] of byYear) {
    yearRaces.sort((a, b) => num(a.round) - num(b.round));
    const rounds = yearRaces.filter((r) => standings.has(r.raceId));
    if (rounds.length === 0) continue;
    const final = standings.get(rounds[rounds.length - 1].raceId);
    const top = [...final.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN).map(([i]) => i);
    const series = top.map((i) => {
      let last = 0;
      const p = rounds.map((r) => {
        const v = standings.get(r.raceId).get(i);
        if (v !== undefined) last = v;
        return last;
      });
      return { i, p };
    });
    out.set(Number(year), { races: rounds.map((r) => r.name.replace(" Grand Prix", "")), series });
  }
  return out;
}

const dBattles = battleSeries("driver_standings.csv", "driverId", driverIdx, 6);
const cBattles = battleSeries("constructor_standings.csv", "constructorId", constructorIdx, 5);
const battles = [...dBattles.keys()]
  .sort((a, b) => a - b)
  .map((y) => ({
    y,
    races: dBattles.get(y).races,
    d: dBattles.get(y).series,
    c: cBattles.get(y)?.series ?? [],
  }));

// The newest race in the data, shown as "updated after …" in the header.
const lastRace = racesRaw[racesRaw.length - 1];
const last = { name: lastRace.name, date: lastRace.date, year: num(lastRace.year) };
const out = { drivers, constructors, circuits, races, results: rows, battles, last, pace };
mkdirSync(join(root, "public/data"), { recursive: true });
writeFileSync(join(root, "public/data/f1.json"), JSON.stringify(out));
const mb = (JSON.stringify(out).length / 1e6).toFixed(2);
console.log(`Wrote ${rows.length} results, ${races.length} races, ${drivers.length} drivers -> public/data/f1.json (${mb} MB)`);
