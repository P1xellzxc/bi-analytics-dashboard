# Design decisions — F1 Analytics
Updated: 2026-12-18 (Asia/Manila): balance, alignment and spacing pass; charts revised 2026-12-16

## Brief
Job: let someone explore 75 years of Formula 1 results, and show the BI work of the person who built it · User/moment: a recruiter arriving from the CV on a phone, or an F1 fan on a desktop · Top tasks: 1 read the headline numbers, 2 pick a driver, constructor or season range, 3 explore the charts · Must be obvious: what this is, who made it, how current the data is

Priority list: title and data-as-of line → season/driver/constructor filters → KPI strip → main chart (era dominance, or share of points for one driver/team) → supporting charts → title fight → biggest climbs → standings table → footer credits.

## Direction
Product: an F1 results explorer by Geryme Fernando · Character: precise like a timing sheet, archival, calm · World: the printed race classification and the pit wall at dusk · Moments: the KPI timing strip and the main chart · Signature: the ring mark from gerymefernando.com and mono timing figures (Azeret Mono, tabular, slashed zero)

## System
Type scale (phone): 12 labels and notes · 14 body and chart labels · 18 headlines (chart answers, tile titles, the data-as-of line) · 28 figures and section heads · 44 title. No subtitle under any heading: what a chart measures opens its "How to read this" note.

Language: Bento (intentional: tile size follows the priority list) in matte glass, carrying the portfolio's type — signature: hairline-divided KPI tile, figures in mono, floating frosted tiles over a quiet dusk wash with faint contour rings · Palette: Sanzo Wada no. 140 dusk. Dark: base #0e1c24, surface #152a35, raised #1d3846, ink #f3efd6, ink-2 #b8c2b9, muted #93a5a6, accent #fa9442, teal #4fb8c8. Light: base #f6f4ea, surface #fffdf6, raised #efecdf, ink #1b3644, ink-2 #3e5664, muted #566c78, accent #a8500c, teal #00727f · Type: Bodoni Moda (title, opsz 11), Hanken Grotesk (text, 12/14/16), Azeret Mono (figures and the "F1" of the title) · Tokens: `app/globals.css`, chart colours in `components/theme.tsx`

## Motion map
One curve `--ease: cubic-bezier(0.22, 1, 0.36, 1)`; `--fast` 150 ms, `--base-ms` 220 ms (`app/globals.css`). Everything is off under reduced motion.

| User does | What moves | From → to | ms |
|---|---|---|---|
| Presses a button or a "How to read this" row | The control | scale 1 → 0.97 → 1, colours ease | 150 |
| Switches Drivers/Constructors or One lap/Race pace | Raised pill (clip-path on one layer) | old option → new option | 220 |
| Opens or closes "How to read this" | Note height, chevron | 0 → auto, › rotates 90° | 220 |
| Changes a filter, season or team | Lines, areas and bars redraw | old values → new values, ease-out | 400 |
| Switches theme | Nothing replays | colours swap with transitions off | 0 |
| Hovers a tile, scrolls | Nothing moves: tiles are content, not buttons | — | — |

