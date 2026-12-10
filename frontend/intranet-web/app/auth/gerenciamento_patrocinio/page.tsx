import type { Metadata } from "next";
import { Suspense } from "react";
import { FaBullhorn } from "react-icons/fa";
import { GerenciamentoPatrocinio } from "@/src/components/patrocinio/gerenciamento-patrocinio";
import { PainelPatrocinioTeste } from "@/src/components/patrocinio/patrocinio-modo-teste";
import { EmptyState } from "@/src/components/ui/empty-state";
import { PageHeader } from "@/src/components/ui/page-header";

export const metadata: Metadata = {
  title: "Gerenciamento de Patrocínio",
  description: "Consulte solicitações de patrocínio e acompanhe o andamento.",
};

type GerenciamentoProps = {
  searchParams: Promise<{ solicitacao?: string | string[] }>;
};

async function ConteudoGerenciamento({ searchParams }: GerenciamentoProps) {
  const { solicitacao } = await searchParams;
  const id =
    typeof solicitacao === "string" && /^[1-9]\d{0,15}$/u.test(solicitacao)
      ? Number(solicitacao)
      : NaN;

  return (
    <GerenciamentoPatrocinio idInicial={Number.isSafeInteger(id) ? id : null} />
  );
}

export default function GerenciamentoPatrocinioPage({
  searchParams,
}: GerenciamentoProps) {
  return (
    <div className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Gerenciamento de Patrocínio"
        description="Consulte as solicitações e acompanhe o andamento."
        icon={<FaBullhorn size={16} />}
        backHref="/auth/home"
      />

      <PainelPatrocinioTeste />
      <Suspense fallback={<EmptyState title="Carregando solicitações..." />}>
        <ConteudoGerenciamento searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
