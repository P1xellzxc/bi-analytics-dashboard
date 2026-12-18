// Appends race weekends that are missing from /data (2025 onward) using the
// free Jolpica-F1 API, the Ergast-compatible successor whose schema the Kaggle
// CSVs already follow. History up to 2024 stays as published on Kaggle.
//
// Run with: node scripts/fetch-jolpica.mjs   (also run weekly by GitHub Actions)
// Env: JOLPICA_DELAY_MS — pause between requests (default 1500). Unauthenticated
//      limits are 4 req/s and 500 req/hour; a 429 waits for Retry-After.
//
// Data: Jolpica-F1, CC BY-NC-SA 4.0 (non-commercial use, attribution required).
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "data");
const cacheDir = join(root, ".cache/jolpica");
const API = "https://api.jolpi.ca/ergast/f1";
const DELAY = Number(process.env.JOLPICA_DELAY_MS ?? 1500);
const FIRST_SEASON = 2025;
// Stop starting new rounds after this many minutes, so a CI job can commit what it has
// before its timeout. Remaining rounds are picked up on the next run.
const BUDGET_MS = Number(process.env.JOLPICA_MAX_MINUTES ?? 0) * 60_000;
const started = Date.now();

/** Status text used for retirements the API no longer explains. */
export const UNPUBLISHED_RETIREMENT = "Retired (cause not published)";

// ---- CSV ------------------------------------------------------------------
function splitLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (const ch of line) {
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
  return out;
}

function readCsv(file) {
  const lines = readFileSync(join(dataDir, file), "utf8").split(/\r?\n/).filter((l) => l.trim() !== "");
  const header = splitLine(lines[0]);
  return {
    header,
    rows: lines.slice(1).map((l) => {
      const c = splitLine(l);
      return Object.fromEntries(header.map((h, i) => [h, c[i] ?? ""]));
    }),
  };
}

/** Numbers raw, text quoted, missing as \N — the Kaggle files' own style. */
function cell(v) {
  if (v === null || v === undefined || v === "") return "\\N";
  if (typeof v === "number") return String(v);
  return `"${String(v).replace(/"/g, "")}"`;
}

const pending = new Map(); // file -> lines to append
function add(file, header, row) {
  const line = header.map((h) => cell(row[h])).join(",");
  if (!pending.has(file)) pending.set(file, []);
  pending.get(file).push(line);
}
function flush() {
  for (const [file, lines] of pending) {
    const path = join(dataDir, file);
    const text = readFileSync(path, "utf8");
    appendFileSync(path, (text.endsWith("\n") ? "" : "\n") + lines.join("\n") + "\n");
  }
  pending.clear();
}

// ---- HTTP -----------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;

