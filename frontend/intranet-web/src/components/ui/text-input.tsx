import type { ComponentPropsWithoutRef } from "react";

export function TextInput({
  label,
  className = "",
  ...props
}: ComponentPropsWithoutRef<"input"> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      <input
        {...props}
        className={`h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 ${className}`}
      />
    </label>
  );
}
