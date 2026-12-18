import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useScopeStore } from "@/stores/scope-store";

export type InvestigationCollection = "runs" | "evidence" | "observations" | "hypotheses" | "findings" | "actions";

export function useInvestigationRecords(collection: InvestigationCollection, runId?: string) {
  const caseId = useScopeStore((state) => state.selectedCaseId);
  const incidentId = useScopeStore((state) => state.selectedIncidentId);
  return useQuery({
    queryKey: ["investigation", caseId, incidentId, runId, collection],
    queryFn: () => api.listInvestigationRecords(caseId, collection, { incidentId: incidentId || undefined, runId: runId || undefined }),
    enabled: Boolean(caseId)
  });
}

export function useUpdateInvestigationRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ collection, recordId, data }: {
      collection: "evidence" | "observations" | "hypotheses";
      recordId: string;
      data: Record<string, unknown>;
    }) => api.updateInvestigationRecord(collection, recordId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investigation"] })
  });
}

export function useMcpTokens() {
  return useQuery({ queryKey: ["mcp-tokens"], queryFn: api.listMcpTokens });
}

export function useCreateMcpToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.createMcpToken,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mcp-tokens"] })
  });
}

export function useRevokeMcpToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.revokeMcpToken,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mcp-tokens"] })
  });
}

/** Analysts record evidence, observations and hypotheses by hand (through their manual run). */
export function useCreateInvestigationRecord() {
  const queryClient = useQueryClient();
  const caseId = useScopeStore((state) => state.selectedCaseId);
  return useMutation({
    mutationFn: ({ collection, data }: { collection: "evidence" | "observations" | "hypotheses"; data: Record<string, unknown> }) =>
      api.createInvestigationRecord(caseId, collection, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investigation"] })
  });
}

export function useFindingObservations(findingId?: string | null) {
  const incidentId = useScopeStore((state) => state.selectedIncidentId);
  return useQuery({
    queryKey: ["incidents", incidentId, "finding-observations", findingId],
    queryFn: () => api.getFindingObservations(incidentId, findingId!),
    enabled: Boolean(incidentId && findingId)
  });
}

export function useSetFindingObservations() {
  const queryClient = useQueryClient();
  const incidentId = useScopeStore((state) => state.selectedIncidentId);
  return useMutation({
    mutationFn: ({ findingId, observationIds }: { findingId: string; observationIds: string[] }) =>
      api.setFindingObservations(incidentId, findingId, observationIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["incidents", incidentId] });
      void queryClient.invalidateQueries({ queryKey: ["investigation"] });
    }
  });
}
