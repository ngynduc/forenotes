import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Single loading indicator, announced to screen readers. */
export function Spinner({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center gap-2 py-4 text-sm text-[var(--color-text-muted)]", className)}>
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
