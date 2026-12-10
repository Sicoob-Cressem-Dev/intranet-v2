import type { ReactNode } from "react";
import { AuthGuard } from "@/src/components/auth/auth-guard";
import { AppShell } from "@/src/components/layout/app-shell/app-shell";
import { PageAccessTracker } from "@/src/components/layout/page-access-tracker";

export function AreaAutenticada({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <PageAccessTracker />
      <AppShell>{children}</AppShell>
    </AuthGuard>
  );
}
