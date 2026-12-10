import type { ComponentPropsWithoutRef } from "react";

export function ReembolsoTextArea({
  label,
  ...props
}: ComponentPropsWithoutRef<"textarea"> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-semibold text-slate-600">
        {label}
      </span>
      <textarea
        {...props}
        className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:opacity-60"
      />
    </label>
  );
}
