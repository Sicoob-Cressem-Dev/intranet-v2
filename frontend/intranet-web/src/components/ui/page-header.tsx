import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type PageHeaderProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  backHref?: string;
  actions?: ReactNode;
};

export function PageHeader({
  title,
  description,
  icon,
  backHref,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {backHref && (
          <Link
            href={backHref}
            className="mb-4 inline-flex flex-row items-center gap-2 text-lg font-semibold text-gray-700 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft
              size={25}
              className="shrink-0"
              aria-hidden="true"
            />
            <span>Voltar</span>
          </Link>
        )}

        <div className="flex items-center gap-3">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#C7D300] bg-[#C7D300] text-emerald-700">
              {icon}
            </div>
          )}

          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold text-gray-900">
              {title}
            </h1>

            {description && (
              <p className="mt-1 text-sm text-gray-600">
                {description}
              </p>
            )}
          </div>
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-3">
          {actions}
        </div>
      )}
    </header>
  );
}