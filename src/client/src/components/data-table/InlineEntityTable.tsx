import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { DataTable } from "@/components/data-table/DataTable";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { ColumnDef } from "@/config/table-definitions";
import { cleanObject, cn, localDateTimeToIso, toLocalInputValue } from "@/lib/utils";

type InlineFieldType = "text" | "select" | "datetime-local";
type RowState = "view" | "editing" | "creating" | "saving" | "error";

export interface InlineTableField {
  key: string;
  label: string;
  type: InlineFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  defaultValue?: string;
}

/** A read-only field shown in a row's expanded preview. */
export interface PreviewField {
  key: string;
  label: string;
  format?: (value: unknown, row: Record<string, unknown>) => ReactNode;
  /** Long text: spans the whole preview and keeps line breaks. */
  wide?: boolean;
}

interface InlineEntityTableProps {
  columns: ColumnDef[];
  data: Record<string, unknown>[];
  emptyLabel?: string;
  fields: InlineTableField[];
  canCreate: boolean;
  canUpdate: boolean;
  createLabel: string;
  createRecord: (payload: Record<string, unknown>) => Promise<Record<string, unknown>>;
  updateRecord: (row: Record<string, unknown>, payload: Record<string, unknown>) => Promise<void>;
  onOpenDetails: (row: Record<string, unknown>) => void;
  onCreated?: (row: Record<string, unknown>) => void;
  /**
   * When given, a click on a row shows these fields under it (read-only) instead of opening the
   * detail dialog, so reading never turns into editing. Editing is explicit: double-click a cell
   * or press Edit.
   */
  previewFields?: PreviewField[];
}

