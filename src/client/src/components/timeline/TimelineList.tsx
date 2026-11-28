import { useMemo } from "react";
import { formatUtcDate, formatUtcDateTime } from "@/lib/timezone";

interface TimelineListProps {
  events: Record<string, unknown>[];
  timezone: string;
  onOpen: (row: Record<string, unknown>) => void;
}

/** Vertical timeline grouped by day (in the app timezone), newest day first. */
export function TimelineList({ events, timezone, onOpen }: TimelineListProps) {
  const days = useMemo(() => {
    const groups = new Map<string, Record<string, unknown>[]>();
    const sorted = [...events].sort((a, b) => Date.parse(String(b.eventTime ?? "")) - Date.parse(String(a.eventTime ?? "")));
    for (const event of sorted) {
      const day = formatUtcDate(String(event.eventTime ?? ""), timezone);
      groups.set(day, [...(groups.get(day) ?? []), event]);
    }
    return [...groups.entries()];
  }, [events, timezone]);

  if (days.length === 0) {
    return <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">No timeline events.</p>;
  }

  return (
    <div className="space-y-6">
      {days.map(([day, rows]) => (
        <section key={day} aria-label={day}>
          <h3 className="sticky top-0 z-10 mb-2 bg-[var(--color-bg)] py-1 text-sm font-semibold">{day}</h3>
          <ol className="ml-2 space-y-2 border-l-2 border-[var(--color-border)] pl-4">
            {rows.map((row, index) => (
              <li key={String(row.id ?? index)} className="relative">
                <span className="absolute -left-[22px] top-3 h-2.5 w-2.5 rounded-full bg-[var(--color-primary)]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onOpen(row)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-left hover:bg-[var(--color-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">{String(row.title ?? "")}</span>
                    <time className="font-mono text-xs text-[var(--color-text-muted)]" dateTime={String(row.eventTime ?? "")}>
                      {formatUtcDateTime(String(row.eventTime ?? ""), timezone)}
                    </time>
                  </div>
                  {row.source ? <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Source: {String(row.source)}</p> : null}
                  {row.description ? <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">{String(row.description)}</p> : null}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
