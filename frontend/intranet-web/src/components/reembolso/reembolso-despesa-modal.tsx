import { useId, useRef, useState, type FormEvent } from "react";
import { FaUpload } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { FilterSelect } from "@/src/components/ui/filter-select";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import { TextInput } from "@/src/components/ui/text-input";
import type {
  DespesaReembolso,
  OpcoesReembolso,
} from "@/src/types/reembolso.types";
import { ReembolsoTextArea } from "./reembolso-text-area";
import {
  formatarReais,
  formatarReaisDigitados,
  numeroDigitado,
  reaisDigitados,
} from "./reembolso.utils";

const rascunhoVazio = {
  tipo: "",
  descricao: "",
  valor: "",
  quilometros: "",
  comprovante: null as File | null,
};

export function ReembolsoDespesaModal({
  despesaOriginal,
  opcoes,
  onClose,
  onSalvar,
}: {
  despesaOriginal: DespesaReembolso | null;
  opcoes: OpcoesReembolso;
  onClose: () => void;
  onSalvar: (dados: Omit<DespesaReembolso, "id">) => void;
}) {
  const [rascunho, setRascunho] = useState(() =>
    despesaOriginal
      ? {
          tipo: despesaOriginal.tipo,
          descricao: despesaOriginal.descricao,
          valor: formatarReais(despesaOriginal.valor),
          quilometros:
            despesaOriginal.quilometros === undefined
              ? ""
              : String(despesaOriginal.quilometros),
          comprovante: despesaOriginal.comprovante,
        }
      : rascunhoVazio,
  );
  const [erroDespesa, setErroDespesa] = useState("");
  const inputComprovante = useRef<HTMLInputElement>(null);
  const ajudaComprovanteId = useId();
  const formId = useId();
  const kms = rascunho.tipo === "KMS";
  const quantidade = numeroDigitado(rascunho.quilometros);
  const valorInformado = reaisDigitados(rascunho.valor);
  const descricao = rascunho.descricao.trim();
  const dadosGravados = Boolean(
    despesaOriginal?.dadosGravados &&
    rascunho.tipo === despesaOriginal.tipo &&
    descricao === despesaOriginal.descricao.trim() &&
    (kms
      ? rascunho.quilometros === String(despesaOriginal.quilometros ?? "")
      : valorInformado === despesaOriginal.valor),
  );
  const valor =
    dadosGravados && despesaOriginal
      ? despesaOriginal.valor
      : kms
        ? Math.round(
            (Math.round(quantidade * 100) * Math.round(opcoes.valorKm * 100)) /
              100,
          ) / 100
        : valorInformado;

  function salvarDespesa(event: FormEvent) {
    event.preventDefault();
    const file = rascunho.comprovante;
    if (
      !rascunho.tipo ||
      !descricao ||
      !Number.isFinite(valor) ||
      valor <= 0 ||
      (kms &&
        !dadosGravados &&
        (!Number.isFinite(quantidade) || quantidade <= 0))
    ) {
      setErroDespesa(
        "Informe o tipo, a descrição e um valor ou quilometragem maior que zero, com até duas casas decimais.",
      );
      return;
    }
    if (
      file
        ? !file.size ||
          file.size > opcoes.maxComprovanteBytes ||
          file.type !== "application/pdf"
        : !despesaOriginal?.temComprovante
    ) {
      setErroDespesa("Anexe um comprovante PDF com conteúdo e até 5 MB.");
      return;
    }
    onSalvar({
      tipo: rascunho.tipo,
      descricao,
      valor,
      quilometros: kms && Number.isFinite(quantidade) ? quantidade : undefined,
      comprovante: file,
      idPersistido: despesaOriginal?.idPersistido,
      temComprovante: despesaOriginal?.temComprovante,
      dadosGravados,
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={despesaOriginal ? "Editar despesa" : "Adicionar despesa"}
      appearance="intranet"
      eyebrow="Reembolso de despesas"
      size="lg"
      footer={
        <>
          <Button size="lg" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="lg" type="submit" form={formId}>
            {despesaOriginal ? "Salvar despesa" : "Adicionar despesa"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={salvarDespesa} className="space-y-4">
        {erroDespesa && <Alert variant="error">{erroDespesa}</Alert>}
        <ModalSection title="Dados da despesa">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-slate-600">
                Tipo de despesa
              </span>
              <FilterSelect
                label="Tipo de despesa"
                value={rascunho.tipo}
                onChange={(v) => setRascunho({ ...rascunho, tipo: v })}
                options={[
                  { value: "", label: "Selecione" },
                  ...(despesaOriginal?.tipo &&
                  !opcoes.tiposDespesa.includes(despesaOriginal.tipo)
                    ? [
                        {
                          value: despesaOriginal.tipo,
                          label: despesaOriginal.tipo,
                        },
                      ]
                    : []),
                  ...opcoes.tiposDespesa.map((v) => ({ value: v, label: v })),
                ]}
              />
            </label>
            {kms ? (
              <div className="space-y-2">
                <TextInput
                  label="Quilômetros percorridos"
                  inputMode="decimal"
                  value={rascunho.quilometros}
                  required={!despesaOriginal?.dadosGravados}
                  onChange={(e) =>
                    setRascunho({ ...rascunho, quilometros: e.target.value })
                  }
                />
                <p className="text-sm text-slate-600">
                  Valor por km: {formatarReais(opcoes.valorKm)}
                </p>
                <TextInput
                  label="Total da quilometragem"
                  value={
                    Number.isFinite(valor) && valor > 0
                      ? formatarReais(valor)
                      : ""
                  }
                  placeholder={formatarReais(0)}
                  readOnly
                  className="read-only:bg-slate-50"
                />
              </div>
            ) : (
              <TextInput
                label="Valor da despesa (R$)"
                inputMode="numeric"
                placeholder={formatarReais(0)}
                value={rascunho.valor}
                required
                onChange={(e) => {
                  const valor = formatarReaisDigitados(e.currentTarget.value);
                  if (valor !== null)
                    setRascunho((atual) => ({ ...atual, valor }));
                }}
              />
            )}
            <div className="sm:col-span-2">
              <ReembolsoTextArea
                label="Descrição da despesa"
                rows={3}
                required
                maxLength={kms ? 300 : 400}
                value={rascunho.descricao}
                onChange={(e) =>
                  setRascunho({ ...rascunho, descricao: e.target.value })
                }
              />
            </div>
          </div>
        </ModalSection>
        <ModalSection title="Comprovante" tone="accent">
          <div className="space-y-1">
            <p
              id={ajudaComprovanteId}
              className="block text-xs font-semibold text-slate-600"
            >
              Arquivo PDF, até 5 MB
            </p>
            <input
              ref={inputComprovante}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(event) => {
                const comprovante = event.currentTarget.files?.[0];
                if (comprovante)
                  setRascunho((atual) => ({ ...atual, comprovante }));
                event.currentTarget.value = "";
              }}
            />
            <div className="grid items-start gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
              <Button
                size="lg"
                variant="outline"
                icon={<FaUpload />}
                aria-describedby={ajudaComprovanteId}
                onClick={() => inputComprovante.current?.click()}
              >
                Selecionar PDF
              </Button>
              <span
                role="status"
                className="flex min-h-11 min-w-0 items-center wrap-anywhere rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-700"
              >
                {rascunho.comprovante?.name ??
                  (despesaOriginal?.temComprovante
                    ? "PDF anterior mantido"
                    : "Nenhum arquivo selecionado")}
              </span>
            </div>
          </div>
        </ModalSection>
      </form>
    </Modal>
  );
}
