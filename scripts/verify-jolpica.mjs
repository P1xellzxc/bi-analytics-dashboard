// Checks the 2025+ rows in /data against Jolpica-F1's own championship standings:
// for every season, points and wins summed from results.csv + sprint_results.csv must
// equal the driver and constructor standings after the last round we hold, and no
// round before it may be missing. A late penalty or a half-written round shows up
// here instead of silently skewing the dashboard.
//
// Run with: node scripts/verify-jolpica.mjs   (exit code 1 on any mismatch)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const API = "https://api.jolpi.ca/ergast/f1";
const FIRST_SEASON = 2025;

function readCsv(file) {
  const [head, ...lines] = readFileSync(join(dataDir, file), "utf8").split(/\r?\n/).filter((l) => l.trim());
  const split = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => m[2] ?? m[1]);
  const header = split(head);
  return lines.map((l) => {
    const c = split(l);
    return Object.fromEntries(header.map((h, i) => [h, c[i]]));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await sleep(1000);
    const res = await fetch(`${API}/${path}`, { headers: { "User-Agent": "f1-analytics-dashboard data check" } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(Number(res.headers.get("retry-after") ?? 30) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${path}`);
    return (await res.json()).MRData;
  }
  throw new Error(`gave up on ${path}`);
}

const races = readCsv("races.csv");
const driverRef = new Map(readCsv("drivers.csv").map((d) => [d.driverId, d.driverRef]));
const teamRef = new Map(readCsv("constructors.csv").map((c) => [c.constructorId, c.constructorRef]));
const results = readCsv("results.csv");
const sprints = readCsv("sprint_results.csv");

const problems = [];
const seasons = [...new Set(races.map((r) => Number(r.year)))].filter((y) => y >= FIRST_SEASON).sort();
for (const year of seasons) {
  const held = races.filter((r) => Number(r.year) === year);
  const last = Math.max(...held.map((r) => Number(r.round)));
  const rounds = new Set(held.map((r) => Number(r.round)));
  for (let n = 1; n < last; n++) if (!rounds.has(n)) problems.push(`${year}: round ${n} missing`);

  const ids = new Set(held.map((r) => r.raceId));
  const sum = (refOf, key) => {
    const points = new Map();
    const wins = new Map();
    for (const [rows, gp] of [[results, true], [sprints, false]]) {
      for (const r of rows) {
        if (!ids.has(r.raceId)) continue;
        const ref = refOf.get(r[key]);
        points.set(ref, (points.get(ref) ?? 0) + Number(r.points));
        if (gp && r.position === "1") wins.set(ref, (wins.get(ref) ?? 0) + 1);
      }
    }
    return { points, wins };
  };
  const checks = [
    ["driver", "driverStandings", "DriverStandings", "Driver", "driverId", sum(driverRef, "driverId")],
    ["constructor", "constructorStandings", "ConstructorStandings", "Constructor", "constructorId", sum(teamRef, "constructorId")],
  ];
  for (const [label, endpoint, list, obj, idKey, ours] of checks) {
    const table = (await get(`${year}/${last}/${endpoint}.json?limit=100`)).StandingsTable.StandingsLists[0];
    const rows = table?.[list] ?? [];
    if (!rows.length) problems.push(`${year}: no ${label} standings from the API after round ${last}`);
    for (const s of rows) {
      const ref = s[obj][idKey];
      const p = Math.round((ours.points.get(ref) ?? 0) * 100) / 100;
      const w = ours.wins.get(ref) ?? 0;
      if (p !== Number(s.points) || w !== Number(s.wins)) {
        problems.push(`${year} ${label} ${ref}: data ${p} pts / ${w} wins, Jolpica ${s.points} pts / ${s.wins} wins`);
      }
    }
    console.log(`${year} after round ${last}: ${rows.length} ${label}s checked`);
  }
}

if (problems.length) {
  console.error(`${problems.length} mismatch(es) with Jolpica-F1:\n` + problems.join("\n"));
  process.exit(1);
}
console.log("Every 2025+ season matches the Jolpica-F1 standings.");
