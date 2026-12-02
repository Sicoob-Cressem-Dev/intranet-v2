import type { ComponentPropsWithRef, ReactNode } from "react";

const variants = {
  primary:
    "bg-secondary text-white hover:bg-primary",

  secondary:
    "bg-primary text-white hover:bg-fourth",

  outline:
    "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-primary",

  danger:
    "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",

  success:
    "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",

  info:
    "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",

  ghost:
    "text-slate-600 hover:bg-slate-100 hover:text-primary",
} as const;

const sizes = {
  sm: "h-9 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
} as const;

const iconSizes = {
  sm: "size-9",
  md: "size-10",
  lg: "size-11",
} as const;

type ContentProps =
  | {
      iconOnly: true;
      icon: ReactNode;
      "aria-label": string;
      children?: never;
    }
  | {
      iconOnly?: false;
      icon?: ReactNode;
      children: ReactNode;
      "aria-label"?: string;
    };

export type ButtonProps = Omit<
  ComponentPropsWithRef<"button">,
  "children" | "aria-label"
> &
  ContentProps & {
    variant?: keyof typeof variants;
    size?: keyof typeof sizes;
    loading?: boolean;
    loadingText?: string;
    fullWidth?: boolean;
    iconPosition?: "left" | "right";
  };

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  icon,
  iconOnly = false,
  iconPosition = "left",
  loading = false,
  loadingText,
  fullWidth = false,
  disabled = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const visualIcon = loading ? (
    <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
  ) : (
    icon
  );

  const iconElement = visualIcon ? (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center [&>svg]:size-4"
    >
      {visualIcon}
    </span>
  ) : null;

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={[
        "inline-flex flex-row flex-nowrap shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-colors",

        "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",

        "disabled:cursor-not-allowed disabled:opacity-50",

        variants[variant],

        iconOnly ? iconSizes[size] : sizes[size],

        fullWidth && !iconOnly ? "w-full" : "",

        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="inline-flex flex-row flex-nowrap items-center justify-center gap-2 whitespace-nowrap">
        {(iconOnly || iconPosition === "left") &&
          iconElement}

        {!iconOnly && (
          <span>
            {loading && loadingText
              ? loadingText
              : children}
          </span>
        )}

        {!iconOnly &&
          iconPosition === "right" &&
          iconElement}
      </span>
    </button>
  );
}