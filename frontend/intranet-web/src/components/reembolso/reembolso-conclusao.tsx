import { useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import { concluirReembolso } from "@/src/services/reembolso.service";
import { formatarReais, mensagemReembolso } from "./reembolso.utils";

export function ReembolsoConclusao({
  id,
  versao,
  total,
  acaoSecundaria,
  onConcluido,
  onAtualizar,
}: {
  id: number;
  versao: string;
  total: number;
  acaoSecundaria?: ReactNode;
  onConcluido: () => void;
  onAtualizar: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<{
    mensagem: string;
    atualizar: boolean;
  } | null>(null);
  const enviando = useRef(false);

  async function confirmar() {
    if (enviando.current) return;

    enviando.current = true;
    setSalvando(true);
    setErro(null);
    try {
      await concluirReembolso(id, versao);
      onConcluido();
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
    <div className="space-y-3">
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
      <div className="flex flex-wrap justify-end gap-2">
        {acaoSecundaria}
        <Button size="lg" onClick={() => setConfirmando(true)}>
          Concluir solicitação
        </Button>
      </div>
      <Modal
        open={confirmando}
        onClose={() => {
          if (!salvando) setConfirmando(false);
        }}
        title="Confirmar conclusão financeira"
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
              Cancelar
            </Button>
            <Button
              size="lg"
              loading={salvando}
              loadingText="Concluindo..."
              onClick={() => void confirmar()}
            >
              Confirmar conclusão
            </Button>
          </>
        }
      >
        <ModalSection>
          <p className="text-sm text-slate-700">
            Concluir a solicitação nº {id}, no valor de{" "}
            <strong>{formatarReais(total)}</strong>?
          </p>
        </ModalSection>
      </Modal>
    </div>
  );
}
