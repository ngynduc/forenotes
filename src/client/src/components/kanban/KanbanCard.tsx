import { TASK_BOARD_COLUMNS } from "@/config/entity-definitions";
import { Badge } from "@/components/ui/Badge";
import { SeverityBadge, severityColor } from "@/components/shared/SeverityBadge";
import { formatDate, formatDateTime } from "@/lib/utils";
import { formatUtcTimestampForTitle } from "@/lib/timezone";
import type { TaskItem } from "@/lib/api";
import { cn } from "@/lib/utils";

interface KanbanCardProps {
  task: TaskItem;
  memberNames: Record<string, string>;
  onClick: () => void;
  onOpenNotes: () => void;
  onMove: (status: string) => void;
}

const STATUS_BORDER: Record<string, string> = {
  todo: "border-l-[var(--color-status-todo)]",
  open: "border-l-[var(--color-status-open)]",
  in_progress: "border-l-[var(--color-status-progress)]",
  blocked: "border-l-[var(--color-status-blocked)]",
  confirmed: "border-l-[var(--color-status-confirmed)]",
  done: "border-l-[var(--color-status-done)]",
  false_positive: "border-l-[var(--color-status-false-positive)]",
};

function getMemberName(memberNames: Record<string, string>, userId?: string) {
  if (!userId) return null;
  return memberNames[userId] ?? "Unknown member";
}

function compactDescription(description?: string) {
  if (!description) return null;
  return description.length > 140 ? `${description.slice(0, 140)}...` : description;
}

export function KanbanCard({ task, memberNames, onClick, onOpenNotes, onMove }: KanbanCardProps) {
  const assigneeName = getMemberName(memberNames, task.assigneeUserId);
  const ownerName = getMemberName(memberNames, task.ownerUserId);
  const dueAt = task.dueAt;
  const updatedAt = task.updatedAt;
  const description = compactDescription(task.description);

  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.setData("text/plain", task.id);
    e.dataTransfer.effectAllowed = "move";
  }

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={onClick}
      className={cn(
        "cursor-pointer rounded-[var(--radius-sm)] border border-[var(--color-border)] border-l-[3px] bg-[var(--color-surface)] p-3 shadow-sm transition-shadow hover:shadow-md",
        STATUS_BORDER[task.status] ?? "border-l-[var(--color-text-soft)]"
      )}
    >
      <div className="mb-1 flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onClick(); }}
          className="rounded-sm text-left text-sm font-medium leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          {task.title}
        </button>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: severityColor(task.priority) }} />
      </div>

      {description && (
        <p className="mb-3 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <SeverityBadge value={task.priority.replace("_", " ")} />
        {dueAt && <Badge variant="outline">Due {formatDate(dueAt)}</Badge>}
      </div>

      <div className="space-y-1 text-xs text-[var(--color-text-muted)]">
        {assigneeName && (
          <div>
            <span className="font-medium text-[var(--color-text)]">Assignee:</span> {assigneeName}
          </div>
        )}
        {ownerName && (
          <div>
            <span className="font-medium text-[var(--color-text)]">Owner:</span> {ownerName}
          </div>
        )}
        {updatedAt && (
          <div>
            <span className="font-medium text-[var(--color-text)]">Updated:</span>{" "}
            <span title={formatUtcTimestampForTitle(updatedAt)}>{formatDateTime(updatedAt)}</span>
          </div>
        )}
      </div>

      <button
        type="button"
        className="mt-3 rounded border border-[var(--color-border)] px-2 py-1 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        onClick={(event) => {
          event.stopPropagation();
          onOpenNotes();
        }}
      >
        Open Notes
      </button>
      <select
        aria-label={`Move task ${task.title} to`}
        value=""
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => { if (event.target.value) onMove(event.target.value); }}
        className="ml-2 mt-3 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <option value="">Move to…</option>
        {TASK_BOARD_COLUMNS.filter((column) => column.value !== task.status).map((column) => (
          <option key={column.value} value={column.value}>{column.label}</option>
        ))}
      </select>
    </div>
  );
}
