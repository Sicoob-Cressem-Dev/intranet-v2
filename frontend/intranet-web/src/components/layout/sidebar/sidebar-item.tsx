
import Link from "next/link";
import type { IconType } from "react-icons";

interface SidebarItemProps {
  label: string;
  href: string;
  active: boolean;
  onNavigate: () => void;
  icon?: IconType;
  isOpen?: boolean;
  available: boolean;
}

export function SidebarItem({
  label,
  href,
  active,
  onNavigate,
  icon: Icon,
  isOpen = true,
  available,
}: SidebarItemProps) {
  const primary = Boolean(Icon);

  const className = [
    primary
      ? "group flex items-center gap-3 rounded-2xl transition-all duration-200"
      : "flex items-center gap-3 rounded-xl text-sm transition-all duration-200",

    primary
      ? isOpen
        ? "px-4 py-3"
        : "justify-center px-3 py-3"
      : "px-3 py-2.5",

    active
      ? "bg-[#0A6DFF1A] text-white"
      : "text-slate-300 hover:bg-white/5 hover:text-white",

    active && primary
      ? "shadow-[inset_0_0_0_1px_rgba(10,109,255,0.35)]"
      : "",

    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400",

    !available ? "cursor-not-allowed opacity-50" : "",
  ].join(" ");

  const content = (
    <>
      {Icon ? (
        <Icon
          className="shrink-0 text-[20px]"
          aria-hidden="true"
        />
      ) : (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            active
              ? "bg-cyan-400"
              : "bg-slate-400/70"
          }`}
        />
      )}

      {(!primary || isOpen) && (
        <span
          className={
            primary
              ? "flex-1 text-left font-medium"
              : "leading-5"
          }
        >
          {label}
        </span>
      )}
    </>
  );

  if (!available) {
    return (
      <span
        className={className}
        aria-disabled="true"
        aria-label={`${label} — em desenvolvimento`}
        title={`${label} — em desenvolvimento`}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={className}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      title={!isOpen ? label : undefined}
    >
      {content}
    </Link>
  );
}
