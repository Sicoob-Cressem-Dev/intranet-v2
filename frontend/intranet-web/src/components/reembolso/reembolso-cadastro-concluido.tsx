import { useRouter } from "next/navigation";
import { useState } from "react";
import { FaDownload } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { SectionCard } from "@/src/components/ui/section-card";
import { SummaryCard } from "@/src/components/ui/summary-card";
import { baixarComprovanteReembolso } from "@/src/services/reembolso.service";
import type { ReembolsoCriado } from "@/src/types/reembolso.types";
import { formatarReais, mensagemReembolso } from "./reembolso.utils";

export function ReembolsoCadastroConcluido({
  resultado,
  onNovo,
}: {
  resultado: ReembolsoCriado;
  onNovo: () => void;
}) {
  const router = useRouter();
  const [baixando, setBaixando] = useState<number | null>(null);
  const [erro, setErro] = useState("");

  async function baixar(despesa: ReembolsoCriado["despesas"][number]) {
    setBaixando(despesa.id);
    try {
      await baixarComprovanteReembolso(resultado.id, despesa);
    } catch (error) {
      setErro(mensagemReembolso(error));
    } finally {
      setBaixando(null);
    }
  }

  return (
    <div className="space-y-6">
      <Alert variant="success">
        Solicitação #{resultado.id} cadastrada com sucesso. Situação:{" "}
        {resultado.status}.
      </Alert>
      {erro && <Alert variant="error">{erro}</Alert>}
      <SummaryCard
        title="Total solicitado"
        value={formatarReais(resultado.total)}
      />
      <SectionCard title="Comprovantes da solicitação">
        <ul className="space-y-2">
          {resultado.despesas.map((d) => (
            <li key={d.id}>
              <Button
                variant="outline"
                icon={<FaDownload />}
                loading={baixando === d.id}
                onClick={() => void baixar(d)}
              >
                {d.nomeComprovante}
              </Button>
            </li>
          ))}
        </ul>
      </SectionCard>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onNovo}>Cadastrar outra solicitação</Button>
        <Button
          variant="outline"
          onClick={() =>
            router.push(
              `/auth/gerenciamento_reembolso?solicitacao=${encodeURIComponent(resultado.id)}`,
            )
          }
        >
          Ver no Gerenciamento
        </Button>
      </div>
    </div>
  );
}
