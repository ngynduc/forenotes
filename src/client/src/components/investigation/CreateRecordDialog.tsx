import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { useCreateInvestigationRecord, useInvestigationRecords } from "@/hooks/use-investigation";
import { localDateTimeToIso } from "@/lib/utils";
import { useScopeStore } from "@/stores/scope-store";

export type ManualCollection = "evidence" | "observations" | "hypotheses";

const COPY: Record<ManualCollection, { title: string; description: string }> = {
  evidence: {
    title: "Register evidence",
    description: "A source you analysed: disk or memory image, log export, triage collection, capture or sample.",
  },
  observations: {
    title: "Record observation",
    description: "One verified fact, with the evidence it comes from. Lead with the fact, then Method: and the excerpt.",
  },
  hypotheses: {
    title: "Record hypothesis",
    description: "An inference from observations, and how to confirm or refute it.",
  },
};

const EMPTY = { title: "", description: "", evidenceType: "disk_image", sourceLocator: "", sha256: "", collectedAt: "", observedAt: "" };

/** Lets an analyst add to the provenance chain by hand, under the same rules as an agent. */
export function CreateRecordDialog({ collection, open, onOpenChange }: {
  collection: ManualCollection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const incidentId = useScopeStore((state) => state.selectedIncidentId);
  const [form, setForm] = useState(EMPTY);
  const [supportIds, setSupportIds] = useState<string[]>([]);
  const create = useCreateInvestigationRecord();
  const supportCollection = collection === "observations" ? "evidence" : "observations";
  const support = useInvestigationRecords(supportCollection);
  const supportItems = support.data?.items ?? [];
  const needsSupport = collection !== "evidence";

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setSupportIds([]);
      create.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, collection]);

  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const valid = form.title.trim() && (collection === "evidence" || form.description.trim()) && (!needsSupport || supportIds.length > 0);

  function save() {
    const base = { incidentId: incidentId || undefined, title: form.title.trim(), description: form.description.trim() || undefined };
    const data =
      collection === "evidence"
        ? {
            ...base,
            evidenceType: form.evidenceType.trim() || "other",
            sourceLocator: form.sourceLocator.trim() || undefined,
            hashes: form.sha256.trim() ? { sha256: form.sha256.trim().toLowerCase() } : undefined,
            collectedAt: form.collectedAt ? localDateTimeToIso(form.collectedAt) : undefined,
          }
        : collection === "observations"
          ? { ...base, observedAt: form.observedAt ? localDateTimeToIso(form.observedAt) : undefined, evidenceIds: supportIds }
          : { ...base, observationIds: supportIds };
    create.mutate({ collection, data }, { onSuccess: () => onOpenChange(false) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{COPY[collection].title}</DialogTitle>
          <DialogDescription>{COPY[collection].description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Input aria-label="Title" value={form.title} onChange={set("title")} placeholder="Title" autoFocus />
          {collection === "evidence" ? (
            <>
              <Input aria-label="Evidence type" value={form.evidenceType} onChange={set("evidenceType")} placeholder="disk_image, memory_image, log, pcap, sample..." />
              <Input aria-label="Source locator" value={form.sourceLocator} onChange={set("sourceLocator")} placeholder="Where it is kept, e.g. /cases/host01/disk.E01" />
              <Input aria-label="SHA-256" value={form.sha256} onChange={set("sha256")} placeholder="SHA-256 (optional)" />
              <label className="grid gap-1 text-xs text-[var(--color-text-muted)]">
                Collected at
                <Input type="datetime-local" value={form.collectedAt} onChange={set("collectedAt")} />
              </label>
            </>
          ) : null}
          {collection === "observations" ? (
            <label className="grid gap-1 text-xs text-[var(--color-text-muted)]">
              Activity time (as the evidence shows it, in your time zone)
              <Input type="datetime-local" value={form.observedAt} onChange={set("observedAt")} />
            </label>
          ) : null}
          <textarea
            aria-label="Description"
            value={form.description}
            onChange={set("description")}
            placeholder={collection === "evidence" ? "Notes (optional)" : "Fact first, then Method: and Uncertainty:"}
            className="min-h-28 rounded border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-sm"
          />
          {needsSupport ? (
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">
                Supporting {supportCollection} (at least one)
              </legend>
              {supportItems.length === 0 ? (
                <p className="text-xs text-[var(--color-warning)]">
                  No {supportCollection} in this scope yet. Record {supportCollection === "evidence" ? "the evidence" : "an observation"} first.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto rounded border border-[var(--color-border)] p-2">
                  {supportItems.map((item) => (
                    <label key={item.id} className="flex items-start gap-2 py-1 text-sm">
                      <input
                        type="checkbox"
                        checked={supportIds.includes(item.id)}
                        onChange={(event) =>
                          setSupportIds((ids) => (event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id)))
                        }
                      />
                      <span className="min-w-0 break-words">{item.title ?? item.id}</span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          ) : null}
        </div>
        {create.error ? <p className="text-sm text-[var(--color-danger)]">{create.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={!valid || create.isPending}>{create.isPending ? "Saving..." : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
