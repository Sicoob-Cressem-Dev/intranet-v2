import type { ReactNode } from "react";

export function SectionCard({
  title,
  description,
  actions,
  headerContent,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  headerContent?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-100">
      <div className="border-b border-slate-100 bg-linear-to-r from-primary/8 via-white to-third/10 px-6 py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            )}
          </div>
          {actions}
        </div>
        {headerContent}
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}
