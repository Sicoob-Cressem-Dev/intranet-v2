
"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldAlert } from "lucide-react";

import { useMe } from "@/src/hooks/use-me";
import { Button } from "@/src/components/ui/button";

interface AuthGuardProps {
  children: ReactNode;
}

export function AuthGuard({
  children,
}: AuthGuardProps) {
  const router = useRouter();

  const {
    status,
    isAuthenticated,
    refreshSession,
  } = useMe();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4">
        <div
          role="alert"
          className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm"
        >
          <ShieldAlert
            size={40}
            className="text-amber-500"
            aria-hidden="true"
          />

          <h1 className="text-xl font-semibold text-gray-800">
            Não foi possível validar sua sessão
          </h1>

          <p className="text-sm leading-6 text-gray-600">
            Verifique sua conexão ou tente novamente.
            Caso o problema persista, entre em contato
            com o Departamento de Tecnologia.
          </p>

          <Button
            variant="primary"
            onClick={() => {
              void refreshSession();
            }}
          >
            Tentar novamente
          </Button>

          <Button
            variant="outline"
            onClick={() => router.replace("/login")}
          >
            Voltar ao login
          </Button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-100"
      >
        <LoaderCircle
          size={36}
          className="animate-spin text-primary motion-reduce:animate-none"
          aria-hidden="true"
        />

        <p className="text-sm font-medium text-gray-600">
          {status === "unauthenticated"
            ? "Redirecionando para o login..."
            : "Validando sua sessão..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
