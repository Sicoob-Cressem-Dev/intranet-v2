import type { ReactNode } from "react";
import { AuthGuard } from "@/src/components/auth/auth-guard";
import { AppShell } from "@/src/components/layout/app-shell/app-shell";
import { PageAccessTracker } from "@/src/components/layout/page-access-tracker";
import { EntradaTesteLocal } from "./entrada-teste-local";

export function AreaAutenticada({ children }: { children: ReactNode }) {
  return (
    <EntradaTesteLocal>
      <AuthGuard>
        <PageAccessTracker />
        <AppShell>{children}</AppShell>
      </AuthGuard>
    </EntradaTesteLocal>
  );
}
