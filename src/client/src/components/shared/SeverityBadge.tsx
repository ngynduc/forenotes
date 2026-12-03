import { Badge } from "@/components/ui/Badge";

export const SEVERITIES = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

export function isSeverity(value: string): value is Severity {
  return (SEVERITIES as readonly string[]).includes(value);
}

/** Single severity/priority colour source: the --color-severity-* tokens. */
export function severityColor(value: string) {
  const key = value.toLowerCase();
  return isSeverity(key) ? `var(--color-severity-${key})` : "var(--color-text-soft)";
}

export function SeverityBadge({ value }: { value: string }) {
  const key = value.toLowerCase();
  if (!isSeverity(key)) return <Badge variant="secondary">{value}</Badge>;
  return (
    <Badge
      variant="outline"
      style={{
        color: `var(--color-severity-${key})`,
        background: `var(--color-severity-${key}-soft)`,
        borderColor: `var(--color-severity-${key}-border)`,
      }}
    >
      {value}
    </Badge>
  );
}
