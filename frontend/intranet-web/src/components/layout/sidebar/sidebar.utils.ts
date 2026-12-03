import { hasAnyGroup } from "@/src/utils/access-control";

import type {
  MenuGroup,
  MenuSection,
} from "./sidebar.types";

export function filterMenuGroups(
  menuGroups: readonly MenuGroup[],
  userGroups: readonly string[],
): MenuGroup[] {
  return menuGroups
    .map((group) => ({
      ...group,
      children: group.children.filter((item) =>
        hasAnyGroup(userGroups, item.allowedGroups),
      ),
    }))
    .filter((group) => group.children.length > 0);
}

export function groupMenuBySection(
  menuGroups: readonly MenuGroup[],
): MenuSection[] {
  const sections = new Map<string, MenuGroup[]>();

  for (const group of menuGroups) {
    const groups = sections.get(group.section);

    if (groups) {
      groups.push(group);
    } else {
      sections.set(group.section, [group]);
    }
  }

  return Array.from(
    sections,
    ([label, groups]) => ({
      label,
      groups,
    }),
  );
}

export function isRouteActive(
  pathname: string,
  href: string,
): boolean {
  if (pathname === href) {
    return true;
  }

  if (href === "/auth/home") {
    return false;
  }

  return pathname.startsWith(`${href}/`);
}

export function getActiveMenuHref(
  pathname: string,
  menuGroups: readonly MenuGroup[],
): string | null {
  let activeHref: string | null = null;

  for (const group of menuGroups) {
    for (const item of group.children) {
      if (!isRouteActive(pathname, item.href)) {
        continue;
      }

      if (
        activeHref === null ||
        item.href.length > activeHref.length
      ) {
        activeHref = item.href;
      }
    }
  }

  return activeHref;
}

export function getActiveGroupKeys(
  pathname: string,
  menuGroups: readonly MenuGroup[],
): string[] {
  const activeHref = getActiveMenuHref(
    pathname,
    menuGroups,
  );

  if (!activeHref) {
    return [];
  }

  return menuGroups
    .filter((group) =>
      group.children.some(
        (item) => item.href === activeHref,
      ),
    )
    .map((group) => group.key);
}