import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "./badge";

export interface AccessCardProps {
  href: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  badge?: string;
  footer?: ReactNode;
}

export function AccessCard({
  href,
  title,
  description,
  icon,
  badge,
  footer,
}: AccessCardProps) {
  return (
    <Link
      href={href}
      className="group flex h-full min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex items-start justify-between gap-2">
        {icon && (
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-[#007f73] [&>svg]:size-5"
          >
            {icon}
          </span>
        )}
        {badge && <Badge>{badge}</Badge>}
      </div>
      <div className="flex-1">
        <p className="wrap-break-words font-semibold text-slate-900">{title}</p>
        {description && (
          <p className="mt-1 wrap-break-words text-sm text-slate-600">
            {description}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
        <span>{footer}</span>
        <ArrowRight
          aria-hidden="true"
          className="size-4 shrink-0 text-[#007f73]"
        />
      </div>
    </Link>
  );
}
