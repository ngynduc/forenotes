import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type TaskItem } from "@/lib/api";
import { useUIStore } from "@/stores/ui-store";
import { useScopeStore } from "@/stores/scope-store";

export function useTasks() {
  const id = useScopeStore((s) => s.selectedIncidentId);
  return useQuery({
    queryKey: ["incidents", id, "tasks"],
    queryFn: () => api.listTasks(id!),
    enabled: !!id,
  });
}

export function useCreateTask() {
  const id = useScopeStore((s) => s.selectedIncidentId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof api.createTask>[1]) => api.createTask(id!, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["incidents", id] }),
  });
}

export function useUpdateTask() {
  const id = useScopeStore((s) => s.selectedIncidentId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, data }: { taskId: string; data: Record<string, unknown> }) =>
      api.updateTask(id!, taskId, data as any),
    // Status moves (kanban) show immediately and roll back with a message if the server rejects them.
    onMutate: async ({ taskId, data }) => {
      const key = ["incidents", id, "tasks"];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<{ tasks: TaskItem[] }>(key);
      if (previous && typeof data.status === "string") {
        qc.setQueryData(key, { ...previous, tasks: previous.tasks.map((task) => (task.id === taskId ? { ...task, status: data.status as string } : task)) });
      }
      return { previous, key };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) qc.setQueryData(context.key, context.previous);
      useUIStore.getState().setFlash({ kind: "error", message: `Could not update task: ${error instanceof Error ? error.message : "request failed"}` });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["incidents", id] }),
  });
}

export function useDeleteTask() {
  const id = useScopeStore((s) => s.selectedIncidentId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => api.deleteTask(id!, taskId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["incidents", id] }),
  });
}
