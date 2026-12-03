import type { ReactNode } from "react";

import { AuthProvider } from "@/src/contexts/auth.context";
import { AuthGuard } from "@/src/components/auth/auth-guard";
import { AppShell } from "@/src/components/layout/app-shell/app-shell";

import { PageAccessTracker } from "@/src/components/layout/page-access-tracker";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({
  children,
}: AuthLayoutProps) {
  return (
    <AuthProvider>
      <AuthGuard>
        <PageAccessTracker />

        <AppShell>
          {children}
        </AppShell>
      </AuthGuard>
    </AuthProvider>
  );
}