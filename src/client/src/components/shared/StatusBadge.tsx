import { Badge } from "@/components/ui/Badge";
import { isSeverity, SeverityBadge } from "@/components/shared/SeverityBadge";

// Maps every status word to one --color-status-* token so tables, kanban and charts agree.
const STATUS_TOKEN: Record<string, string> = {
  todo: "todo",
  draft: "todo",
  closed: "todo",
  open: "open",
  active: "open",
  online: "open",
  in_progress: "progress",
  contained: "progress",
  blocked: "blocked",
  locked: "blocked",
  compromised: "blocked",
  confirmed: "confirmed",
  done: "done",
  resolved: "done",
  false_positive: "false-positive",
};

export function statusColor(value: string) {
  const token = STATUS_TOKEN[value.toLowerCase()];
  return token ? `var(--color-status-${token})` : "var(--color-text-soft)";
}

export function StatusBadge({ value }: { value: string }) {
  const key = value.toLowerCase();
  if (isSeverity(key)) return <SeverityBadge value={value} />;
  const token = STATUS_TOKEN[key];
  if (!token) return <Badge variant="secondary">{value}</Badge>;
  return (
    <Badge
      variant="outline"
      style={{
        color: `var(--color-status-${token})`,
        background: `var(--color-status-${token}-soft)`,
        borderColor: `var(--color-status-${token}-border)`,
      }}
    >
      {value}
    </Badge>
  );
}
