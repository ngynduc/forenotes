import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { usePermissions } from "@/hooks/use-auth";
import { useFindingObservations, useInvestigationRecords, useSetFindingObservations } from "@/hooks/use-investigation";

/**
 * Ties a finding to the observations that support it, so human and agent findings share one
 * provenance chain (evidence → observation → finding). Linked observation times also date the
 * finding's timeline event when no activity time is set.
 */
export function FindingObservationsSection({ findingId }: { findingId: string }) {
  const { can } = usePermissions();
  const linked = useFindingObservations(findingId);
  const observations = useInvestigationRecords("observations");
  const save = useSetFindingObservations();
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const linkedIds = linked.data?.observationIds ?? [];
  const items = observations.data?.items ?? [];
  const byId = new Map(items.map((item) => [item.id, item]));

  useEffect(() => {
    if (!editing) setSelected(linkedIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked.data, editing]);

  if (!can("investigation:read")) return null;
  const canEdit = can("finding:evidence_link") && can("investigation:read");

  return (
    <section className="sm:col-span-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-[var(--color-text-muted)]">Supporting observations</h3>
        {canEdit && !editing ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
        ) : null}
      </div>
      {!editing ? (
        linkedIds.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            None linked. Record observations on the Investigation page, then link them here.
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {linkedIds.map((id) => {
              const item = byId.get(id);
              return (
                <li key={id} className="rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-1.5">
                  <span className="font-medium">{item?.title ?? id}</span>
                  {item?.observedAt ? (
                    <span className="ml-2 text-xs text-[var(--color-text-muted)]">{new Date(String(item.observedAt)).toLocaleString()}</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          {items.length === 0 ? (
            <p className="text-xs text-[var(--color-warning)]">No observations in this case yet.</p>
          ) : (
            <div className="max-h-48 overflow-y-auto rounded border border-[var(--color-border)] p-2">
              {items.map((item) => (
                <label key={item.id} className="flex items-start gap-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    onChange={(event) =>
                      setSelected((ids) => (event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id)))
                    }
                  />
                  <span className="min-w-0 break-words">{item.title ?? item.id}</span>
                </label>
              ))}
            </div>
          )}
          {save.error ? <p className="mt-2 text-xs text-[var(--color-danger)]">{save.error.message}</p> : null}
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)} disabled={save.isPending}>Cancel</Button>
            <Button
              type="button"
              size="sm"
              disabled={save.isPending}
              onClick={() => save.mutate({ findingId, observationIds: selected }, { onSuccess: () => setEditing(false) })}
            >
              {save.isPending ? "Saving..." : "Save links"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
