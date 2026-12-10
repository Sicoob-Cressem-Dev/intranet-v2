"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { HOME_SEARCH_ROUTES } from "@/src/config/navigation.config";
import { useMe } from "@/src/hooks/use-me";
import { findAvailableScreen } from "@/src/utils/navigation.utils";
import { registerPageAccess } from "@/src/services/dashboard.service";

export function PageAccessTracker() {
  const pathname = usePathname();
  const { me, isAuthenticated } = useMe();
  const lastAccess = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !me || !pathname) {
      lastAccess.current = null;
      return;
    }

    if (
      pathname === "/auth/home" ||
      !findAvailableScreen(pathname, me.grupos, HOME_SEARCH_ROUTES)
    ) {
      lastAccess.current = null;
      return;
    }

    const key = JSON.stringify([me.username, pathname]);
    if (lastAccess.current === key) return;
    lastAccess.current = key;

    void registerPageAccess(pathname).catch(() => {});
  }, [pathname, me, isAuthenticated]);

  return null;
}
