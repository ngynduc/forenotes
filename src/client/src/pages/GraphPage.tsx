import { useScopeStore } from "@/stores/scope-store";
import { useUIStore } from "@/stores/ui-store";
import { RelationshipGraph } from "@/components/graph/RelationshipGraph";
import { GraphToolbar } from "@/components/graph/GraphToolbar";
import { MitreMatrix } from "@/components/mitre/MitreMatrix";
import { ScopeGate } from "@/components/shared/ScopeGate";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

export default function GraphPage() {
  const incidentId = useScopeStore((s) => s.selectedIncidentId);
  const graphView = useUIStore((s) => s.graphView);
  const setGraphView = useUIStore((s) => s.setGraphView);
  if (!incidentId) {
    return <ScopeGate required="incident" />;
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Relationship Graph</h2>
      </div>
      <div className="mb-3">
        <SegmentedControl
          ariaLabel="Graph view"
          value={graphView}
          onChange={setGraphView}
          options={[{ value: "relationship", label: "Relationship Graph" }, { value: "mitre", label: "MITRE Matrix" }]}
        />
      </div>
      {graphView === "relationship" ? (
        <>
          <div className="mb-3">
            <GraphToolbar />
          </div>
          <RelationshipGraph />
        </>
      ) : (
        <MitreMatrix />
      )}
    </div>
  );
}
