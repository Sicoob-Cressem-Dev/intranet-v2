import type { ReactNode } from "react";
import { Skeleton } from "@/src/components/ui/skeleton";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";

export function HomeQueryState({
  status,
  retry,
  children,
}: {
  status: "loading" | "error" | "ready";
  retry: () => void;
  children: ReactNode;
}) {
  if (status === "loading")
    return (
      <div
        role="status"
        aria-label="Carregando informações"
        className="space-y-3"
      >
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  if (status === "error")
    return (
      <Alert variant="error">
        <p>Não foi possível carregar as informações.</p>
        <Button className="mt-3" variant="outline" onClick={retry}>
          Tentar novamente
        </Button>
      </Alert>
    );
  return <>{children}</>;
}
