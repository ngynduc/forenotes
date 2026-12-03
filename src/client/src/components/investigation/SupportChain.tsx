import { useQuery } from "@tanstack/react-query";
import { api, type InvestigationRecord } from "@/lib/api";
import { RecordView } from "./RecordView";

function useSupportRecords(caseId: string, collection: "observations" | "evidence", enabled: boolean) {
  return useQuery({
    queryKey: ["investigation", caseId, "support", collection],
    // shortcut: newest 100 per case (API maximum); fetch by ID once a case holds more.
    queryFn: () => api.listInvestigationRecords(caseId, collection, { limit: "100" }),
    enabled
  });
}

/** Observations and evidence behind a record, so a reviewer can verify it in place. */
export function SupportChain({ record, caseId }: { record: InvestigationRecord; caseId: string }) {
  const observations = useSupportRecords(caseId, "observations", Boolean(record.observationIds?.length));
  const evidence = useSupportRecords(caseId, "evidence", Boolean(record.observationIds?.length || record.evidenceIds?.length));

  function renderList(label: string, ids: string[] | undefined, query: typeof evidence) {
    if (!ids?.length) return null;
    return (
      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{label} ({ids.length})</h4>
        {query.error ? <p className="text-xs text-[var(--color-danger)]">{query.error.message}</p> : null}
        {ids.map((id) => {
          const item = query.data?.items.find((candidate) => candidate.id === id);
          if (!item) return <p key={id} className="font-mono text-xs">{id} {query.isLoading ? "(loading…)" : "(not loaded)"}</p>;
          return (
            <details key={id} className="rounded border border-[var(--color-border)] p-2">
              <summary className="cursor-pointer text-sm font-medium">{item.title ?? id}</summary>
              <div className="mt-2 space-y-3">
                <RecordView record={item} />
                {renderList("Evidence", item.evidenceIds, evidence)}
              </div>
            </details>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {renderList("Observations", record.observationIds, observations)}
      {renderList("Evidence", record.evidenceIds, evidence)}
    </>
  );
}
