import {
  AVAILABLE_ROUTES,
  HOME_SEARCH_ROUTES,
  NAVIGATION_CONFIG,
} from "@/src/config/navigation.config";
import { SCREEN_METADATA } from "@/src/config/screen-metadata.config";
import { hasAnyGroup } from "@/src/utils/access-control";
import { normalizeSearch } from "@/src/utils/normalize-search";
import type {
  FrequentPage,
  NavigationScreen,
} from "@/src/types/navigation.types";
import type { MenuGroup } from "@/src/components/layout/sidebar/sidebar.types";

const groups: readonly MenuGroup[] = NAVIGATION_CONFIG;

export function getAvailableScreens(
  userGroups: readonly string[],
  routes = AVAILABLE_ROUTES,
): NavigationScreen[] {
  return groups.flatMap((group) =>
    group.children
      .filter(
        (item) =>
          routes.has(item.href) && hasAnyGroup(userGroups, item.allowedGroups),
      )
      .map((item) => {
        const metadata = SCREEN_METADATA[item.href];
        return {
          ...metadata,
          title: metadata?.title ?? item.label,
          href: item.href,
          group: group.label,
          section: group.section,
          icon: group.icon,
          allowedGroups: item.allowedGroups,
        };
      }),
  );
}

export function findAvailableScreen(
  href: string,
  userGroups: readonly string[],
  routes = AVAILABLE_ROUTES,
): NavigationScreen | undefined {
  return getAvailableScreens(userGroups, routes).find(
    (screen) => screen.href === href,
  );
}

export function searchScreens(
  query: string,
  screens: readonly NavigationScreen[],
  limit = 8,
): NavigationScreen[] {
  const q = normalizeSearch(query);
  if (!q) return [];
  return screens
    .map((screen) => {
      const title = normalizeSearch(screen.title);
      const keywords = normalizeSearch(screen.keywords?.join(" "));
      const desc = normalizeSearch(screen.desc);
      let score = 0;
      if (title === q) score += 120;
      if (title.startsWith(q)) score += 80;
      if (title.includes(q)) score += 60;
      if (keywords.includes(q)) score += 35;
      if (desc.includes(q)) score += 20;
      if (score > 0 && screen.pinned) score += 8;
      return { screen, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ screen }) => screen);
}

export function getPinnedScreens(
  screens: readonly NavigationScreen[],
  limit = 6,
): NavigationScreen[] {
  return screens.filter((screen) => screen.pinned).slice(0, limit);
}

export function getFrequentScreens(
  pages: readonly FrequentPage[],
  userGroups: readonly string[],
  limit = 6,
) {
  const available = new Map(
    getAvailableScreens(userGroups, HOME_SEARCH_ROUTES).map((screen) => [
      screen.href,
      screen,
    ]),
  );
  const seen = new Set<string>();
  return pages
    .flatMap((page) => {
      const screen = available.get(page.href);
      if (
        !screen ||
        seen.has(page.href) ||
        !Number.isFinite(page.quantidadeAcessos) ||
        page.quantidadeAcessos < 1
      )
        return [];
      seen.add(page.href);
      return [{ ...screen, quantidadeAcessos: page.quantidadeAcessos }];
    })
    .slice(0, limit);
}
