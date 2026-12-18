import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Spinner } from "@/components/ui/Spinner";
import { DataTable } from "@/components/data-table/DataTable";
import { EntityModal } from "@/components/entity-modal/EntityModal";
import { Button } from "@/components/ui/Button";
import { ScopeGate } from "@/components/shared/ScopeGate";
import { useResponseActions } from "@/hooks/use-entities";
import { useIncidents } from "@/hooks/use-incidents";
import { usePermissions } from "@/hooks/use-auth";
import { useScopeStore } from "@/stores/scope-store";
import { TABLE_DEFINITIONS } from "@/config/table-definitions";
import { getEntityDefinitions, INCIDENT_MILESTONE_FIELDS, OPTION_SETS } from "@/config/entity-definitions";
import { cn, formatDateTime } from "@/lib/utils";
import type { IncidentItem } from "@/lib/api";

const tableDef = TABLE_DEFINITIONS.responseActions;

// The milestone each phase is reached at, shown under the phase in the stepper.
const PHASE_MILESTONE: Record<string, keyof IncidentItem> = {
  open: "detectedAt",
  contained: "containedAt",
  eradicated: "eradicatedAt",
  recovered: "recoveredAt",
  closed: "closedAt",
};

export default function ResponsePage() {
  const incidentId = useScopeStore((s) => s.selectedIncidentId);
  const { data: incidentsData } = useIncidents();
  const { data, isLoading } = useResponseActions();
  const { canAccessEntity } = usePermissions();
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ kind: "action" | "incident"; item: Record<string, unknown> | null } | null>(null);
  const definitions = getEntityDefinitions(() => useScopeStore.getState());
  const incident = incidentsData?.incidents.find((item) => item.id === incidentId);
  const actions = (data?.responseActions ?? []) as unknown as Record<string, unknown>[];

  if (!incidentId) {
    return <ScopeGate required="incident" />;
  }

  return (
    <div className="space-y-6">
      {incident ? (
        <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Response phase</h2>
              <p className="text-sm text-[var(--color-text-muted)]">
                Detection, containment, eradication, recovery and post-incident review for {incident.name}.
              </p>
            </div>
            {canAccessEntity("incident", "update") ? (
              <Button variant="outline" onClick={() => setModal({ kind: "incident", item: incident as unknown as Record<string, unknown> })}>
                Update phase and milestones
              </Button>
            ) : null}
          </div>
          <PhaseStepper incident={incident} />
          <MilestoneMetrics incident={incident} />
          <div className="mt-4">
            <h3 className="mb-1 text-sm font-medium">Lessons learned</h3>
            <p className="whitespace-pre-wrap text-sm text-[var(--color-text-muted)]">
              {incident.lessonsLearned || "Not written yet. Record what to change (detections, hardening, process) before closing the incident."}
            </p>
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">{tableDef.title} log</h2>
            <p className="text-sm text-[var(--color-text-muted)]">{tableDef.subtitle}</p>
          </div>
          {canAccessEntity("response_action", "create") ? (
            <Button onClick={() => setModal({ kind: "action", item: null })}>{tableDef.createLabel}</Button>
          ) : null}
        </div>
        {isLoading ? (
          <Spinner />
        ) : (
          <DataTable
            columns={tableDef.columns}
            data={actions}
            emptyLabel={tableDef.emptyLabel}
            onRowClick={(row) => setModal({ kind: "action", item: row })}
          />
        )}
      </section>

      <EntityModal
        open={modal !== null}
        onOpenChange={(open) => { if (!open) setModal(null); }}
        definition={modal?.kind === "incident" ? definitions.incident : definitions.response_action}
        item={modal?.item ?? null}
        mode={modal?.item ? "edit" : "create"}
        onSuccess={() => { if (modal?.kind === "incident") void qc.invalidateQueries({ queryKey: ["cases"] }); }}
      />
    </div>
  );
}

function PhaseStepper({ incident }: { incident: IncidentItem }) {
  const phases = OPTION_SETS.incidentStatus;
  const currentIndex = phases.indexOf(incident.status as (typeof phases)[number]);
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Incident response phases">
      {phases.map((phase, index) => {
        const reached = index <= currentIndex;
        const time = incident[PHASE_MILESTONE[phase]] as string | null | undefined;
        return (
          <li
            key={phase}
            aria-current={index === currentIndex ? "step" : undefined}
            className={cn(
              "rounded-[var(--radius-sm)] border px-3 py-2",
              reached ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]/40" : "border-[var(--color-border)]",
              index === currentIndex && "ring-2 ring-[var(--color-primary)]"
            )}
          >
            <div className="text-sm font-medium capitalize">{phase}</div>
            <div className="text-xs text-[var(--color-text-muted)]">{time ? formatDateTime(time) : "—"}</div>
          </li>
        );
      })}
    </ol>
  );
}

function MilestoneMetrics({ incident }: { incident: IncidentItem }) {
  const detected = toTime(incident.detectedAt);
  const metrics = INCIDENT_MILESTONE_FIELDS.filter(({ name }) => name !== "detectedAt" && name !== "reportedAt").map(({ name, label }) => {
    const end = toTime(incident[name]);
    return { label: `Detected → ${label.toLowerCase()}`, value: detected !== null && end !== null ? formatDuration(end - detected) : "—" };
  });
  return (
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {metrics.map((metric) => (
        <div key={metric.label} className="rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] px-3 py-2">
          <dt className="text-xs text-[var(--color-text-muted)]">{metric.label}</dt>
          <dd className="text-sm font-medium">{metric.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function toTime(value: unknown) {
  if (!value) return null;
  const time = new Date(String(value)).getTime();
  return Number.isNaN(time) ? null : time;
}

export function formatDuration(ms: number) {
  if (ms < 0) return "check times";
  const minutes = Math.round(ms / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  return [days ? `${days}d` : "", hours ? `${hours}h` : "", `${rest}m`].filter(Boolean).join(" ");
}