## Decisions
| Date | Class | Decision | Chosen | Rejected (why) | Evidence | Confidence |
|---|---|---|---|---|---|---|
| 2026-12-18 | D2 | Notes under headings | What a chart measures moves to the start of its "How to read this"; Title fight, Biggest climbs, Championship table and Team performance lose their subtitle paragraphs the same way | Subtitle line under each headline (owner default: none; it pushed every chart down a line) | render 390 before/after | high |
| 2026-12-18 | D2 | Type scale | 12/14/18/28/44 on a phone; tile titles at 18 like the chart answers | 12/13/14/16/18/28/30/34/44 (audit Y-10: five pairs under 1.15×) | measured: shoot.py audit | high |
| 2026-12-18 | D2 | Biggest climbs on a phone | Two columns: driver with team and race below; gain above grid → finish | Four columns (Gained cut off at 390, race wrapped to three lines) | render 320/390 | high |
| 2026-12-18 | D2 | Segmented controls | One shared component, options as wide as their labels, sliding raised pill | Equal-width options (pushed the season picker to its own row at 390); instant swap | render 390; motion strip | medium |
| 2026-12-18 | D2 | Axis ticks | Even steps: pit lane in whole seconds around the data, grid from P1 (no P0), gap axes from 0% in 0.1/0.25/0.5 steps | Recharts auto ticks (22s/25s/26s, P0, 0.6/1.1/1.6%) | render | high |
| 2026-12-17 | D1 | Visual system | Portfolio's Wada dusk palette and type | Old Pantone green-on-black (no tie to the portfolio, read as a generic template) | measured: contrast.py, every text pair ≥4.5:1 (lowest muted 4.79 dark, 4.65 light) | high |
| 2026-12-17 | D1 | Filters | 4 up front (seasons, driver, constructor), 6 behind "More filters" with an active count | All 10 visible (phone first screen was only filters) | render 390×844 before/after | high |
| 2026-12-17 | D1 | Main chart | Era dominance in league view; share of points per season in entity view | Points by season (jumps 3× in 2010 from the scoring change, not performance) | data: scoring rule changes 2003, 2010 | high |
| 2026-12-17 | D2 | KPIs | One strip of numbers with hairlines | Separate cards with icons | squint | medium |
| 2026-12-17 | D2 | Title type | Mono "F1" + Bodoni "Analytics" | Italiana (its "1" reads as "ı"), Bodoni alone (its "1" reads as "l" or "I") | render | medium |
| 2026-12-17 | D2 | 2025+ retirements | Own class "Retired, cause not published", dashed line on the reliability chart | Guessing mechanical or incident | Jolpica returns only "Retired" since 2024 | high |
| 2026-12-17 | D2 | Theme | Follow system until toggled, then remember | Always dark by default | owner default: light and dark both checked | medium |
| 2026-12-16 | D1 | Sprint results | Count wins, podiums, poles, finishes and retirements from Grands Prix; points include sprints | Mixing sprints in (Verstappen showed 90 wins, real 76; Hamilton 107, real 106) | Jolpica-F1 `drivers/{id}/results/1` totals | high |
| 2026-12-16 | D1 | Era chart | 100% stacked bars per season, "Other" as a quiet ground | Step area (hid the last season; "Other" was a near-twin of Team Lotus's grey) | render | high |
| 2026-12-16 | D2 | 2025+ retirement split | Mechanical and incident lines stop at 2024; KPI says "cause not published" | Lines dropping to 0% in 2025 (read as perfect reliability) | data: no causes from Jolpica | high |
| 2026-12-16 | D2 | Grid to finish | Dashed "finish where you started" line; empty slots kept so the axis stays even | Bars alone | render | medium |
| 2026-12-16 | D2 | Pit-lane axis | Starts near the data | Zero baseline (flattened a 3 s range into a straight line) | render | medium |
| 2026-12-16 | D2 | Biggest climbs | Leave out the 1950–1960 Indianapolis 500 | Keep (9 of the top 10 were Indy 500 climbs from 33-car fields) | data | medium |
| 2026-12-16 | D1 | Layout | Bento on a 12-column grid: KPI tile (4) + main chart (8, two rows tall), pit-lane (4); retirements 5 / grid 4 / finishes 3; title fight 7 / climbs 5; table full width | One column of equal cards | user request; render 1440 and 390 | high |
| 2026-12-16 | D1 | Material | Matte glass: surface at 74% (dark) / 66% (light), blur 22px, lit top edge, sheen from upper left, solid fallback without backdrop-filter | Clear glass (text over busy backdrop) | measured: contrast.py on glass blended over the brightest wash, lowest muted 5.58:1 dark, 5.12:1 light | high |
| 2026-12-16 | D2 | Floating | Three-layer tinted shadow (contact, mid, wide ambient), 24px gaps | Single heavy grey shadow (tell) | user request; render | medium |
| 2026-12-16 | D1 | Chart headlines | Each chart leads with a one-line answer computed from the data on screen; title becomes a small label | Static titles only (reader has to work out the answer) | user request: glanceable | high |
| 2026-12-16 | D2 | Encodings | Grid bars teal when the slot gains places, grey when it loses; finish shares labelled on the bars, no y axis; quickest pit season in orange | One colour per chart with an axis to read | render | medium |
| 2026-12-16 | D2 | Redundancy | Header drops the race count (KPI tile shows it); pit-lane KPI replaced by drivers/constructors (pit chart sits beside it); filter count says "results, sprints included" | Same figure two or three times on one screen | review | high |
| 2026-12-16 | D1 | Team analysis | Supertime (best quali lap % to fastest) and clean-lap race pace, season medians, from 2003 | Points or positions as a pace proxy (they mix car, driver and luck); mean gaps (one wet session skews them) | checked: 2023 Red Bull and 2026 Mercedes come out fastest, matching the champions | high |
| 2026-12-16 | D2 | Gap axis | Reversed (0% at the top, "higher is faster"), straight segments | Smoothed curves (overshot past 0%, faster than the fastest car) | render | high |

## Overrides by the user
- 2026-12-16: bento layout in matte, floating glass (user's pick, overrides the 2026-12-17 single-strip Swiss layout).
- 2026-12-17: retirements without a published cause are labelled automatically rather than hand-tagged (user's pick).

## Open
- Mockup step was skipped; the redesign went straight to code using the portfolio's existing system.
