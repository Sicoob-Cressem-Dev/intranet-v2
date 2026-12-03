
"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";

import {
  HOME_NAVIGATION,
  NAVIGATION_CONFIG,
  AVAILABLE_ROUTES,
} from "@/src/config/navigation.config";

import { useMe } from "@/src/hooks/use-me";

import { SidebarHeader } from "./sidebar-header";
import { SidebarItem } from "./sidebar-item";
import { SidebarSection } from "./sidebar-section";

import {
  filterMenuGroups,
  groupMenuBySection,
  getActiveMenuHref,
  getActiveGroupKeys,
} from "./sidebar.utils";

const EMPTY_GROUPS: readonly string[] = [];

interface GroupState {
  routeKey: string;
  keys: ReadonlySet<string>;
}

export function Sidebar() {
  const { me, isAuthenticated } = useMe();

  const pathname = usePathname() ?? "";

  const [isOpen, setIsOpen] = useState(true);

  const userGroups = isAuthenticated
    ? me?.grupos ?? EMPTY_GROUPS
    : EMPTY_GROUPS;

  const visibleGroups = useMemo(
    () =>
      filterMenuGroups(
        NAVIGATION_CONFIG,
        userGroups,
      ),
    [userGroups],
  );

  const sections = useMemo(
    () => groupMenuBySection(visibleGroups),
    [visibleGroups],
  );

  const activeHref = getActiveMenuHref(
    pathname,
    visibleGroups,
  );

  const activeKeys = getActiveGroupKeys(
    pathname,
    visibleGroups,
  );

  const routeKey = JSON.stringify([
    pathname,
    activeKeys,
  ]);

  const [groupState, setGroupState] =
    useState<GroupState>(() => ({
      routeKey,
      keys: new Set(activeKeys),
    }));

  const openGroups =
    groupState.routeKey === routeKey
      ? groupState.keys
      : new Set([
          ...groupState.keys,
          ...activeKeys,
        ]);

  if (groupState.routeKey !== routeKey) {
    setGroupState({
      routeKey,
      keys: openGroups,
    });
  }

  function toggleSidebar() {
    setIsOpen((previous) => !previous);
  }

  function closeSidebar() {
    setIsOpen(false);
  }

  function toggleGroup(key: string) {
    const keys = new Set(openGroups);

    if (!isOpen) {
      setIsOpen(true);
      keys.add(key);
    } else if (keys.has(key)) {
      keys.delete(key);
    } else {
      keys.add(key);
    }

    setGroupState({
      routeKey,
      keys,
    });
  }

  if (!isAuthenticated || !me) {
    return null;
  }

  return (
    <aside
      className={`${
        isOpen ? "w-[320px]" : "w-20"
      } sticky top-0 h-screen shrink-0 self-start overflow-hidden border-r border-white/10 bg-gray-900 text-white transition-all duration-300 motion-reduce:transition-none`}
    >
      <div className="flex h-full flex-col overflow-hidden">
        <SidebarHeader
          isOpen={isOpen}
          onToggle={toggleSidebar}
          onClose={closeSidebar}
        />

        <nav
          aria-label="Menu lateral"
          className={`min-h-0 flex-1 ${
            isOpen
              ? "overflow-y-auto overflow-x-hidden"
              : "overflow-hidden"
          }`}
        >
          <div
            className={
              isOpen ? "px-4 py-4" : "px-2 py-4"
            }
          >
            <div className="space-y-6">
              <div>
                {isOpen && (
                  <h2 className="mb-2 px-3 text-xs font-bold tracking-[0.08em] text-slate-200/90">
                    VISÃO GERAL
                  </h2>
                )}

                <SidebarItem
                  label={HOME_NAVIGATION.label}
                  href={HOME_NAVIGATION.href}
                  icon={HOME_NAVIGATION.icon}
                  isOpen={isOpen}
                  active={
                    pathname === HOME_NAVIGATION.href
                  }
                  available={AVAILABLE_ROUTES.has(
                    HOME_NAVIGATION.href,
                  )}
                  onNavigate={closeSidebar}
                />
              </div>

              {sections.map((section) => (
                <SidebarSection
                  key={section.label}
                  section={section}
                  isOpen={isOpen}
                  openGroups={openGroups}
                  activeHref={activeHref}
                  availableRoutes={AVAILABLE_ROUTES}
                  onToggleGroup={toggleGroup}
                  onNavigate={closeSidebar}
                />
              ))}
            </div>
          </div>
        </nav>
      </div>
    </aside>
  );
}

export default Sidebar;
