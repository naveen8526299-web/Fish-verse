"use client";

import { useEffect, useState } from "react";
import { Search, Download, ChevronLeft, ChevronRight, ArrowUpDown, Inbox } from "lucide-react";

export interface TableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  className?: string;
  render: (row: T) => React.ReactNode;
}

export function AdminDataTable<T extends { id?: string }>({
  columns,
  rows,
  loading = false,
  total,
  page = 1,
  limit = 20,
  onPageChange,
  searchPlaceholder = "Search...",
  onSearchChange,
  sortBy,
  sortDir,
  onSortChange,
  filters,
  onExportCsv,
  canExport = true,
  emptyMessage = "No matching records found.",
}: {
  columns: TableColumn<T>[];
  rows: T[];
  loading?: boolean;
  total?: number;
  page?: number;
  limit?: number;
  onPageChange?: (p: number) => void;
  searchPlaceholder?: string;
  onSearchChange?: (q: string) => void;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  onSortChange?: (key: string) => void;
  filters?: React.ReactNode;
  onExportCsv?: () => void;
  canExport?: boolean;
  emptyMessage?: string;
}) {
  const [rawSearch, setRawSearch] = useState("");

  useEffect(() => {
    if (!onSearchChange) return;
    const t = setTimeout(() => onSearchChange(rawSearch), 280);
    return () => clearTimeout(t);
  }, [rawSearch, onSearchChange]);

  const totalItems = total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  return (
    <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-hidden">
      {/* Toolbar */}
      {(onSearchChange || filters || (onExportCsv && canExport)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            {onSearchChange && (
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={rawSearch}
                  onChange={(e) => setRawSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full min-h-[42px] rounded-xl bg-[#061526] pl-9 pr-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>
            )}
            {filters}
          </div>
          {onExportCsv && canExport && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/15 cursor-pointer shrink-0"
            >
              <Download className="h-4 w-4 text-cyan-300" />
              Export CSV
            </button>
          )}
        </div>
      )}

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-[#061526]/60 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3 whitespace-nowrap ${col.className || ""}`}>
                  {col.sortable && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => onSortChange(col.key)}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown
                        className={`h-3 w-3 ${sortBy === col.key ? "text-cyan-300" : "text-slate-500"}`}
                      />
                      {sortBy === col.key && <span className="sr-only">{sortDir}</span>}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3.5">
                      <div className="h-4 w-24 rounded bg-white/10" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <Inbox className="h-7 w-7 opacity-60" />
                    <p className="text-sm font-medium">{emptyMessage}</p>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={row.id ?? idx} className="hover:bg-white/[0.03] transition-colors">
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 align-middle ${c.className || ""}`}>
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {onPageChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-xs text-slate-400">
          <span>
            Showing {rows.length === 0 ? 0 : (page - 1) * limit + 1}–
            {Math.min(page * limit, totalItems)} of {totalItems}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Previous page"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-white">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Next page"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
