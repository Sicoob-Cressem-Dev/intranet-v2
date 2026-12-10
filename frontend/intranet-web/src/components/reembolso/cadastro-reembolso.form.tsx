"use client";

import { useRouter } from "next/navigation";
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { FaListAlt, FaPencilAlt, FaPlus, FaTrashAlt } from "react-icons/fa";
import { useMe } from "@/src/hooks/use-me";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import {
  DataTable,
  type DataTableColumn,
} from "@/src/components/ui/data-table";
import { FilterSelect } from "@/src/components/ui/filter-select";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import { SectionCard } from "@/src/components/ui/section-card";
import { SummaryCard } from "@/src/components/ui/summary-card";
import { TextInput } from "@/src/components/ui/text-input";
import type {
  DespesaReembolso,
  ReembolsoEdicao,
} from "@/src/types/reembolso.types";
import { formatarCpf } from "@/src/utils/cpf.utils";
import { useCadastroReembolso } from "./hooks/use-cadastro-reembolso";
import { ReembolsoTextArea } from "./reembolso-text-area";
import { formatarReais, hojeLocal } from "./reembolso.utils";
import { ReembolsoCadastroConcluido } from "./reembolso-cadastro-concluido";
import { ReembolsoDespesaModal } from "./reembolso-despesa-modal";

