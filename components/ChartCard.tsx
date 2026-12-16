export function ChartCard({
  title,
  sub,
  info,
  children,
  className = "",
  height = "h-60 sm:h-64",
  actions,
}: {
  title: string;
  sub?: string;
  info?: string;
  children: React.ReactNode;
  className?: string;
  height?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section className={`rounded-2xl bg-surface p-5 sm:p-6 flex flex-col ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-base font-medium text-ink">{title}</h2>
          {sub && <p className="text-sm text-ink-muted mt-1 text-pretty">{sub}</p>}
        </div>
        {actions}
      </div>
      <div className={`${height} mt-5`}>{children}</div>
      {info && (
        <details className="group mt-4 border-t border-edge pt-1">
          <summary className="flex min-h-11 items-center cursor-pointer list-none text-sm text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="mr-2 inline-block transition-transform group-open:rotate-90">
              ›
            </span>
            How to read this
          </summary>
          <p className="pb-1 text-sm leading-relaxed text-ink-2 text-pretty">{info}</p>
        </details>
      )}
    </section>
  );
}
