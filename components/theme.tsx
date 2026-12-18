"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";

type Theme = "dark" | "light";

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({ theme: "dark", toggle: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // The inline script in layout.tsx applies the saved class before hydration;
  // lazy state initialization reads it back without a post-mount setState.
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "dark";
    return document.documentElement.classList.contains("light") ? "light" : "dark";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      localStorage.setItem("theme", next);
      const root = document.documentElement;
      root.classList.add("theme-switching");
      root.classList.toggle("light", next === "light");
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
      return next;
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

// Recharts needs concrete color values (SVG attributes can't resolve CSS vars
// reliably), so chart palettes are provided per theme here. One accent per chart
// (Wada orange); everything else stays in the teal/cream family. Every mark
// colour measured at 3:1 or better on the card surface.
const CHART_PALETTES = {
  dark: {
    accent: "#fa9442",
    neutral: "#4fb8c8",
    soft: "#8aa7b8",
    // categorical series (era dominance, championship battles), leader first
    series: ["#fa9442", "#4fb8c8", "#e3d49a", "#e0806f", "#97cfa6", "#8aa7b8", "#5f7a86"],
    // "Other" in the era chart: a quiet ground, so the named teams read as the figure
    other: "rgba(243,239,214,0.16)",
    grid: "rgba(243,239,214,0.08)",
    axis: "#93a5a6",
    cursorFill: "rgba(243,239,214,0.05)",
    tooltip: {
      backgroundColor: "rgba(29,56,70,0.82)",
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
      border: "1px solid rgba(243,239,214,0.14)",
      borderRadius: "14px",
      boxShadow: "0 12px 28px -12px rgba(3,10,14,0.7)",
      fontSize: "13px",
      color: "#f3efd6",
      fontFamily: "var(--font-sans)",
    },
  },
  light: {
    accent: "#a8500c",
    neutral: "#00727f",
    soft: "#4d6a7b",
    series: ["#a8500c", "#00727f", "#8a6a12", "#a63f2c", "#2c7a4e", "#4d6a7b", "#8c9aa1"],
    other: "rgba(27,54,68,0.14)",
    grid: "rgba(27,54,68,0.09)",
    axis: "#566c78",
    cursorFill: "rgba(27,54,68,0.05)",
    tooltip: {
      backgroundColor: "rgba(255,253,246,0.86)",
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
      border: "1px solid rgba(27,54,68,0.14)",
      borderRadius: "14px",
      boxShadow: "0 12px 28px -12px rgba(27,54,68,0.25)",
      fontSize: "13px",
      color: "#1b3644",
      fontFamily: "var(--font-sans)",
    },
  },
} as const;

export function useChartColors() {
  const { theme } = useTheme();
  return CHART_PALETTES[theme];
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className="h-11 px-4 text-sm rounded-full border border-edge text-ink-2 hover:text-ink hover:bg-raised cursor-pointer whitespace-nowrap"
      suppressHydrationWarning
    >
      {theme === "dark" ? "Light mode" : "Dark mode"}
    </button>
  );
}

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const m = window.matchMedia(reducedQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Chart marks redraw within the motion budget (400 ms, ease-out) when the filters
 * change, and not at all with reduced motion. Recharts' own default is 1.5 s.
 */
export function useChartMotion() {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(reducedQuery).matches,
    () => true,
  );
  return { isAnimationActive: !reduced, animationDuration: 400, animationEasing: "ease-out" } as const;
}

/** Legends start at the card's text edge, like every other line in the tile. */
export const legendLeft = { align: "left", wrapperStyle: { left: 0, width: "100%" } } as const;