export function InlineEntityTable({
  columns,
  data,
  emptyLabel,
  fields,
  canCreate,
  canUpdate,
  createLabel,
  createRecord,
  updateRecord,
  onOpenDetails,
  onCreated,
  previewFields,
}: InlineEntityTableProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [expandAll, setExpandAll] = useState(false);
  const visibleExpanded = useMemo(
    () => (expandAll ? new Set(data.map((row) => String(row.id ?? ""))) : expandedIds),
    [expandAll, expandedIds, data]
  );

  function toggleExpanded(row: Record<string, unknown>) {
    const rowId = String(row.id ?? "");
    if (expandAll) {
      // Leaving "expand all" by collapsing one row keeps the others open.
      setExpandAll(false);
      setExpandedIds(new Set(data.map((item) => String(item.id ?? "")).filter((id) => id !== rowId)));
      return;
    }
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  }

  const [creating, setCreating] = useState(false);
  const [createDraft, setCreateDraft] = useState(() => makeDefaultDraft(fields));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const editableKeys = useMemo(() => new Set(fields.map((field) => field.key)), [fields]);
  const createState: RowState = savingKey === "new" ? "saving" : error && creating ? "error" : creating ? "creating" : "view";
  const editingState: RowState = savingKey && savingKey !== "new" ? "saving" : error && editingId ? "error" : editingId ? "editing" : "view";
  const isCreateValid = validateDraft(fields, createDraft).length === 0;
  const isEditValid = validateDraft(fields, editDraft).length === 0;

  function beginCreate() {
    setCreateDraft(makeDefaultDraft(fields));
    setEditingId(null);
    setError(null);
    setCreating(true);
  }

  function cancelCreate() {
    setCreating(false);
    setCreateDraft(makeDefaultDraft(fields));
    setError(null);
  }

  function beginEdit(row: Record<string, unknown>) {
    // Double-clicking inside the row being edited (for example to select a word) keeps the draft.
    if (!canUpdate || savingKey || editingId === String(row.id ?? "")) return;
    setCreating(false);
    setEditingId(String(row.id ?? ""));
    setEditDraft(rowToDraft(fields, row));
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft({});
    setError(null);
  }

  async function saveCreate() {
    const validation = validateDraft(fields, createDraft);
    if (validation.length > 0) {
      setError(validation.join(" "));
      return;
    }

    setSavingKey("new");
    setError(null);
    try {
      const created = await createRecord(draftToPayload(fields, createDraft));
      setCreating(false);
      setCreateDraft(makeDefaultDraft(fields));
      onCreated?.(created);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSavingKey(null);
    }
  }

  async function saveEdit(row: Record<string, unknown>) {
    const validation = validateDraft(fields, editDraft);
    if (validation.length > 0) {
      setError(validation.join(" "));
      return;
    }

    setSavingKey(String(row.id ?? ""));
    setError(null);
    try {
      await updateRecord(row, draftToPayload(fields, editDraft));
      setEditingId(null);
      setEditDraft({});
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSavingKey(null);
    }
  }

  function handleKeyDown(event: KeyboardEvent, row?: Record<string, unknown>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (row) {
        void saveEdit(row);
      } else {
        void saveCreate();
      }
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (row) {
        cancelEdit();
      } else {
        cancelCreate();
      }
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--color-text-muted)]" data-row-state={creating ? createState : editingId ? editingState : "view"}>
          {previewFields ? `Click a row to read it${canUpdate ? "; double-click a cell or press Edit to change it" : ""}.` : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {previewFields && data.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={expandAll}
              onClick={() => { setExpandAll((value) => !value); setExpandedIds(new Set()); }}
            >
              {expandAll ? "Collapse all" : "Expand all"}
            </Button>
          ) : null}
          {canCreate ? (
            <Button type="button" size="sm" variant="outline" onClick={beginCreate} disabled={creating || Boolean(editingId) || Boolean(savingKey)}>
              {createLabel}
            </Button>
          ) : null}
        </div>
      </div>
      {editingId && error ? (
        <div className="mb-3 rounded-[var(--radius-sm)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 px-3 py-2 text-xs text-[var(--color-danger)]">
          {error}
        </div>
      ) : null}
      <DataTable
        columns={columns}
        data={data}
        emptyLabel={emptyLabel}
        onRowClick={(row) => {
          if (editingId === String(row.id ?? "")) return;
          if (previewFields) toggleExpanded(row);
          else onOpenDetails(row);
        }}
        onRowDoubleClick={canUpdate ? (row) => beginEdit(row) : undefined}
        editableCellTitle={canUpdate ? "Double-click to edit" : undefined}
        expandedRowIds={previewFields ? visibleExpanded : undefined}
        renderExpandedRow={previewFields ? (row) => <RowPreview row={row} fields={previewFields} /> : undefined}
        renderTopRows={(columnCount) =>
          creating ? (
            <InlineEditRow
              columns={columns}
              columnCount={columnCount}
              draft={createDraft}
              fields={fields}
              saving={savingKey === "new"}
              error={error}
              saveDisabled={!isCreateValid || savingKey === "new"}
              onChange={(key, value) => setCreateDraft((current) => ({ ...current, [key]: value }))}
              onCancel={cancelCreate}
              onKeyDown={(event) => handleKeyDown(event)}
              onSave={() => void saveCreate()}
            />
          ) : null
        }
        renderCellContent={(row, column, defaultContent) => {
          const rowId = String(row.id ?? "");
          if (editingId === rowId && editableKeys.has(column.key)) {
            const field = fields.find((item) => item.key === column.key);
            if (!field) return defaultContent;
            return (
              <InlineFieldInput
                field={field}
                value={editDraft[field.key] ?? ""}
                disabled={savingKey === rowId}
                onChange={(value) => setEditDraft((current) => ({ ...current, [field.key]: value }))}
                onKeyDown={(event) => handleKeyDown(event, row)}
              />
            );
          }

          return defaultContent;
        }}
        renderRowActions={(row) => {
          const rowId = String(row.id ?? "");
          if (editingId === rowId) {
            return (
              <>
                <Button type="button" size="sm" onClick={() => void saveEdit(row)} disabled={!isEditValid || savingKey === rowId}>
                  {savingKey === rowId ? "Saving..." : "Save"}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={cancelEdit} disabled={savingKey === rowId}>
                  Cancel
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => onOpenDetails(row)} disabled={savingKey === rowId}>
                  Details
                </Button>
              </>
            );
          }

          return (
            <>
              {canUpdate ? (
                <Button type="button" variant="outline" size="sm" onClick={() => beginEdit(row)} disabled={Boolean(savingKey) || creating}>
                  Edit
                </Button>
              ) : null}
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenDetails(row)}>
                Details
              </Button>
            </>
          );
        }}
      />
    </div>
  );
}

