
import { useId } from "react";

import {
  ChevronDown,
  ChevronRight,
} from "lucide-react";

import { SidebarItem } from "./sidebar-item";
import type { MenuGroup } from "./sidebar.types";

interface SidebarGroupProps {
  group: MenuGroup;
  isOpen: boolean;
  expanded: boolean;
  activeHref: string | null;
  availableRoutes: ReadonlySet<string>;
  onToggle: (key: string) => void;
  onNavigate: () => void;
}

export function SidebarGroup({
  group,
  isOpen,
  expanded,
  activeHref,
  availableRoutes,
  onToggle,
  onNavigate,
}: SidebarGroupProps) {
  const panelId = useId();
  const GroupIcon = group.icon;

  const active = group.children.some(
    (item) => item.href === activeHref,
  );

  const showChildren = isOpen && expanded;

  const buttonClassName = [
    "group flex w-full items-center rounded-2xl transition-all duration-200",

    isOpen
      ? "gap-3 px-4 py-3"
      : "justify-center px-3 py-3",

    active || expanded
      ? "bg-[#0A6DFF14] text-white shadow-[inset_0_0_0_1px_rgba(10,109,255,0.28)]"
      : "text-slate-300 hover:bg-white/5 hover:text-white",

    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400",
  ].join(" ");

  return (
    <div>
      <button
        type="button"
        onClick={() => onToggle(group.key)}
        className={buttonClassName}
        aria-label={group.label}
        aria-expanded={showChildren}
        aria-controls={panelId}
        title={!isOpen ? group.label : undefined}
      >
        <GroupIcon
          className="shrink-0 text-[20px]"
          aria-hidden="true"
        />

        {isOpen && (
          <>
            <span className="flex-1 text-left font-medium">
              {group.label}
            </span>

            {expanded ? (
              <ChevronDown
                size={18}
                className="shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ChevronRight
                size={18}
                className="shrink-0"
                aria-hidden="true"
              />
            )}
          </>
        )}
      </button>

      <div
        id={panelId}
        hidden={!showChildren}
        className="ml-4 mt-1 border-l border-white/10 pl-3"
      >
        {showChildren && (
          <ul className="space-y-1.5">
            {group.children.map((item) => (
              <li key={item.href}>
                <SidebarItem
                  label={item.label}
                  href={item.href}
                  active={item.href === activeHref}
                  available={availableRoutes.has(item.href)}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
