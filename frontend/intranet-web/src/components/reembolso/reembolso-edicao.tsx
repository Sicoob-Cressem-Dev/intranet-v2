import { useEffect, useState } from "react";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { EmptyState } from "@/src/components/ui/empty-state";
import { carregarEdicaoReembolso } from "@/src/services/reembolso.service";
import type { ReembolsoEdicao } from "@/src/types/reembolso.types";
import { CadastroReembolsoForm } from "./cadastro-reembolso.form";
import { mensagemReembolso } from "./reembolso.utils";

export function ReembolsoEdicaoConteudo({
  id,
  onCancelar,
  onReenviado,
}: {
  id: number;
  onCancelar: () => void;
  onReenviado: () => void;
}) {
  const [resultado, setResultado] = useState<
    { edicao: ReembolsoEdicao } | { erro: string } | null
  >(null);

  useEffect(() => {
    const controller = new AbortController();

    async function carregar() {
      try {
        const edicao = await carregarEdicaoReembolso(id, controller.signal);
        if (!controller.signal.aborted) setResultado({ edicao });
      } catch (error) {
        if (!controller.signal.aborted)
          setResultado({ erro: mensagemReembolso(error) });
      }
    }

    void carregar();
    return () => controller.abort();
  }, [id]);

  if (!resultado) return <EmptyState title="Carregando dados para edição..." />;

  if ("erro" in resultado) {
    return (
      <div className="space-y-3">
        <Alert variant="error">{resultado.erro}</Alert>
        <Button variant="outline" onClick={onCancelar}>
          Voltar aos detalhes
        </Button>
      </div>
    );
  }

  return (
    <CadastroReembolsoForm
      edicao={resultado.edicao}
      onCancelar={onCancelar}
      onReenviado={onReenviado}
    />
  );
}
