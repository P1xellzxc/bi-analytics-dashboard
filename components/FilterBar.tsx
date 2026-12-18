"use client";

import { useState } from "react";
import { Dataset, Filters } from "@/lib/types";
import { Seps } from "./KpiCard";

interface FilterBarProps {
  filters: Filters;
  setFilters: (f: Filters) => void;
  data: Dataset;
  seasons: number[];
  entryCount: number;
  totalCount: number;
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 min-w-0 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
      <span className="text-xs text-ink-muted">{label}</span>
      {children}
    </label>
  );
}

const selectCls =
  "h-11 w-full bg-raised rounded-xl pl-3 pr-8 text-sm text-ink border border-transparent hover:border-edge transition-colors cursor-pointer truncate";

export function FilterBar({ filters, setFilters, data, seasons, entryCount, totalCount }: FilterBarProps) {
  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });

  const driverOptions = data.drivers
    .map((d, i) => ({ d, i }))
    .filter(({ d }) => !filters.driverNationality || d.nationality === filters.driverNationality)
    .sort((a, b) => a.d.name.localeCompare(b.d.name));
  const constructorOptions = data.constructors.map((c, i) => ({ c, i })).sort((a, b) => a.c.name.localeCompare(b.c.name));
  const circuitOptions = data.circuits
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => !filters.circuitCountry || c.country === filters.circuitCountry)
    .sort((a, b) => a.c.name.localeCompare(b.c.name));
  const countries = [...new Set(data.circuits.map((c) => c.country))].sort();
  const nationalities = [...new Set(data.drivers.map((d) => d.nationality))].sort();

  const defaults: Filters = {
    seasonFrom: seasons[0],
    seasonTo: seasons[seasons.length - 1],
    session: "all",
    driver: null,
    team: null,
    circuit: null,
    circuitCountry: "",
    driverNationality: "",
    status: "all",
    gridBucket: "all",
  };
  const isDirty = JSON.stringify(filters) !== JSON.stringify(defaults);
  // Seasons, driver and constructor answer most questions; the rest wait behind one button.
  const extraActive = [
    filters.session !== "all",
    filters.driverNationality !== "",
    filters.circuitCountry !== "",
    filters.circuit !== null,
    filters.status !== "all",
    filters.gridBucket !== "all",
  ].filter(Boolean).length;
  const [more, setMore] = useState(extraActive > 0);

  return (
    <div className="glass p-4 sm:p-5">
      <div className="grid grid-cols-2 sm:grid-cols-[repeat(2,minmax(0,7rem))_repeat(2,minmax(0,15rem))_1fr] gap-3 items-end">
        <Field label="From season">
          <select
            className={`${selectCls} figure`}
            value={filters.seasonFrom}
            onChange={(e) => {
              const v = Number(e.target.value);
              set({ seasonFrom: v, seasonTo: Math.max(v, filters.seasonTo) });
            }}
          >
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="To season">
          <select
            className={`${selectCls} figure`}
            value={filters.seasonTo}
            onChange={(e) => {
              const v = Number(e.target.value);
              set({ seasonTo: v, seasonFrom: Math.min(v, filters.seasonFrom) });
            }}
          >
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Driver" wide>
          <select
            className={selectCls}
            value={filters.driver ?? ""}
            onChange={(e) => set({ driver: e.target.value === "" ? null : Number(e.target.value) })}
          >
            <option value="">All drivers</option>
            {driverOptions.map(({ d, i }) => (
              <option key={i} value={i}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Constructor" wide>
          <select
            className={selectCls}
            value={filters.team ?? ""}
            onChange={(e) => set({ team: e.target.value === "" ? null : Number(e.target.value) })}
          >
            <option value="">All constructors</option>
            {constructorOptions.map(({ c, i }) => (
              <option key={i} value={i}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="col-span-2 sm:col-span-1 flex items-center gap-2 sm:justify-end">
          <button
            type="button"
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            aria-controls="more-filters"
            className="h-11 px-4 rounded-full border border-edge text-sm text-ink-2 hover:text-ink hover:bg-raised cursor-pointer whitespace-nowrap"
          >
            {more ? "Fewer filters" : "More filters"}
            {extraActive > 0 && <span className="figure ml-2 text-accent">{extraActive}</span>}
          </button>
          {isDirty && (
            <button
              type="button"
              onClick={() => setFilters(defaults)}
              className="h-11 px-4 rounded-full text-sm text-ink-2 hover:text-ink hover:bg-raised cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {more && (
        <div id="more-filters" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mt-4 pt-4 border-t border-edge">
          <Field label="Session">
            <select className={selectCls} value={filters.session} onChange={(e) => set({ session: e.target.value as Filters["session"] })}>
              <option value="all">GP + sprint</option>
              <option value="race">Grand Prix only</option>
              <option value="sprint">Sprint only</option>
            </select>
          </Field>
          <Field label="Driver nationality">
            <select className={selectCls} value={filters.driverNationality} onChange={(e) => set({ driverNationality: e.target.value, driver: null })}>
              <option value="">All nationalities</option>
              {nationalities.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Circuit country">
            <select className={selectCls} value={filters.circuitCountry} onChange={(e) => set({ circuitCountry: e.target.value, circuit: null })}>
              <option value="">All countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Circuit">
            <select
              className={selectCls}
              value={filters.circuit ?? ""}
              onChange={(e) => set({ circuit: e.target.value === "" ? null : Number(e.target.value) })}
            >
              <option value="">All circuits</option>
              {circuitOptions.map(({ c, i }) => (
                <option key={i} value={i}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Result">
            <select className={selectCls} value={filters.status} onChange={(e) => set({ status: e.target.value as Filters["status"] })}>
              <option value="all">All results</option>
              <option value="finished">Finished or classified</option>
              <option value="mechanical">Retired, mechanical</option>
              <option value="incident">Retired, incident</option>
              <option value="unknown">Retired, cause not published (2025+)</option>
              <option value="dsq">Disqualified</option>
            </select>
          </Field>
          <Field label="Grid slot">
            <select className={selectCls} value={filters.gridBucket} onChange={(e) => set({ gridBucket: e.target.value as Filters["gridBucket"] })}>
              <option value="all">Any grid slot</option>
              <option value="pole">Pole (P1)</option>
              <option value="front">Front row (P1–P2)</option>
              <option value="top10">Top 10</option>
              <option value="back">P11 or lower</option>
              <option value="pit">Pit-lane start</option>
            </select>
          </Field>
        </div>
      )}

      <p className="mt-3 text-xs text-ink-muted text-balance">
        <span className="figure">
          <Seps text={entryCount.toLocaleString()} />
        </span>{" "}
        of{" "}
        <span className="figure">
          <Seps text={totalCount.toLocaleString()} />
        </span>{" "}
        results
        match, sprints included
      </p>
    </div>
  );
}
