import type { ReactNode } from "react";
import { EmptyState } from "@/components/shared/EmptyState";

interface QueryStateProps {
  isLoading: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: ReactNode;
}

/** One loading / error + Retry / empty treatment, so a failed request never looks like an empty page. */
export function QueryState({ isLoading, isError, error, onRetry, isEmpty, emptyMessage = "Nothing to show yet.", children }: QueryStateProps) {
  if (isLoading) {
    return (
      <div role="status" aria-label="Loading" className="space-y-2 py-4">
        {[0, 1, 2].map((row) => (
          <div key={row} className="h-10 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)]" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded border border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] px-4 py-8 text-center">
        <p className="text-sm text-[var(--color-danger)]">{error instanceof Error ? error.message : "Could not load this data."}</p>
        {onRetry ? (
          <button type="button" onClick={onRetry} className="rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
            Retry
          </button>
        ) : null}
      </div>
    );
  }
  if (isEmpty) return <EmptyState message={emptyMessage} />;
  return <>{children}</>;
}
