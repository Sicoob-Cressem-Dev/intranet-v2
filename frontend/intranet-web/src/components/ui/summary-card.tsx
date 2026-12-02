import type { ReactNode } from "react";

type SummaryCardProps = {
  title: string;
  value: string | number;
  icon?: ReactNode;
  description?: string;
};

export function SummaryCard({
  title,
  value,
  icon,
  description,
}: SummaryCardProps) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {typeof value === "number" ? value.toLocaleString("pt-BR") : value}
          </p>
          {description && (
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          )}
        </div>
        {icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#00AE9D]/10 text-[#007f73]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
