import { useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { FilterSelect } from "@/src/components/ui/filter-select";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import { decidirReembolso } from "@/src/services/reembolso.service";
import {
  etapasParecerReembolso,
  type AcaoDecisaoReembolso,
  type OpcoesDecisaoReembolso,
} from "@/src/types/reembolso.types";
import { ReembolsoTextArea } from "./reembolso-text-area";
import { mensagemReembolso } from "./reembolso.utils";
import { estilosReembolso } from "./reembolso-ui.styles";

function rotuloAcao(
  acao: AcaoDecisaoReembolso,
  etapa: OpcoesDecisaoReembolso["etapa"],
) {
  if (acao === "devolver") return "Devolver para correção";
  if (acao === "reprovar") return "Reprovar solicitação";
  if (etapa === "financeiro") return "Validar e encaminhar";
  if (etapa === "diretoria") return "Aprovar solicitação";
  return "Aprovar e encaminhar";
}

export function ReembolsoDecisaoForm({
  id,
  opcoes,
  onDecidido,
  onAtualizar,
}: {
  id: number;
  opcoes: OpcoesDecisaoReembolso;
  onDecidido: (status: string) => void;
  onAtualizar: () => void;
}) {
  const [acao, setAcao] = useState<AcaoDecisaoReembolso | "">("");
  const [parecer, setParecer] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<{
    mensagem: string;
    atualizar: boolean;
  } | null>(null);
  const enviando = useRef(false);

  function revisar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (acao && parecer.trim()) setConfirmando(true);
  }

  async function confirmar() {
    if (enviando.current || !acao) return;

    enviando.current = true;
    setSalvando(true);
    setErro(null);
    try {
      const resultado = await decidirReembolso(id, {
        acao,
        parecer: parecer.trim(),
        versao: opcoes.versao,
      });
      onDecidido(resultado.status);
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      setErro({
        mensagem: mensagemReembolso(error),
        atualizar: status === 409 || status === 403 || status === 404,
      });
    } finally {
      enviando.current = false;
      setSalvando(false);
      setConfirmando(false);
    }
  }

  return (
    <ModalSection
      title={`Parecer · ${etapasParecerReembolso[opcoes.etapa]}`}
      tone="accent"
    >
      <form onSubmit={revisar} className="space-y-4">
        {erro && (
          <Alert variant="error">
            <p>{erro.mensagem}</p>
            {erro.atualizar && (
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={onAtualizar}
              >
                Atualizar detalhes
              </Button>
            )}
          </Alert>
        )}
        <label className="block space-y-1">
          <span className={estilosReembolso.rotulo}>Decisão</span>
          <FilterSelect
            label="Decisão"
            value={acao}
            onChange={(valor) =>
              setAcao(opcoes.acoes.find((item) => item === valor) ?? "")
            }
            disabled={salvando}
            options={[
              { value: "", label: "Selecione uma decisão" },
              ...opcoes.acoes.map((item) => ({
                value: item,
                label: rotuloAcao(item, opcoes.etapa),
              })),
            ]}
          />
        </label>
        <ReembolsoTextArea
          label="Parecer"
          required
          rows={4}
          maxLength={opcoes.limiteParecer}
          value={parecer}
          disabled={salvando}
          onChange={(event) => setParecer(event.target.value)}
        />
        <div className="flex justify-end">
          <Button
            size="lg"
            type="submit"
            disabled={!acao || !parecer.trim() || salvando}
          >
            Revisar decisão
          </Button>
        </div>
      </form>

      <Modal
        open={confirmando}
        onClose={() => {
          if (!salvando) setConfirmando(false);
        }}
        title="Confirmar decisão"
        appearance="intranet"
        eyebrow="Reembolso de despesas"
        footer={
          <>
            <Button
              size="lg"
              variant="outline"
              disabled={salvando}
              onClick={() => setConfirmando(false)}
            >
              Voltar ao parecer
            </Button>
            <Button
              size="lg"
              variant={acao === "reprovar" ? "danger" : "primary"}
              loading={salvando}
              loadingText="Registrando..."
              onClick={() => void confirmar()}
            >
              Registrar decisão
            </Button>
          </>
        }
      >
        <ModalSection>
          {acao && (
            <p className="text-sm font-semibold">
              {rotuloAcao(acao, opcoes.etapa)} nº {id}
            </p>
          )}
          <p className="whitespace-pre-wrap wrap-anywhere text-sm text-slate-700">
            {parecer.trim()}
          </p>
        </ModalSection>
      </Modal>
    </ModalSection>
  );
}