export function CadastroReembolsoForm({
  edicao,
  onCancelar,
  onReenviado,
}: {
  edicao?: ReembolsoEdicao;
  onCancelar?: () => void;
  onReenviado?: () => void;
}) {
  const router = useRouter();
  const form = useCadastroReembolso(edicao);
  const { resultado } = form;
  const { me } = useMe();
  const [despesaEmEdicao, setDespesaEmEdicao] =
    useState<DespesaReembolso | null>();
  const [confirmar, setConfirmar] = useState(false);
  const ultimaDespesaNova = useRef(0);
  const ajudaContaId = useId();
  const contaDeTerceiroProtegida = form.funcionario?.contaCorrente === null;
  const opcoes = form.opcoes;

  if (form.erroCarga)
    return (
      <div className="space-y-4">
        <Alert variant="error">{form.erroCarga}</Alert>
        <Button onClick={form.recarregar}>Tentar novamente</Button>
      </div>
    );
  if (!opcoes)
    return (
      <p role="status" className="text-sm text-slate-600">
        Carregando os dados do cadastro...
      </p>
    );

  if (resultado && !("despesas" in resultado)) {
    return (
      <div className="space-y-4">
        <Alert variant="success">
          Solicitação nº {resultado.id} reenviada. Situação: {resultado.status}.
        </Alert>
        <Button variant="outline" onClick={onCancelar}>
          Voltar aos detalhes
        </Button>
      </div>
    );
  }

  if (resultado)
    return (
      <ReembolsoCadastroConcluido resultado={resultado} onNovo={form.novo} />
    );

  function salvarDespesa(dados: Omit<DespesaReembolso, "id">) {
    const id = despesaEmEdicao?.id ?? `nova-${++ultimaDespesaNova.current}`;
    const item = { ...dados, id };
    form.setDespesas((anteriores) =>
      despesaEmEdicao
        ? anteriores.map((despesa) => (despesa.id === id ? item : despesa))
        : [...anteriores, item],
    );
    setDespesaEmEdicao(undefined);
  }

  const columns: DataTableColumn<DespesaReembolso>[] = [
    { key: "tipo", header: "Tipo", render: (d) => d.tipo },
    {
      key: "descricao",
      header: "Descrição",
      render: (d) => (
        <div className="max-w-sm whitespace-pre-wrap wrap-break-word">
          {d.descricao}
          {d.quilometros !== undefined && (
            <p className="mt-1 text-xs">
              {d.quilometros} km × {formatarReais(opcoes.valorKm)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "comprovante",
      header: "Comprovante",
      render: (d) => (
        <span className="wrap-anywhere">
          {d.comprovante?.name ??
            (d.temComprovante ? "PDF anterior" : "Anexe um PDF")}
        </span>
      ),
    },
    { key: "valor", header: "Valor", render: (d) => formatarReais(d.valor) },
    {
      key: "acoes",
      header: "Ações",
      render: (d) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            iconOnly
            icon={<FaPencilAlt />}
            aria-label={`Editar despesa ${d.tipo}`}
            disabled={form.salvando}
            onClick={() => setDespesaEmEdicao(d)}
          />
          <Button
            variant="danger"
            size="sm"
            iconOnly
            icon={<FaTrashAlt />}
            aria-label={`Remover despesa ${d.tipo}`}
            disabled={form.salvando}
            onClick={() =>
              form.setDespesas((previous) =>
                previous.filter((item) => item.id !== d.id),
              )
            }
          />
        </div>
      ),
    },
  ];

  function alterarCpf(event: ChangeEvent<HTMLInputElement>) {
    const campo = event.currentTarget;
    const { value: valor, selectionStart: posicao } = campo;
    const formatado = formatarCpf(valor);
    form.mudarCpf(valor);

    if (posicao === null || valor === formatado) return;

    let cursor = formatarCpf(valor.slice(0, posicao)).length;
    if (
      event.nativeEvent instanceof InputEvent &&
      event.nativeEvent.inputType === "deleteContentForward" &&
      /[.-]/.test(formatado.charAt(cursor))
    ) {
      cursor++;
    }

    requestAnimationFrame(() => {
      if (document.activeElement === campo && campo.value === formatado) {
        campo.setSelectionRange(cursor, cursor);
      }
    });
  }

  function revisar(event: FormEvent) {
    event.preventDefault();
    form.setErro("");
    if (!form.funcionario) {
      form.setErro("Busque um funcionário válido pelo CPF antes de continuar.");
      return;
    }
    if (!form.dados.cidade || !form.despesas.length) {
      form.setErro("Selecione a cidade e adicione ao menos uma despesa.");
      return;
    }
    if (
      form.despesas.some(
        (despesa) => !despesa.comprovante && !despesa.temComprovante,
      )
    ) {
      form.setErro("Anexe um comprovante PDF para cada despesa.");
      return;
    }
    if (form.dados.dataVolta < form.dados.dataIda) {
      form.setErro("A volta não pode ser anterior à ida.");
      return;
    }
    setConfirmar(true);
  }

  return (
    <div className="min-w-0">
      <form onSubmit={revisar} className="space-y-6">
        {form.erro && <Alert variant="error">{form.erro}</Alert>}
        {edicao?.parecerFinanceiro && (
          <Alert variant="warning">
            <strong>Parecer do Financeiro</strong>
            <p className="mt-1 whitespace-pre-wrap">
              {edicao.parecerFinanceiro}
            </p>
          </Alert>
        )}
        <fieldset
          disabled={form.salvando}
          className="min-w-0 space-y-6 disabled:opacity-70"
        >
          <SectionCard
            title="Funcionário beneficiário"
            description={
              edicao
                ? undefined
                : "Quem abre a solicitação é identificado automaticamente pela sessão."
            }
          >
            {!edicao && (
              <>
                <div className="mb-4 flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    icon={<FaListAlt />}
                    onClick={() => router.push("/auth/gerenciamento_reembolso")}
                  >
                    Ir para o Gerenciamento
                  </Button>
                </div>
                <p className="mb-4 text-sm text-slate-500">
                  Aberta por: <strong>{me?.nome_completo}</strong>
                </p>
              </>
            )}
            <div className="grid items-end gap-4 md:grid-cols-2">
              <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                <TextInput
                  label="CPF do funcionário"
                  value={formatarCpf(form.cpf)}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="000.000.000-00"
                  required
                  onChange={alterarCpf}
                />
                <Button
                  size="lg"
                  loading={form.buscando}
                  loadingText="Buscando..."
                  onClick={() => void form.buscarFuncionario()}
                >
                  Buscar funcionário
                </Button>
              </div>
              <TextInput
                label="Nome do funcionário"
                value={form.funcionario?.nome ?? ""}
                readOnly
                className="read-only:bg-slate-50"
              />
            </div>
          </SectionCard>
          <SectionCard title="Dados da solicitação">
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput
                label="Data de ida"
                type="date"
                value={form.dados.dataIda}
                max={hojeLocal()}
                required
                onChange={(e) => form.atualizar("dataIda", e.target.value)}
              />
              <TextInput
                label="Data de volta"
                type="date"
                value={form.dados.dataVolta}
                min={form.dados.dataIda || undefined}
                max={hojeLocal()}
                required
                onChange={(e) => form.atualizar("dataVolta", e.target.value)}
              />
              <TextInput
                label="Banco"
                value={opcoes.banco}
                readOnly
                className="read-only:bg-slate-50"
              />
              <TextInput
                label="Agência"
                value={opcoes.agencia}
                readOnly
                className="read-only:bg-slate-50"
              />
              <div className="space-y-1">
                <TextInput
                  label="Conta corrente"
                  value={form.dados.contaCorrente}
                  required
                  maxLength={30}
                  aria-describedby={
                    contaDeTerceiroProtegida ? ajudaContaId : undefined
                  }
                  onChange={(e) =>
                    form.atualizar("contaCorrente", e.target.value)
                  }
                />
                {contaDeTerceiroProtegida && (
                  <p id={ajudaContaId} className="text-xs text-slate-600">
                    Informe a conta corrente fornecida pelo beneficiário.
                  </p>
                )}
              </div>
              <label className="block space-y-1">
                <span className="block text-xs font-semibold text-slate-600">
                  Cidade
                </span>
                <FilterSelect
                  label="Cidade"
                  value={form.dados.cidade}
                  onChange={(v) => form.atualizar("cidade", v)}
                  options={[
                    { value: "", label: "Selecione a cidade" },
                    ...(edicao?.dados.cidade &&
                    !opcoes.cidades.includes(edicao.dados.cidade)
                      ? [
                          {
                            value: edicao.dados.cidade,
                            label: edicao.dados.cidade,
                          },
                        ]
                      : []),
                    ...opcoes.cidades.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </label>
              <div className="md:col-span-2">
                <ReembolsoTextArea
                  label="Justificativa do reembolso"
                  rows={4}
                  maxLength={400}
                  required
                  value={form.dados.justificativa}
                  onChange={(e) =>
                    form.atualizar("justificativa", e.target.value)
                  }
                />
              </div>
            </div>
          </SectionCard>
          <SectionCard
            title="Despesas"
            description={
              edicao
                ? "Você pode manter ou substituir os PDFs e ajustar as despesas antes do reenvio."
                : "Adicione um comprovante para cada despesa. Você pode editar ou remover itens antes do envio."
            }
            actions={
              <Button
                size="lg"
                icon={<FaPlus />}
                disabled={form.despesas.length >= opcoes.maxDespesas}
                onClick={() => setDespesaEmEdicao(null)}
              >
                Adicionar despesa
              </Button>
            }
          >
            <DataTable
              data={form.despesas}
              columns={columns}
              getRowKey={(d) => d.id}
              emptyMessage="Nenhuma despesa adicionada."
            />
            <p className="mt-3 text-xs text-slate-500">
              Até {opcoes.maxDespesas} despesas por solicitação. Comprovantes de
              até 5 MB.
            </p>
          </SectionCard>
          <div className="grid gap-4 sm:grid-cols-2">
            <SummaryCard title="Despesas" value={form.despesas.length} />
            <SummaryCard
              title="Total solicitado"
              value={formatarReais(form.total)}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
            {onCancelar && (
              <Button size="lg" variant="outline" onClick={onCancelar}>
                Cancelar edição
              </Button>
            )}
            <Button
              size="lg"
              type="submit"
              loading={form.salvando}
              disabled={!form.funcionario || !form.despesas.length}
            >
              {edicao ? "Revisar e reenviar" : "Revisar e enviar solicitação"}
            </Button>
          </div>
        </fieldset>
      </form>
      {despesaEmEdicao !== undefined && (
        <ReembolsoDespesaModal
          despesaOriginal={despesaEmEdicao}
          opcoes={opcoes}
          onClose={() => setDespesaEmEdicao(undefined)}
          onSalvar={salvarDespesa}
        />
      )}
      <Modal
        open={confirmar}
        onClose={() => {
          if (!form.salvando) setConfirmar(false);
        }}
        title={edicao ? "Confirmar reenvio" : "Confirmar solicitação"}
        appearance="intranet"
        eyebrow="Reembolso de despesas"
        footer={
          <>
            <Button
              size="lg"
              variant="outline"
              disabled={form.salvando}
              onClick={() => setConfirmar(false)}
            >
              Voltar à revisão
            </Button>
            <Button
              size="lg"
              loading={form.salvando}
              loadingText="Enviando..."
              onClick={() => {
                void form.salvar().then((salvou) => {
                  setConfirmar(false);
                  if (salvou && edicao) onReenviado?.();
                });
              }}
            >
              {edicao ? "Confirmar reenvio" : "Confirmar envio"}
            </Button>
          </>
        }
      >
        <ModalSection>
          <p className="text-sm text-slate-700">
            {edicao ? "Reenviar" : "Enviar"} {form.despesas.length} despesa(s),
            totalizando <strong>{formatarReais(form.total)}</strong>, para{" "}
            <strong>{form.funcionario?.nome}</strong>?
          </p>
        </ModalSection>
      </Modal>
    </div>
  );
}
