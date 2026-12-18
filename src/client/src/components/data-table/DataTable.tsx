import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import type { ColumnDef } from "@/config/table-definitions";

interface DataTableProps {
  columns: ColumnDef[];
  data: Record<string, unknown>[];
  emptyLabel?: string;
  onRowClick?: (row: Record<string, unknown>) => void;
  onRowDoubleClick?: (row: Record<string, unknown>, column: ColumnDef) => void;
  renderRowActions?: (row: Record<string, unknown>) => React.ReactNode;
  renderTopRows?: (columnCount: number) => ReactNode;
  renderCellContent?: (
    row: Record<string, unknown>,
    column: ColumnDef,
    defaultContent: ReactNode
  ) => ReactNode;
  selectedRowId?: string | null;
  /** Rows whose read-only preview is shown under them. */
  expandedRowIds?: ReadonlySet<string>;
  renderExpandedRow?: (row: Record<string, unknown>, columnCount: number) => ReactNode;
  /** Text shown on hover over editable cells (for example how to start editing). */
  editableCellTitle?: string;
  searchable?: boolean;
  pageSize?: number;
}

export function DataTable({
  columns,
  data,
  emptyLabel = "No data available.",
  onRowClick,
  onRowDoubleClick,
  renderRowActions,
  renderTopRows,
  renderCellContent,
  selectedRowId,
  expandedRowIds,
  renderExpandedRow,
  editableCellTitle,
  searchable = true,
  pageSize = 25,
}: DataTableProps) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(pageSize);

  const filtered = useMemo(() => {
    if (!search.trim()) return data;
    const q = search.toLowerCase();
    return data.filter((row) =>
      columns.some((col) => String(row[col.key] ?? "").toLowerCase().includes(q))
    );
  }, [data, search, columns]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const av = String(a[sortKey] ?? "");
      const bv = String(b[sortKey] ?? "");
      const cmp = av.localeCompare(bv, undefined, { numeric: true });
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  const columnCount = columns.length + (renderRowActions ? 1 : 0);
  const topRows = renderTopRows?.(columnCount);
  const hasTableRows = paged.length > 0 || Boolean(topRows);

  useEffect(() => {
    setRowsPerPage(pageSize);
  }, [pageSize]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  function toggleSort(col: ColumnDef) {
    if (sortKey === col.sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(col.sortKey);
      setSortDir("asc");
    }
  }

  return (
    <div>
      {searchable && (
        <div className="mb-3">
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
        </div>
      )}

      {!hasTableRows ? (
        <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">{emptyLabel}</p>
      ) : (
        <div className="max-h-[70vh] overflow-auto rounded-[var(--radius-sm)] border border-[var(--color-border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={col.sortKey && sortKey === col.sortKey ? (sortDir === "asc" ? "ascending" : "descending") : col.sortKey ? "none" : undefined}
                    className="sticky top-0 z-10 bg-[var(--color-surface-muted)] px-3 py-2 text-left font-medium text-[var(--color-text-muted)]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col)}
                      className="rounded-sm hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    >
                      {col.label}
                      {sortKey === col.sortKey && (
                        <span className="ml-1" aria-hidden="true">{sortDir === "asc" ? "↑" : "↓"}</span>
                      )}
                    </button>
                  </th>
                ))}
                {renderRowActions && <th className="sticky top-0 z-10 bg-[var(--color-surface-muted)] px-3 py-2 text-right font-medium text-[var(--color-text-muted)]">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {topRows}
              {paged.map((row, i) => {
                const rowId = String(row.id ?? i);
                const expanded = Boolean(renderExpandedRow && expandedRowIds?.has(rowId));
                return (
                <Fragment key={rowId}>
                <tr
                  className={cn(
                    "border-b border-[var(--color-border)] last:border-0",
                    onRowClick && "cursor-pointer hover:bg-[var(--color-surface-muted)]",
                    selectedRowId && String(row.id ?? "") === selectedRowId && "bg-[var(--color-primary-soft)]/40",
                    expanded && "border-b-0 bg-[var(--color-surface-muted)]"
                  )}
                  aria-expanded={renderExpandedRow ? expanded : undefined}
                  onClick={(event) => {
                    // The second click of a double-click belongs to the double-click (inline edit).
                    if (event.detail > 1) return;
                    onRowClick?.(row);
                  }}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={onRowClick ? (event) => {
                    if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      onRowClick(row);
                    }
                  } : undefined}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "max-w-[32ch] truncate px-3 py-2",
                        col.title && "font-medium",
                        col.editable && onRowDoubleClick && "cursor-text hover:bg-[var(--color-surface-subtle)]"
                      )}
                      title={col.editable && onRowDoubleClick && editableCellTitle
                        ? editableCellTitle
                        : typeof row[col.key] === "string" ? String(row[col.key]) : undefined}
                      onDoubleClick={() => col.editable && onRowDoubleClick?.(row, col)}
                    >
                      {renderCellContent?.(row, col, renderCell(col, row)) ?? renderCell(col, row)}
                    </td>
                  ))}
                  {renderRowActions && (
                    <td className="px-3 py-2 text-right" onClick={(event) => event.stopPropagation()}>
                      <div className="flex justify-end gap-2">{renderRowActions(row)}</div>
                    </td>
                  )}
                </tr>
                {expanded ? (
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                    <td colSpan={columnCount} className="px-3 pb-3 pt-0">
                      {renderExpandedRow!(row, columnCount)}
                    </td>
                  </tr>
                ) : null}
                </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {sorted.length > 0 && (
        <div className="mt-3 flex flex-col gap-3 text-sm text-[var(--color-text-muted)] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {(currentPage - 1) * rowsPerPage + 1}–{Math.min(currentPage * rowsPerPage, sorted.length)} of{" "}
              {sorted.length}
            </span>
            <label className="flex items-center gap-2">
              <span>Rows</span>
              <select
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[var(--color-text)]"
                value={rowsPerPage}
                onChange={(event) => {
                  setRowsPerPage(Number(event.target.value));
                  setPage(1);
                }}
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Page {currentPage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage(1)}
            >
              First
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(totalPages)}
            >
              Last
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function renderCell(col: ColumnDef, row: Record<string, unknown>) {
  const raw = row[col.key];
  if (col.format) return <>{col.format(raw, row)}</>;
  if (col.badge && raw) {
    return <StatusBadge value={String(raw)} />;
  }
  return <>{raw != null ? String(raw) : "—"}</>;
}
