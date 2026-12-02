import type { ReactNode } from "react";
import { Button } from "./button";

export function FilterPanel({
  title = "Filtros avançados",
  description,
  onClear,
  children,
}: {
  title?: string;
  description?: string;
  onClear?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-800">{title}</h3>
          {description && (
            <p className="text-sm text-slate-500">{description}</p>
          )}
        </div>
        {onClear && (
          <Button variant="outline" onClick={onClear}>
            Limpar filtros
          </Button>
        )}
      </div>
      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-3">
        {children}
      </div>
    </div>
  );
}
