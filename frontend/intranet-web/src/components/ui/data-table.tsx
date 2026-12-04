import type { ReactNode, Key } from "react";
import { EmptyState } from "./empty-state";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
  className?: string;
};

type DataTableProps<T> = {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (item: T) => Key;
  loading?: boolean;
  emptyMessage?: string;
};

export function DataTable<T>({
  data,
  columns,
  getRowKey,
  loading = false,
  emptyMessage = "Nenhum registro encontrado.",
}: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-separate border-spacing-y-3">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="px-4 py-2 text-left text-xs font-bold uppercase tracking-wide text-slate-400"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading || data.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState
                  title={loading ? "Carregando registros..." : emptyMessage}
                />
              </td>
            </tr>
          ) : (
            data.map((item) => (
              <tr
                key={getRowKey(item)}
                className="bg-slate-50 transition hover:bg-slate-100"
              >
                {columns.map((column, index) => (
                  <td
                    key={column.key}
                    className={`px-4 py-4 text-sm text-slate-600 ${index === 0 ? "rounded-l-2xl" : ""} ${index === columns.length - 1 ? "rounded-r-2xl" : ""} ${column.className ?? ""}`}
                  >
                    {column.render(item)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
