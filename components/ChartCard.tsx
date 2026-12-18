export function ChartCard({
  title,
  insight,
  sub,
  info,
  children,
  className = "",
  height = "h-60 sm:h-64",
  actions,
}: {
  title: string;
  /** The answer in one line, computed from the data on screen: read it before the chart. */
  insight?: string;
  /** What the chart measures; shown first inside "How to read this", never under the headline. */
  sub?: string;
  info?: string;
  children: React.ReactNode;
  className?: string;
  height?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section className={`glass p-5 sm:p-6 flex flex-col ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-sm text-ink-2 text-pretty">{title}</h2>
          {insight && <p className="text-lg leading-[1.4] text-ink mt-1.5 text-balance max-w-[46ch]">{insight}</p>}
        </div>
        {actions}
      </div>
      <div className={`${height} mt-5`}>{children}</div>
      {(info || sub) && (
        <details className="group mt-4 border-t border-edge pt-1">
          <summary className="flex min-h-11 items-center cursor-pointer list-none text-sm text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="mr-2 inline-block transition-transform duration-(--base-ms) ease-(--ease) group-open:rotate-90">
              ›
            </span>
            How to read this
          </summary>
          <p className="pb-1 text-sm leading-relaxed text-ink-2 text-pretty">
            {/* What the marks measure comes first, then how to read them: no subtitle under the headline. */}
            {sub && `${sub.replace(/\.?$/, ".")} `}
            {info}
          </p>
        </details>
      )}
    </section>
  );
}
