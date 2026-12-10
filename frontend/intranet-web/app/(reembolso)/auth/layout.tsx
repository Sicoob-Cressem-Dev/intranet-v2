import { Suspense, type ReactNode } from "react";
import { AreaAutenticada } from "@/src/components/auth/area-autenticada";
import { ReembolsoModoTeste } from "@/src/components/reembolso/reembolso-modo-teste";
import { EmptyState } from "@/src/components/ui/empty-state";
import { AuthProvider } from "@/src/contexts/auth.context";

export default function ReembolsoLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <Suspense fallback={<EmptyState title="Carregando Reembolso..." />}>
        <ReembolsoModoTeste>
          <AreaAutenticada>{children}</AreaAutenticada>
        </ReembolsoModoTeste>
      </Suspense>
    </AuthProvider>
  );
}
