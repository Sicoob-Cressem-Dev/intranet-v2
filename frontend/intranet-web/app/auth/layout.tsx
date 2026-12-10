import type { ReactNode } from "react";
import { AuthProvider } from "@/src/contexts/auth.context";
import { AreaAutenticada } from "@/src/components/auth/area-autenticada";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <AuthProvider>
      <AreaAutenticada>{children}</AreaAutenticada>
    </AuthProvider>
  );
}
