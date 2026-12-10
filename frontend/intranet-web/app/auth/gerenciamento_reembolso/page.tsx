import type { Metadata } from "next";
import { Suspense } from "react";
import { FaListAlt } from "react-icons/fa";
import { GerenciamentoReembolso } from "@/src/components/reembolso/gerenciamento-reembolso";
import { PainelReembolsoTeste } from "@/src/components/reembolso/reembolso-modo-teste";
import { idReembolsoDaRota } from "@/src/components/reembolso/reembolso.utils";
import { EmptyState } from "@/src/components/ui/empty-state";
import { PageHeader } from "@/src/components/ui/page-header";

export const metadata: Metadata = {
  title: "Gerenciamento de Reembolso V2",
  description: "Consulte as solicitações de reembolso de despesas.",
};

type GerenciamentoProps = {
  searchParams: Promise<{ solicitacao?: string | string[] }>;
};

async function ConteudoGerenciamento({ searchParams }: GerenciamentoProps) {
  const { solicitacao } = await searchParams;
  return <GerenciamentoReembolso idInicial={idReembolsoDaRota(solicitacao)} />;
}

export default function GerenciamentoReembolsoPage({
  searchParams,
}: GerenciamentoProps) {
  return (
    <div className="min-w-0 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Gerenciamento de Reembolso V2"
        description="Consulte as solicitações e acompanhe o andamento."
        icon={<FaListAlt size={16} aria-hidden="true" />}
        backHref="/auth/home"
      />

      <PainelReembolsoTeste />

      <div className="mt-6">
        <Suspense fallback={<EmptyState title="Carregando solicitações..." />}>
          <ConteudoGerenciamento searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
