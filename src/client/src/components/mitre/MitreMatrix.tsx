import { useMitreMatrixData } from "@/hooks/use-graph";
import { useScopeStore } from "@/stores/scope-store";
import { TacticColumn } from "./TacticColumn";
import { MatrixToolbar } from "./MatrixToolbar";
import { TechniqueInspector } from "./TechniqueInspector";
import { useState } from "react";
import { QueryState } from "@/components/shared/QueryState";
import type { MitreTechnique } from "@shared/graph-types";

export function MitreMatrix() {
  const incidentId = useScopeStore((s) => s.selectedIncidentId);
  const { data, isLoading, isError, error, refetch } = useMitreMatrixData();
  const [selectedTechnique, setSelectedTechnique] = useState<MitreTechnique | null>(null);
  const [onlyEvidence, setOnlyEvidence] = useState(false);

  if (!incidentId) {
    return <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">Select an incident to view MITRE matrix.</p>;
  }

  if (isLoading || isError) {
    return <QueryState isLoading={isLoading} isError={isError} error={error} onRetry={() => void refetch()}>{null}</QueryState>;
  }

  const tactics = data?.tactics ?? [];
  const techniques = data?.techniques ?? [];

  return (
    <div>
      <MatrixToolbar onlyEvidence={onlyEvidence} onOnlyEvidenceChange={setOnlyEvidence} />
      {tactics.length === 0 || techniques.length === 0 ? (
        <div className="mt-3 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-muted)]">
          No MITRE ATT&CK mappings yet. Attach ATT&CK tags to findings, timeline events, or queries to populate the matrix.
        </div>
      ) : null}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-4">
        {tactics
          .sort((a, b) => a.order - b.order)
          .map((tactic) => (
            <TacticColumn
              key={tactic.id}
              tactic={tactic}
              techniques={techniques.filter((t) => t.tacticId === tactic.id && (!onlyEvidence || t.counts.total > 0))}
              selectedTechniqueId={selectedTechnique?.id}
              onSelectTechnique={setSelectedTechnique}
            />
          ))}
      </div>
      {selectedTechnique && (
        <TechniqueInspector
          technique={selectedTechnique}
          onClose={() => setSelectedTechnique(null)}
        />
      )}
    </div>
  );
}