function RowPreview({ row, fields }: { row: Record<string, unknown>; fields: PreviewField[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm sm:grid-cols-3">
      {fields.map((field) => {
        const value = row[field.key];
        const content = field.format ? field.format(value, row) : value === null || value === undefined || value === "" ? null : String(value);
        return (
          <div key={field.key} className={cn("min-w-0", field.wide && "sm:col-span-3")}>
            <dt className="text-xs font-medium text-[var(--color-text-muted)]">{field.label}</dt>
            <dd className={cn("break-words", field.wide && "whitespace-pre-wrap")}>
              {content === null || content === undefined || content === "" ? <span className="text-[var(--color-text-muted)]">—</span> : content}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

interface InlineEditRowProps {
  columns: ColumnDef[];
  columnCount: number;
  draft: Record<string, string>;
  fields: InlineTableField[];
  saving: boolean;
  error: string | null;
  saveDisabled: boolean;
  onChange: (key: string, value: string) => void;
  onCancel: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onSave: () => void;
}

function InlineEditRow({
  columns,
  columnCount,
  draft,
  fields,
  saving,
  error,
  saveDisabled,
  onChange,
  onCancel,
  onKeyDown,
  onSave,
}: InlineEditRowProps) {
  return (
    <>
      <tr className="border-b border-[var(--color-border)] bg-[var(--color-primary-soft)]/30 align-top">
        {columns.map((column) => {
          const field = fields.find((item) => item.key === column.key);
          return (
            <td key={column.key} className="px-3 py-2">
              {field ? (
                <InlineFieldInput
                  field={field}
                  value={draft[field.key] ?? ""}
                  disabled={saving}
                  onChange={(value) => onChange(field.key, value)}
                  onKeyDown={onKeyDown}
                />
              ) : (
                <span className="text-[var(--color-text-muted)]">-</span>
              )}
            </td>
          );
        })}
        <td className="px-3 py-2 text-right">
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" onClick={onSave} disabled={saveDisabled}>
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
          </div>
        </td>
      </tr>
      {error ? (
        <tr className="border-b border-[var(--color-border)] bg-[var(--color-danger)]/5">
          <td colSpan={columnCount} className="px-3 py-2 text-xs text-[var(--color-danger)]">
            {error}
          </td>
        </tr>
      ) : null}
    </>
  );
}

interface InlineFieldInputProps {
  field: InlineTableField;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

function InlineFieldInput({ field, value, disabled, onChange, onKeyDown }: InlineFieldInputProps) {
  const commonClassName = cn("h-8 min-w-[8rem] text-sm", field.required && !value.trim() && "border-[var(--color-danger)]");

  if (field.type === "select") {
    return (
      <Select
        aria-label={field.label}
        value={value}
        disabled={disabled}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        className={commonClassName}
      >
        {(field.options ?? []).map((option) => (
          <option key={option || "empty"} value={option}>
            {option || "-"}
          </option>
        ))}
      </Select>
    );
  }

  return (
    <Input
      aria-label={field.label}
      type={field.type === "datetime-local" ? "datetime-local" : "text"}
      value={value}
      disabled={disabled}
      placeholder={field.placeholder}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={onKeyDown}
      className={commonClassName}
    />
  );
}

function makeDefaultDraft(fields: InlineTableField[]) {
  return fields.reduce<Record<string, string>>((draft, field) => {
    draft[field.key] = field.defaultValue ?? "";
    return draft;
  }, {});
}

function rowToDraft(fields: InlineTableField[], row: Record<string, unknown>) {
  return fields.reduce<Record<string, string>>((draft, field) => {
    const value = row[field.key];
    draft[field.key] = field.type === "datetime-local" ? toLocalInputValue(String(value ?? "")) : String(value ?? "");
    return draft;
  }, {});
}

export function validateDraft(fields: InlineTableField[], draft: Record<string, string>) {
  return fields
    .filter((field) => field.required && !String(draft[field.key] ?? "").trim())
    .map((field) => `${field.label} is required.`);
}

export function draftToPayload(fields: InlineTableField[], draft: Record<string, string>) {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const value = draft[field.key] ?? "";
    if (!value && !field.required) {
      continue;
    }
    payload[field.key] = field.type === "datetime-local" ? localDateTimeToIso(value) : value;
  }
  return cleanObject(payload);
}

function formatError(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }
  return "Unable to save inline changes.";
}