async function get(path) {
  const key = path.replace(/[^a-z0-9]+/gi, "_");
  const cached = join(cacheDir, `${key}.json`);
  if (existsSync(cached)) return JSON.parse(readFileSync(cached, "utf8"));
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(DELAY);
    calls++;
    const res = await fetch(`${API}/${path}`, { headers: { "User-Agent": "f1-analytics-dashboard data refresh" } });
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get("retry-after") ?? 30) * 1000;
      console.warn(`  ${res.status} on ${path}, waiting ${Math.round(wait / 1000)} s`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${path}`);
    const json = (await res.json()).MRData;
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cached, JSON.stringify(json));
    return json;
  }
  throw new Error(`gave up on ${path}`);
}

/** Every Race object of a paged endpoint, merged (laps/pitstops split one race across pages). */
async function getAll(path, table = "RaceTable") {
  const races = [];
  let offset = 0;
  for (;;) {
    const page = await get(`${path}.json?limit=100&offset=${offset}`);
    const got = page[table];
    for (const r of got.Races ?? []) races.push(r);
    offset += 100;
    if (offset >= Number(page.total)) return { page, races };
  }
}

// ---- Helpers --------------------------------------------------------------
const lapMs = (t) => {
  if (!t) return null;
  const m = String(t).match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  return m ? Math.round((Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000) : null;
};
const maxId = (rows, col) => rows.reduce((a, r) => Math.max(a, Number(r[col]) || 0), 0);

/** Session dates and times (UTC) in the Kaggle columns. Like the Kaggle files, a sprint
 *  weekend's sprint qualifying sits in the fp2 slot. */
const sessionCells = (race) => {
  const s = (o) => [o?.date, o?.time?.replace("Z", "")];
  const [fp1_date, fp1_time] = s(race.FirstPractice);
  const [fp2_date, fp2_time] = s(race.SecondPractice ?? race.SprintQualifying ?? race.SprintShootout);
  const [fp3_date, fp3_time] = s(race.ThirdPractice);
  const [quali_date, quali_time] = s(race.Qualifying);
  const [sprint_date, sprint_time] = s(race.Sprint);
  return { fp1_date, fp1_time, fp2_date, fp2_time, fp3_date, fp3_time, quali_date, quali_time, sprint_date, sprint_time };
};

/** constructor_results.csv: one row per team per round, Grand Prix plus sprint points
 *  (how the Kaggle files count them), status "D" when the whole team was disqualified. */
function constructorResultRows(raceId, gp, sprint) {
  const by = new Map();
  for (const r of [...gp, ...sprint]) {
    const cur = by.get(r.constructorId) ?? { points: 0, gp: 0, dsq: 0 };
    cur.points += Number(r.points) || 0;
    if (gp.includes(r)) {
      cur.gp++;
      if (r.positionText === "D") cur.dsq++;
    }
    by.set(r.constructorId, cur);
  }
  return [...by.entries()]
    .filter(([, v]) => v.gp > 0)
    .map(([constructorId, v]) => ({
      raceId: Number(raceId), constructorId: Number(constructorId),
      points: Math.round(v.points * 100) / 100, status: v.dsq === v.gp ? "D" : null,
    }));
}

function idMaker(file, idCol, refCol) {
  const csv = readCsv(file);
  const byRef = new Map(csv.rows.map((r) => [r[refCol], Number(r[idCol])]));
  let next = maxId(csv.rows, idCol) + 1;
  return { csv, byRef, take: () => next++ };
}

// ---- Repairs ----------------------------------------------------------------
// Rounds fetched by earlier versions of this script lack the practice dates and the
// constructor_results rows. Both are rebuilt from data already on disk or in the
// season schedule, so every run leaves 2025 onward in the same shape as the history.

/** Appends constructor_results rows for 2025+ rounds that have results but none yet. */
function repairRounds(races, files, nextId) {
  const have = new Set(files.constructor_results.rows.map((r) => r.raceId));
  const group = (rows) => {
    const m = new Map();
    for (const r of rows) m.set(r.raceId, [...(m.get(r.raceId) ?? []), r]);
    return m;
  };
  const gp = group(files.results.rows);
  const sprint = group(files.sprint_results.rows);
  let fixed = 0;
  for (const race of races.rows) {
    if (Number(race.year) < FIRST_SEASON || have.has(race.raceId) || !gp.has(race.raceId)) continue;
    for (const r of constructorResultRows(race.raceId, gp.get(race.raceId), sprint.get(race.raceId) ?? [])) {
      add("constructor_results.csv", files.constructor_results.header, { constructorResultsId: nextId++, ...r });
    }
    fixed++;
  }
  if (fixed) console.log(`constructor_results: added ${fixed} round(s) that had none.`);
  return nextId;
}

/** Fills empty practice-session cells of 2025+ races.csv rows from the season schedule. */
function fillSessions(year, schedule) {
  const path = join(dataDir, "races.csv");
  const lines = readFileSync(path, "utf8").split("\n");
  const header = splitLine(lines[0]);
  const at = Object.fromEntries(header.map((h, i) => [h, i]));
  const byRound = new Map(schedule.map((r) => [Number(r.round), r]));
  let changed = 0;
  const out = lines.map((line, n) => {
    if (n === 0 || !line.trim()) return line;
    const c = splitLine(line);
    if (Number(c[at.year]) !== year || (c[at.fp1_date] !== "\\N" && c[at.fp1_date] !== "")) return line;
    const race = byRound.get(Number(c[at.round]));
    if (!race?.FirstPractice) return line;
    const row = Object.fromEntries(header.map((h, i) => [h, c[i] === "\\N" ? null : c[i]]));
    for (const k of ["raceId", "year", "round", "circuitId"]) row[k] = Number(row[k]);
    Object.assign(row, sessionCells(race));
    changed++;
    return header.map((h) => cell(row[h])).join(",");
  });
  if (changed) {
    writeFileSync(path, out.join("\n"));
    console.log(`races.csv: filled practice sessions for ${changed} ${year} round(s).`);
  }
}

// ---- Main -----------------------------------------------------------------
async function main() {
  const races = readCsv("races.csv");
  const have = new Set(races.rows.map((r) => `${r.year}:${r.round}`));
  let nextRace = maxId(races.rows, "raceId") + 1;

  const drivers = idMaker("drivers.csv", "driverId", "driverRef");
  const constructors = idMaker("constructors.csv", "constructorId", "constructorRef");
  const circuits = idMaker("circuits.csv", "circuitId", "circuitRef");
  const status = readCsv("status.csv");
  const statusId = new Map(status.rows.map((s) => [s.status, Number(s.statusId)]));
  let nextStatus = maxId(status.rows, "statusId") + 1;

  const files = Object.fromEntries(
    ["results", "sprint_results", "qualifying", "pit_stops", "lap_times", "driver_standings", "constructor_standings", "constructor_results", "seasons"].map((f) => [
      f,
      readCsv(`${f}.csv`),
    ]),
  );
  const next = {
    result: maxId(files.results.rows, "resultId") + 1,
    sprint: maxId(files.sprint_results.rows, "resultId") + 1,
    quali: maxId(files.qualifying.rows, "qualifyId") + 1,
    ds: maxId(files.driver_standings.rows, "driverStandingsId") + 1,
    cs: maxId(files.constructor_standings.rows, "constructorStandingsId") + 1,
    cr: maxId(files.constructor_results.rows, "constructorResultsId") + 1,
  };
  const seasons = new Set(files.seasons.rows.map((s) => s.year));

  const driverId = (d) => {
    if (!drivers.byRef.has(d.driverId)) {
      const id = drivers.take();
      drivers.byRef.set(d.driverId, id);
      add("drivers.csv", drivers.csv.header, {
        driverId: id, driverRef: d.driverId, number: d.permanentNumber ? Number(d.permanentNumber) : null,
        code: d.code, forename: d.givenName, surname: d.familyName, dob: d.dateOfBirth, nationality: d.nationality, url: d.url,
      });
    }
    return drivers.byRef.get(d.driverId);
  };
  const constructorId = (c) => {
    if (!constructors.byRef.has(c.constructorId)) {
      const id = constructors.take();
      constructors.byRef.set(c.constructorId, id);
      add("constructors.csv", constructors.csv.header, { constructorId: id, constructorRef: c.constructorId, name: c.name, nationality: c.nationality, url: c.url });
    }
    return constructors.byRef.get(c.constructorId);
  };
  const circuitId = (c) => {
    if (!circuits.byRef.has(c.circuitId)) {
      const id = circuits.take();
      circuits.byRef.set(c.circuitId, id);
      add("circuits.csv", circuits.csv.header, {
        circuitId: id, circuitRef: c.circuitId, name: c.circuitName, location: c.Location.locality, country: c.Location.country,
        lat: Number(c.Location.lat), lng: Number(c.Location.long), alt: null, url: c.url,
      });
    }
    return circuits.byRef.get(c.circuitId);
  };
  const status_ = (text) => {
    // The API now says only "Retired"; the Kaggle history used "Retired" for
    // mechanical failures, so new rows get their own, honest status.
    const t = text === "Retired" ? UNPUBLISHED_RETIREMENT : text;
    if (!statusId.has(t)) {
      statusId.set(t, nextStatus);
      add("status.csv", status.header, { statusId: nextStatus++, status: t });
    }
    return statusId.get(t);
  };

  next.cr = repairRounds(races, files, next.cr);
  flush();

  const today = new Date().toISOString().slice(0, 10);
  const thisYear = new Date().getUTCFullYear();
  let added = 0;

  outer: for (let year = FIRST_SEASON; year <= thisYear; year++) {
    const schedule = (await get(`${year}.json?limit=100`)).RaceTable.Races ?? [];
    fillSessions(year, schedule);
    for (const race of schedule) {
      if (have.has(`${year}:${race.round}`) || race.date >= today) continue;
      if (BUDGET_MS && Date.now() - started > BUDGET_MS) {
        console.log(`Time budget reached; ${year} R${race.round} onward waits for the next run.`);
        break outer;
      }
      const base = `${year}/${race.round}`;
      const res = (await get(`${base}/results.json?limit=100`)).RaceTable.Races[0];
      if (!res || !res.Results?.length) {
        console.log(`${year} R${race.round} ${race.raceName}: no results published yet`);
        continue;
      }
      console.log(`${year} R${race.round} ${race.raceName}`);
      const raceId = nextRace++;

      if (!seasons.has(String(year))) {
        seasons.add(String(year));
        add("seasons.csv", files.seasons.header, { year, url: `https://en.wikipedia.org/wiki/${year}_Formula_One_World_Championship` });
      }
      add("races.csv", races.header, {
        raceId, year, round: Number(race.round), circuitId: circuitId(race.Circuit), name: race.raceName, date: race.date,
        time: race.time?.replace("Z", ""), url: race.url,
        ...sessionCells(race),
      });

      const resultRow = (r, id) => {
        const classified = /^\d+$/.test(r.positionText);
        return {
          resultId: id, raceId, driverId: driverId(r.Driver), constructorId: constructorId(r.Constructor),
          number: Number(r.number), grid: Number(r.grid), position: classified ? Number(r.position) : null,
          positionText: r.positionText, positionOrder: Number(r.position), points: Number(r.points), laps: Number(r.laps),
          time: r.Time?.time, milliseconds: r.Time?.millis ? Number(r.Time.millis) : null,
          fastestLap: r.FastestLap?.lap ? Number(r.FastestLap.lap) : null, rank: r.FastestLap?.rank ? Number(r.FastestLap.rank) : null,
          fastestLapTime: r.FastestLap?.Time?.time, fastestLapSpeed: r.FastestLap?.AverageSpeed?.speed, statusId: status_(r.status),
        };
      };
      const gpRows = res.Results.map((r) => resultRow(r, next.result++));
      for (const r of gpRows) add("results.csv", files.results.header, r);

      let sprintRows = [];
      if (race.Sprint) {
        const sp = (await get(`${base}/sprint.json?limit=100`)).RaceTable.Races[0];
        sprintRows = (sp?.SprintResults ?? []).map((r) => resultRow(r, next.sprint++));
        for (const r of sprintRows) add("sprint_results.csv", files.sprint_results.header, r);
      }
      for (const r of constructorResultRows(raceId, gpRows, sprintRows)) {
        add("constructor_results.csv", files.constructor_results.header, { constructorResultsId: next.cr++, ...r });
      }

      const q = (await get(`${base}/qualifying.json?limit=100`)).RaceTable.Races[0];
      for (const r of q?.QualifyingResults ?? []) {
        add("qualifying.csv", files.qualifying.header, {
          qualifyId: next.quali++, raceId, driverId: driverId(r.Driver), constructorId: constructorId(r.Constructor),
          number: Number(r.number), position: Number(r.position), q1: r.Q1, q2: r.Q2, q3: r.Q3,
        });
      }

      const { races: pitRaces } = await getAll(`${base}/pitstops`);
      for (const p of pitRaces.flatMap((r) => r.PitStops ?? [])) {
        const d = drivers.byRef.get(p.driverId);
        if (d === undefined) continue;
        add("pit_stops.csv", files.pit_stops.header, {
          raceId, driverId: d, stop: Number(p.stop), lap: Number(p.lap), time: p.time, duration: p.duration, milliseconds: lapMs(p.duration),
        });
      }

      const { races: lapRaces } = await getAll(`${base}/laps`);
      for (const lap of lapRaces.flatMap((r) => r.Laps ?? [])) {
        for (const t of lap.Timings) {
          const d = drivers.byRef.get(t.driverId);
          if (d === undefined) continue;
          add("lap_times.csv", files.lap_times.header, {
            raceId, driverId: d, lap: Number(lap.number), position: Number(t.position), time: t.time, milliseconds: lapMs(t.time),
          });
        }
      }

      const ds = (await get(`${base}/driverStandings.json?limit=100`)).StandingsTable.StandingsLists[0];
      for (const s of ds?.DriverStandings ?? []) {
        add("driver_standings.csv", files.driver_standings.header, {
          driverStandingsId: next.ds++, raceId, driverId: driverId(s.Driver), points: Number(s.points),
          position: s.position ? Number(s.position) : null, positionText: s.positionText, wins: Number(s.wins),
        });
      }
      const cs = (await get(`${base}/constructorStandings.json?limit=100`)).StandingsTable.StandingsLists[0];
      for (const s of cs?.ConstructorStandings ?? []) {
        add("constructor_standings.csv", files.constructor_standings.header, {
          constructorStandingsId: next.cs++, raceId, constructorId: constructorId(s.Constructor), points: Number(s.points),
          position: s.position ? Number(s.position) : null, positionText: s.positionText, wins: Number(s.wins),
        });
      }

      flush(); // a round is written whole or not at all
      have.add(`${year}:${race.round}`);
      added++;
    }
  }
  console.log(added ? `Added ${added} race weekend(s) using ${calls} API calls.` : `Up to date (${calls} API calls).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
