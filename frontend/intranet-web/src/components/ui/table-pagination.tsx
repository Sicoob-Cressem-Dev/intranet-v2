"use client";

import { FaChevronLeft, FaChevronRight } from "react-icons/fa";

type TablePaginationProps = {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  disabled?: boolean;
  itemLabel?: string;
};

export function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  disabled = false,
  itemLabel = "registros",
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const first = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const last = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-slate-500">
          Mostrando <strong className="text-slate-700">{first}</strong> até{" "}
          <strong className="text-slate-700">{last}</strong> de{" "}
          <strong className="text-slate-700">{totalItems}</strong> {itemLabel}
        </p>

        <select
          aria-label="Registros por página"
          value={pageSize}
          disabled={disabled}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          {[10, 20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} por página
            </option>
          ))}
        </select>
      </div>

      <nav aria-label="Paginação" className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="inline-flex h-10 items-center gap-2 rounded-2xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <FaChevronLeft /> Anterior
        </button>

        <span className="rounded-2xl bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
          Página {currentPage} de {totalPages}
        </span>

        <button
          type="button"
          disabled={disabled || currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="inline-flex h-10 items-center gap-2 rounded-2xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Próxima <FaChevronRight />
        </button>
      </nav>
    </div>
  );
}
