import type { DashboardActivity } from "@shared/graph-types";

interface ActivityChartProps {
  data: DashboardActivity[];
}

const SERIES = [
  { label: "Findings", color: "var(--color-status-confirmed)" },
  { label: "Tasks", color: "var(--color-status-progress)" },
  { label: "Timeline events", color: "var(--color-status-open)" },
];

export function ActivityChart({ data }: ActivityChartProps) {
  if (!data.length) {
    return (
      <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-sm text-[var(--color-text-muted)]">
        No activity recorded in this period.
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.findings + d.tasks + d.timeline), 1);

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">Activity (Last {data.length} Days)</h3>
        <span className="rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)]">events</span>
      </div>
      <div className="flex items-end gap-[3px] rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] p-3 shadow-[inset_0_0_0_1px_var(--color-border)]" style={{ height: 148 }}>
        {data.map((d, i) => {
          const total = d.findings + d.tasks + d.timeline;
          const h = (total / maxVal) * 100;
          const share = (value: number) => (total ? (value / total) * 100 : 0);
          return (
            <div
              key={i}
              className="flex flex-1 flex-col-reverse overflow-hidden rounded-t-[var(--radius-sm)] opacity-90 transition-opacity duration-150 hover:opacity-100"
              style={{ height: `${Math.max(h, 2)}%` }}
              title={`${d.day}: ${d.findings} findings, ${d.tasks} tasks, ${d.timeline} timeline events`}
            >
              <div style={{ height: `${share(d.findings)}%`, background: SERIES[0].color }} />
              <div style={{ height: `${share(d.tasks)}%`, background: SERIES[1].color }} />
              <div style={{ height: `${share(d.timeline)}%`, background: SERIES[2].color }} />
              {total === 0 ? <div className="h-full bg-[var(--color-border)]" /> : null}
            </div>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--color-text-muted)]" aria-label="Chart legend">
        {SERIES.map((series) => (
          <li key={series.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: series.color }} />
            {series.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
