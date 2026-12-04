import type { ReactNode } from "react";

const variants = {
  error: "border-red-200 bg-red-50 text-red-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  info: "border-blue-200 bg-blue-50 text-blue-700",
};

export function Alert({
  children,
  variant = "info",
}: {
  children: ReactNode;
  variant?: keyof typeof variants;
}) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`rounded-2xl border p-4 text-sm ${variants[variant]}`}
    >
      {children}
    </div>
  );
}
