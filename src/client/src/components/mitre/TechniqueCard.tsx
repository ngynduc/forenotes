import { cn } from "@/lib/utils";
import type { MitreTechnique } from "@shared/graph-types";

interface TechniqueCardProps {
  technique: MitreTechnique;
  selected?: boolean;
  onClick: () => void;
}

/** Evidence shading steps shared with the matrix legend: [min count, fill percent]. */
export const EVIDENCE_SHADES = [
  { min: 1, percent: 18, label: "1" },
  { min: 2, percent: 38, label: "2–3" },
  { min: 4, percent: 62, label: "4+" },
] as const;

export function evidenceShade(total: number) {
  return [...EVIDENCE_SHADES].reverse().find((shade) => total >= shade.min)?.percent ?? 0;
}

export function TechniqueCard({ technique, selected, onClick }: TechniqueCardProps) {
  const total = technique.counts.total;
  const percent = evidenceShade(total);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={`${technique.mitreId} ${technique.name}${total ? ` — ${total} evidence item${total === 1 ? "" : "s"}` : ""}`}
      style={percent ? { background: `color-mix(in srgb, var(--color-primary) ${percent}%, var(--color-surface))` } : undefined}
      className={cn(
        "group w-full rounded px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]",
        percent ? "hover:brightness-110" : "bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)]",
        selected && "ring-2 ring-[var(--color-text)]"
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono font-medium">{technique.mitreId}</span>
        {total > 0 && (
          <span className="rounded-full bg-[var(--color-primary)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-primary-foreground)]">
            {total}
          </span>
        )}
      </div>
      <p className="truncate text-[11px] text-[var(--color-text-muted)]">{technique.name}</p>
    </button>
  );
}
