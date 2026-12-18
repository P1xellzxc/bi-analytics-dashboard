# F1 Analytics Dashboard

Interactive Formula 1 analytics dashboard built with **Next.js**, **Tailwind CSS** and **Recharts**, covering every World Championship race from 1950 to the latest round, with qualifying, reliability and pit stop data. New rounds are pulled from the free Jolpica-F1 API every Monday, so the data stays current without manual downloads.

Live at [f1.gerymefernando.com](https://f1.gerymefernando.com). Part of [gerymefernando.com](https://gerymefernando.com).

## KPIs

The metrics F1 performance analysts actually track, in two modes:

**League view (no driver/constructor selected)**

| KPI | Why it matters |
| --- | --- |
| **Unique winners** | Competitiveness of an era — few winners means dominance |
| **DNF rate** (mechanical vs incident) | The engineering story: ~40% attrition in the 1950s, single digits today |
| **Wins from pole** | Share of Grand Prix wins started from grid P1: how much qualifying decides the race |
| **Grands Prix, drivers and constructors** | The size of the filtered set; pit-lane time (2011+, red-flag outliers excluded) has its own chart beside the KPIs |
| **Finishers per race** | Attrition in one number |

**Entity view (driver or constructor selected)**

| KPI | Why it matters |
| --- | --- |
| **Wins / win rate** | The headline metric — all-time greats sit above 20% |
| **Podiums / podium rate + poles** | Consistency that wins championships, plus one-lap pace |
| **Points per race** (incl. adjusted excl. mechanical DNFs) | Fairest cross-era comparison, isolating driver performance from car fragility |
| **Teammate qualifying delta** | Avg gap to the best teammate in the deepest common session (Q3 > Q2 > Q1, from 1994) — identical machinery makes this the purest raw-pace metric; ±3 s outliers (wet sessions, damage) excluded |
| **Laps led** (+ fastest laps) | Control of the race, not just the result; lap data from 1996, fastest laps from 2004 |
| **Avg positions gained** | Race craft: grid slot vs classified finish |
| **DNF rate** (mechanical vs incident) | Reliability vs crash-proneness |

Charts & panels: **era dominance** (win share by constructor per season) in the league view, or **share of all points scored** per season in the driver/constructor view (fair across scoring systems), reliability & attrition trend, grid slot → average finish (with a "finish where you started" line), finishing-position distribution, pit stop performance by season, a **Championship Battle** explorer (cumulative points by round for any season's top drivers or constructors, with champion / final margin / lead-changes stats — powered by the standings files), a **Biggest climbs** table (biggest grid-to-finish climbs under the current filters, leaving out the 1950–1960 Indianapolis 500s, whose 33-car oval fields would otherwise fill it), and a sortable championship table with a Drivers/Constructors toggle (races, wins, podiums, poles, laps led, fastest laps, points, pts/race, avg finish, DNF %).

## Team performance

How a team's performance group reads a season, for any constructor from 2003 (the first season with complete qualifying times):

| View | Method |
| --- | --- |
| **Car pace ranking** | "Supertime": each team's best qualifying lap of the weekend as a % gap to the fastest, median over the season. Toggle to **race pace**: the team's best driver's median clean lap against the best team's (no lap 1, in- or out-laps, or laps more than 5% off the driver's own median, which drops safety cars and damage). |
| **Against the closest rival, round by round** | Gap to the fastest car at each round for the chosen team and the next car up the ranking. |
| **Teammate head to head** | Qualifying and race (both classified) wins, points, and the median qualifying gap in the deepest shared session. |
| **Gap to the fastest car, every season** | The team's season median across every season since 2003, marking the years it had the fastest car. |

The pace table is built in `scripts/build-data.mjs` from `qualifying.csv`, `lap_times.csv` and `pit_stops.csv` (about 5,000 team-race rows).

## Filters

Season range, driver and constructor up front; behind **More filters**: session (GP / sprint) · driver · constructor · driver nationality · circuit · circuit country · result status (finished / mechanical DNF / incident DNF / cause not published / disqualified) · grid position bucket (pole, front row, top 10, P11+, pit-lane start).

Sprints add championship points but are not Grands Prix, so wins, podiums, poles, average finish, retirements and "races" count Grand Prix results only, while points include sprints (pick **Sprint only** under Session to study sprints on their own). Counting a sprint win as a win would credit Verstappen with 90 wins instead of 76.

All filtering and aggregation happen client-side over a compact ~1.7 MB JSON payload, so every interaction is instant.

## Design

The dashboard shares its type and colour with [gerymefernando.com](https://gerymefernando.com): Bodoni Moda for the title, Hanken Grotesk for text, Azeret Mono for every figure (tabular, slashed zero, like a timing sheet), and the ring mark linking back to the portfolio. Colours come from Sanzo Wada combination no. 140 (dusk blue, cream, orange), in a dark theme and a light theme. The theme follows the system setting until the toggle is used, then remembers the choice, and an inline script applies it before paint so there is no flash.

Text pairings are measured for WCAG AA (4.5:1 or more); the lowest are muted text at 4.79:1 on dark and 4.65:1 on light. Tokens live in `app/globals.css` as CSS variables switched by an `html.light` class; chart palettes are in `components/theme.tsx`. Design decisions are recorded in `design-tools/DECISIONS.md`.

## Development

```bash
npm install
npm run build:data   # data/*.csv -> public/data/f1.json
npm run dev          # http://localhost:3000
```

`npm run build` regenerates the data payload automatically via the `prebuild` hook.

### Data pipeline

`scripts/build-data.mjs` joins the 14 Ergast-schema CSVs in `data/` into one flat result-level table:

- `results.csv` + `sprint_results.csv` — the core rows (one per car per race)
- `races.csv`, `drivers.csv`, `constructors.csv`, `circuits.csv`, `status.csv` — dimensions
- `qualifying.csv` — qualifying classification (poles; from 1994)
- `pit_stops.csv` — folded into per-entry stop count and average pit-lane time (from 2011; stops > 60 s excluded as red-flag outliers)
- `lap_times.csv` (643k rows, 19 MB) — pre-aggregated at build time into laps-led per entry, so it never ships to the browser
- DNF statuses are classified into finished / mechanical / incident / disqualified / other

- From 2025 the source gives only a generic "Retired" status, so those retirements are labelled **Retired, cause not published** and kept out of the mechanical/incident split

### Weekly refresh

`scripts/fetch-jolpica.mjs` asks the [Jolpica-F1 API](https://github.com/jolpica/jolpica-f1) (the community successor to Ergast, same schema) for every round from 2025 onward that is not yet in `data/races.csv`, and appends results, sprints, qualifying, pit stops, lap times, standings and per-team round points (`constructor_results.csv`) to the CSVs in the same Kaggle format, with practice, qualifying and sprint session times in `races.csv`. Rounds written by an older version of the script are repaired in place on the next run. New drivers, constructors and circuits are matched by their Ergast ref. It stays under the API's 500 requests/hour limit and caches responses in `.cache/` (git-ignored).

`scripts/verify-jolpica.mjs` (`npm run verify:data`, also the workflow's last step) sums points and wins from `results.csv` and `sprint_results.csv` for every season from 2025 and compares them with Jolpica's driver and constructor standings after the last round held; any difference, such as a penalty applied after the round was fetched, fails the run.

`.github/workflows/refresh-data.yml` runs it every Monday at 06:17 UTC (and on demand), checks the dataset still builds, and commits the CSVs only when something changed; Vercel rebuilds `public/data/f1.json` on deploy.

```bash
node scripts/fetch-jolpica.mjs   # append new rounds to data/*.csv
npm run build:data               # rebuild the payload
```

## Deploying to a subdomain

1. **Vercel**: import this repo — it auto-detects Next.js; `prebuild` generates the data payload during the build. No env vars needed.
2. **DNS (Cloudflare)**: add a `CNAME` record for your subdomain (e.g. `f1`) pointing to `cname.vercel-dns.com`, and add the same domain under the Vercel project's *Settings → Domains*. Keep the Cloudflare proxy on if you want Zero Trust in front.
3. **Access control (optional)**: add a Cloudflare Zero Trust Access application for the subdomain to gate the dashboard behind email login.

## Notes on the data

- Qualifying data begins in 1994; poles for earlier seasons fall back to grid P1.
- Pit stop data begins in 2011 and measures pit-lane time (entry to exit), not stationary time.
- Laps-led and pit metrics cover Grands Prix only (not sprints).
- The 1950–1960 Indianapolis 500 races are part of the historical World Championship and are included.
- Points follow the scoring system of each season — use Pts/Race within an era for fair comparisons.

## Data source & attribution

Seasons 1950–2024 come from the Kaggle dataset **[Formula 1 World Championship (1950–2024)](https://www.kaggle.com/datasets/rohanrao/formula-1-world-championship-1950-2020)** by Rohan Rao (vopani), itself sourced from the **[Ergast Developer API](http://ergast.com/mrd/)**. The CSVs remain subject to the dataset's license and terms as published on Kaggle. Seasons from 2025 onward come from the **[Jolpica-F1 API](https://github.com/jolpica/jolpica-f1)**, licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (non-commercial, attribution, share-alike); this dashboard is a non-commercial portfolio project. This project is unofficial and is not associated in any way with the Formula 1 companies. F1 and related marks are trademarks of Formula One Licensing B.V.

## License

The source code is released under the [MIT License](LICENSE). The license covers the code only — see the data attribution above for the dataset's terms.
