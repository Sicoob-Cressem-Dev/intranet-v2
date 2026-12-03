
import { SidebarGroup } from "./sidebar-group";
import type { MenuSection } from "./sidebar.types";

interface SidebarSectionProps {
  section: MenuSection;
  isOpen: boolean;
  openGroups: ReadonlySet<string>;
  activeHref: string | null;
  availableRoutes: ReadonlySet<string>;
  onToggleGroup: (key: string) => void;
  onNavigate: () => void;
}

export function SidebarSection({
  section,
  isOpen,
  openGroups,
  activeHref,
  availableRoutes,
  onToggleGroup,
  onNavigate,
}: SidebarSectionProps) {
  return (
    <section aria-label={section.label}>
      {isOpen && (
        <h2 className="mb-2 px-3 text-xs font-bold tracking-[0.08em] text-slate-200/90">
          {section.label.toUpperCase()}
        </h2>
      )}

      <div className="space-y-1.5">
        {section.groups.map((group) => (
          <SidebarGroup
            key={group.key}
            group={group}
            isOpen={isOpen}
            expanded={openGroups.has(group.key)}
            activeHref={activeHref}
            availableRoutes={availableRoutes}
            onToggle={onToggleGroup}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </section>
  );
}
