"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Options in one pill, each as wide as its label (so it shares a phone row with the
 * season picker); the raised pill slides to the chosen one, 220 ms on the shared curve,
 * instead of jumping (clip-path only, so nothing is laid out again).
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pill, setPill] = useState<{ x: number; w: number; total: number } | null>(null);
  const i = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  useLayoutEffect(() => {
    const measure = () => {
      const b = refs.current[i];
      if (b?.parentElement) setPill({ x: b.offsetLeft, w: b.offsetWidth, total: b.parentElement.clientWidth });
    };
    measure();
    // Labels change width when the web font arrives or the text size changes.
    const ro = new ResizeObserver(measure);
    refs.current.forEach((b) => b && ro.observe(b));
    return () => ro.disconnect();
  }, [i, options.length]);

  return (
    <div
      role="group"
      aria-label={label}
      className="relative flex max-w-full rounded-full border border-edge"
    >
      {pill && (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-raised transition-[clip-path] duration-(--base-ms) ease-(--ease)"
          // A full-width layer clipped to the chosen option: the clip slides, nothing reflows.
          style={{ clipPath: `inset(0 ${pill.total - pill.x - pill.w}px 0 ${pill.x}px round 9999px)` }}
        />
      )}
      {options.map((o, k) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[k] = el;
          }}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative min-w-0 min-h-11 px-4 rounded-full text-sm [overflow-wrap:anywhere] cursor-pointer ${
            o.value === value ? "text-ink" : "text-ink-2 hover:text-ink"
          } ${!pill && o.value === value ? "bg-raised" : ""}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
