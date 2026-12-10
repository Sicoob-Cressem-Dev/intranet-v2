import { redirect } from "next/navigation";
import { Suspense } from "react";
import { idReembolsoDaRota } from "@/src/components/reembolso/reembolso.utils";
import { EmptyState } from "@/src/components/ui/empty-state";

type ImpressaoProps = { params: Promise<{ id: string }> };

async function RedirecionarParaGerenciamento({ params }: ImpressaoProps) {
  const id = idReembolsoDaRota((await params).id);
  return redirect(
    id === null
      ? "/auth/gerenciamento_reembolso"
      : `/auth/gerenciamento_reembolso?solicitacao=${id}`,
  );
}

export default function ReembolsoImpressaoPage({ params }: ImpressaoProps) {
  return (
    <Suspense fallback={<EmptyState title="Abrindo gerenciamento..." />}>
      <RedirecionarParaGerenciamento params={params} />
    </Suspense>
  );
}
